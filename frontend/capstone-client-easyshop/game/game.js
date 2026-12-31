// Dave's Easy Shop, the game: walk through the flea market, talk to Dave, and shop.
import * as THREE from './lib/three.module.js';
import { loadDave, loadPlayer } from './characters.js';
import { buildWorld, height, canStand, onPlanks, shore, DAVE } from './world.js';
import { clearance } from './shading.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id);
const SHOP = document.body.dataset.shop;
const JACKETS = ['#ef6a55', '#f2b33d', '#3fa39c', '#8a6bc4', '#f7f1e3'];
const saved = (() => { try { return JSON.parse(localStorage.getItem('dave-player')) || {}; } catch { return {}; } })();
let name = saved.name || '', jacket = JACKETS.includes(saved.jacket) ? saved.jacket : JACKETS[0];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------ scene */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch { $('loading').hidden = true; $('no3d').hidden = false; throw new Error('This browser cannot draw 3D graphics.'); }
let sharp = Math.min(devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(sharp); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#a4daec'); scene.fog = new THREE.Fog('#c4e9ee', 40, 115);
scene.add(new THREE.HemisphereLight('#eaf5ff', '#c9ab84', 2.1));
const sun = new THREE.DirectionalLight('#fff0d8', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.04; sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 60 }); scene.add(sun, sun.target);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 260);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 50 : 38; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const progress = (part, words) => { $('bar').style.width = part * 100 + '%'; if (words) $('loadwords').textContent = words; };
const breathe = () => new Promise(r => setTimeout(r, 20));
progress(0.1, 'Hoisting the bunting');
await Promise.race([Promise.all([document.fonts.load('800 80px Grandstander'), document.fonts.load('700 20px Nunito')]), new Promise(r => setTimeout(r, 3000))]).catch(() => {});
await breathe(); const updateWorld = buildWorld(scene);
progress(0.45, 'Waking up Dave'); await breathe();
const dave = await loadDave(); progress(0.75, 'Packing your backpack'); await breathe();
const me = await loadPlayer(); progress(0.95);
scene.add(dave.root, me.root);
dave.root.position.set(DAVE.x, 0.17, DAVE.z);
me.root.scale.setScalar(0.82);

/* ------------------------------------------------------------ state */
const pos = new THREE.Vector3(0.6, 0, 15.5); pos.y = height(pos.x, pos.z);
let facing = 0, speed = 0, mode = 'title', met = false, waved = false, stepAt = 0;
const view = { yaw: 0, pitch: 0.29, dist: 9.4 }, eye = new THREE.Vector3(), look = new THREE.Vector3(), eyeGoal = new THREE.Vector3(), lookGoal = new THREE.Vector3();
const keys = new Set(), stick = { x: 0, y: 0 };
const nearDave = () => Math.hypot(pos.x - DAVE.x, pos.z - DAVE.z) < 2.9;
const turnTo = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

/* ------------------------------------------------------------ title card */
$('name').value = name;
$('jackets').innerHTML = JACKETS.map((c, i) => `<label><input type="radio" name="jacket" value="${c}" aria-label="${['Coral', 'Yellow', 'Teal', 'Purple', 'Cream'][i]} jacket"${c === jacket ? ' checked' : ''}><span style="background:${c}"></span></label>`).join('');
const wear = c => { jacket = c; me.materials.tint.color.set(c); }; wear(jacket);
$('jackets').addEventListener('change', e => { wear(e.target.value); me.waveFor(1); });
$('start').addEventListener('submit', e => {
  e.preventDefault(); name = $('name').value.trim() || 'shipmate';
  try { localStorage.setItem('dave-player', JSON.stringify({ name: $('name').value.trim(), jacket })); } catch {}
  sound.startSound(); sound.chime(); $('title').hidden = true; $('hud').hidden = false; mode = 'walk'; facing = Math.PI; $('view').focus();
  setTimeout(() => $('frame').src || ($('frame').src = SHOP), 1500); // get the shop ready early so it opens at once
  setTimeout(() => $('help').classList.add('gone'), 14000);
});

/* ------------------------------------------------------------ controls */
const MOVES = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'run', ShiftRight: 'run' };
addEventListener('keydown', e => {
  if (mode === 'walk') {
    if (MOVES[e.code]) { keys.add(MOVES[e.code]); e.preventDefault(); }
    else if (['KeyE', 'Space', 'Enter'].includes(e.code) && nearDave() && !e.repeat && !e.target.closest('button')) { e.preventDefault(); greet(); }
  } else if (mode === 'talk') {
    if (['KeyE', 'Space', 'Enter'].includes(e.code) && !e.target.closest('#choices button')) { e.preventDefault(); if (!e.repeat) advance(); }
    if (e.code === 'Escape') endTalk();
    if (['ArrowDown', 'ArrowUp'].includes(e.code) && !$('choices').hidden) { const b = [...$('choices').children], i = b.indexOf(document.activeElement); b[(i + (e.code === 'ArrowDown' ? 1 : b.length - 1)) % b.length].focus(); e.preventDefault(); }
  } else if (mode === 'shop' && e.code === 'Escape') closeShop();
});
addEventListener('keyup', e => { if (MOVES[e.code]) keys.delete(MOVES[e.code]); });
addEventListener('blur', () => keys.clear());

// drag anywhere to look around; on a touch screen the left thumb walks
const pointers = new Map();
$('view').addEventListener('pointerdown', e => {
  if (mode !== 'walk') return; $('view').setPointerCapture(e.pointerId);
  const walking = e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.5 && ![...pointers.values()].some(p => p.walking);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, walking });
  if (walking) { $('stick').hidden = false; $('stick').style.left = e.clientX + 'px'; $('stick').style.top = e.clientY + 'px'; $('knob').style.transform = ''; }
});
$('view').addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId); if (!p) return;
  if (p.walking) { let x = (e.clientX - p.sx) / 52, y = (e.clientY - p.sy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; $('knob').style.transform = `translate(${x * 40}px, ${y * 40}px)`; }
  else { view.yaw -= (e.clientX - p.x) * 0.0062; view.pitch = Math.min(0.95, Math.max(0.06, view.pitch + (e.clientY - p.y) * 0.004)); }
  p.x = e.clientX; p.y = e.clientY;
});
const lift = e => { const p = pointers.get(e.pointerId); if (p?.walking) { stick.x = stick.y = 0; $('stick').hidden = true; } pointers.delete(e.pointerId); };
$('view').addEventListener('pointerup', lift); $('view').addEventListener('pointercancel', lift);
$('view').addEventListener('wheel', e => { if (mode === 'walk') { e.preventDefault(); view.dist = Math.min(14, Math.max(5.5, view.dist + Math.sign(e.deltaY) * 0.7)); } }, { passive: false });
$('talk').addEventListener('click', () => greet());
const soundButton = () => { $('sound').textContent = sound.isOn() ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', sound.isOn()); };
$('sound').addEventListener('click', () => { sound.setSound(!sound.isOn()); soundButton(); }); soundButton();

/* ------------------------------------------------------------ talking to Dave */
let lines = [], after = null, typed = 0, line = '', typeAt = 0;
function say(words, then) { lines = [...words]; after = then; $('choices').hidden = true; $('speech').hidden = false; nextLine(); }
function nextLine() { line = lines.shift(); typed = 0; typeAt = 0; $('words').textContent = ''; $('more').hidden = true; $('spoken').textContent = line; }
function advance() {
  if (!$('choices').hidden) return;
  if (typed < line.length) { typed = line.length; $('words').textContent = line; return; }
  if (lines.length) nextLine(); else if (after) { const f = after; after = null; f(); }
}
$('bubble').addEventListener('click', advance);
function ask(options) {
  $('more').hidden = true; $('choices').hidden = false;
  $('choices').replaceChildren(...options.map(([label, act]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => { sound.chime(true); $('choices').hidden = true; act(); }; return b; }));
  $('choices').firstChild.focus({ preventScroll: true });
}
const menu = () => ask([['Show me the shop', () => say(['Right this way! Take your time.'], openShop)], ['Where did you get all this?', story], ['How do I buy something?', how], ['Just looking', () => { dave.waveFor(1.6); say([`Aye. Mind the boats on your way out, ${name}.`], endTalk); }]]);
const story = () => say(['Forty years at sea, and I never once sailed past a good yard sale.', 'The boats? They followed me home.', 'The records came with a gramophone. The gramophone came with six more gramophones.', 'Anyway. See anything you like?'], menu);
const how = () => say(['Easy as a calm tide. New here? Open the shop and press “register” at the top. If I know you already, “login” will do.', 'Then press “Add to Cart” on whatever takes your fancy. Your cart is in the top corner.'], menu);
function greet() {
  if (mode !== 'walk' || !nearDave()) return;
  mode = 'talk'; keys.clear(); stick.x = stick.y = 0; pointers.clear(); $('stick').hidden = true; $('hud').hidden = true; sound.chime();
  if (!met) { met = true; dave.waveFor(1.8); say([`Ahoy there, ${name}! Fair winds brought you in, did they?`, 'Captain Dave’s the name. Boats, records, blenders. If it floats, spins or whirs, I’ve got it.', 'So, what’ll it be?'], menu); }
  else say([['Back again! The good stuff goes fast, you know.', 'Ahoy! Found your sea legs yet?', `Ah, ${name}! I dusted off a few things for you.`][Math.floor(Math.random() * 3)]], menu);
}
function endTalk() { $('speech').hidden = true; $('hud').hidden = false; mode = 'walk'; dave.talking = false; dave.mood = 'steady'; $('view').focus(); }

/* ------------------------------------------------------------ the shop itself, running inside the game */
const cartCount = () => { try { return Number($('frame').contentDocument.getElementById('cart-items')?.textContent) || 0; } catch { return 0; } };
let cartBefore = 0;
$('frame').addEventListener('load', () => { try { $('frame').contentDocument.addEventListener('keydown', e => { if (e.code === 'Escape') closeShop(); }); } catch {} });
// every visit starts on the shop's home page, whatever was open last time
function shopHome() {
  try {
    const page = $('frame').contentWindow;
    page.hideModalForm();
    if (!page.document.querySelector('.filter-bar')) page.loadHome();
    page.scrollTo(0, 0);
  } catch {} // the shop is still loading, and it opens on its home page anyway
}
function openShop() {
  if (!$('frame').src) $('frame').src = SHOP; else shopHome();
  mode = 'shop'; dave.talking = false; $('speech').hidden = true; cartBefore = cartCount(); $('shop').hidden = false; $('leave').focus({ preventScroll: true });
}
function closeShop() {
  if (mode !== 'shop') return; $('shop').hidden = true; mode = 'talk'; sound.chime(false);
  const n = cartCount();
  $('bag').textContent = n ? `Cart: ${n} ${n === 1 ? 'item' : 'items'}` : ''; $('bag').hidden = !n;
  if (n > cartBefore) { dave.mood = 'laugh'; say([`Ha! ${n === 1 ? 'One fine treasure' : n + ' fine treasures'} in your cart. You’ve got a captain’s eye, ${name}!`, 'Come see me when you want more.'], endTalk); }
  else say([n ? 'Your cart’s safe with me. Come back any time.' : 'Nothing today? No matter. The tide brings new stock every morning.'], endTalk);
}
$('leave').addEventListener('click', closeShop);
$('shop').addEventListener('pointerdown', e => { if (e.target === $('shop')) closeShop(); });

/* ------------------------------------------------------------ every frame */
function walk(dt) {
  let x = stick.x + (keys.has('right') - keys.has('left')), y = stick.y + (keys.has('down') - keys.has('up')); const l = Math.hypot(x, y);
  const push = Math.min(1, l), goal = l > 0.12 ? push * (keys.has('run') || (stick.x || stick.y) && push > 0.97 ? 6.6 : 4.3) : 0;
  speed += (goal - speed) * Math.min(1, dt * 11);
  if (l > 0.12) facing = turnTo(facing, Math.atan2(x, y) + view.yaw, Math.min(1, dt * 11));
  if (speed > 0.05) {
    const dx = Math.sin(facing) * speed * dt, dz = Math.cos(facing) * speed * dt, h = height(pos.x, pos.z);
    if (canStand(pos.x + dx, pos.z + dz, h)) { pos.x += dx; pos.z += dz; }
    else if (canStand(pos.x + dx, pos.z, h)) pos.x += dx; else if (canStand(pos.x, pos.z + dz, h)) pos.z += dz; else speed *= 0.6;
    stepAt += speed * dt; if (stepAt > 1.15) { stepAt = 0; sound.step(onPlanks(pos.x, pos.z)); }
    if (!pointers.size && Math.abs(x) > 0.2) view.yaw -= x * dt * 0.42; // the view swings gently round as you turn
  }
}
let last = performance.now(), t = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - last) / 1000; last = now; const dt = Math.min(0.05, real);
  if (mode === 'shop' || document.hidden) return; // rest while the shop is open
  t += dt; if (mode === 'walk') walk(dt); else speed *= 0.8;
  // draw a little softer on slower machines
  if (++frames > 40 && real < 0.5) { slow = slow * 0.95 + real * 0.05; if (slow > 0.036 && sharp > 0.7) { sharp = Math.max(0.7, sharp * 0.8); renderer.setPixelRatio(sharp); resize(); frames = 0; slow = 0; } }

  pos.y += (height(pos.x, pos.z) - pos.y) * Math.min(1, dt * 14); me.root.position.copy(pos);
  const toDave = Math.atan2(DAVE.x - pos.x, DAVE.z - pos.z), gap = Math.hypot(DAVE.x - pos.x, DAVE.z - pos.z);
  if (mode === 'talk') facing = turnTo(facing, toDave, Math.min(1, dt * 7));
  if (mode === 'title') facing = 0.35 + Math.sin(t * 0.5) * 0.12;
  me.root.rotation.y = facing; me.mood = mode === 'title' && Math.sin(t * 0.7) > 0.4 || mode === 'talk' && dave.mood === 'laugh' ? 'happy' : 'steady';
  me.update(dt, t, speed / 4.3);

  let turn = Math.atan2(pos.x - DAVE.x, pos.z - DAVE.z); if (gap > 9 || Math.abs(turn) > 1.9) turn = 0;
  dave.root.rotation.y = turnTo(dave.root.rotation.y, turn * (mode === 'talk' ? 1 : 0.35), Math.min(1, dt * 4)); dave.lookYaw = mode === 'talk' ? 0 : Math.max(-0.7, Math.min(0.7, turn * 0.6));
  if (gap < 9 && !waved && mode === 'walk') { waved = true; dave.waveFor(2.4); }
  dave.talking = mode === 'talk' && !$('speech').hidden && typed < line.length && dave.mood !== 'laugh';
  dave.update(dt, t, 0);
  if (dave.talking) { typeAt += dt * 34; while (typeAt >= 1 && typed < line.length) { typeAt--; if (typed % 2 === 0) sound.mumble(line[typed]); typed++; } $('words').textContent = line.slice(0, typed); }
  else if (mode === 'talk' && typed < line.length) { typed = Math.min(line.length, typed + 1); $('words').textContent = line.slice(0, typed); }
  if (mode === 'talk' && typed >= line.length && $('choices').hidden) $('more').hidden = false;
  $('talk').hidden = !(mode === 'walk' && nearDave());

  // camera
  const tall = innerWidth < innerHeight;
  if (mode === 'title') { eyeGoal.set(pos.x + (tall ? 0 : -1.15) + Math.sin(t * 0.15) * 0.25, 1.75, pos.z + (tall ? 8 : 6.6)); lookGoal.set(pos.x + (tall ? 0 : -1.25), tall ? 0.2 : 1.35, pos.z); clearance.value = 2; }
  else if (mode === 'talk') {
    const mx = (pos.x + DAVE.x) / 2, mz = (pos.z + DAVE.z) / 2, a = Math.atan2(pos.x - DAVE.x, pos.z - DAVE.z) + 0.72, d = tall ? 7.4 : 5.6;
    eyeGoal.set(mx + Math.sin(a) * d, 2.35, mz + Math.cos(a) * d); lookGoal.set(mx + (DAVE.x - mx) * 0.4, tall ? 0.7 : 0.98, mz + (DAVE.z - mz) * 0.4);
    if (!tall) { lookGoal.x += Math.cos(a) * 0.75; lookGoal.z -= Math.sin(a) * 0.75; } // leave room for the choices clearance.value = 1.3;
  } else {
    const c = Math.cos(view.pitch); lookGoal.set(pos.x, pos.y + 2.05, pos.z);
    eyeGoal.set(pos.x + Math.sin(view.yaw) * c * view.dist, pos.y + 1.55 + Math.sin(view.pitch) * view.dist, pos.z + Math.cos(view.yaw) * c * view.dist);
    lookGoal.x -= Math.sin(view.yaw) * 1.4; lookGoal.z -= Math.cos(view.yaw) * 1.4; clearance.value = 4.3;
  }
  const k = eye.lengthSq() === 0 || still && mode !== 'walk' ? 1 : 1 - Math.exp(-dt * (mode === 'walk' ? 7 : 3.4));
  eye.lerp(eyeGoal, k); look.lerp(lookGoal, k); eye.y = Math.max(eye.y, height(eye.x, eye.z) + 0.4);
  camera.position.copy(eye); camera.lookAt(look);
  const sx = Math.round(pos.x / 2) * 2, sz = Math.round((pos.z - 4) / 2) * 2; sun.target.position.set(sx, 0, sz); sun.position.set(sx - 9, 19, sz + 11);
  sound.setWaves(Math.max(0, 1 - Math.max(0, shore(pos.z) - pos.x) / 18));
  updateWorld(t); renderer.render(scene, camera);
}
progress(1); $('loading').hidden = true; $('title').hidden = false; requestAnimationFrame(frame);
window.daveGame = { pos, view, get mode() { return mode; }, info: renderer.info }; // handy for testing
