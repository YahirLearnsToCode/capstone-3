// The island: green land, beach, sea, dock, and Dave's flea market stall.
import * as THREE from './lib/three.module.js';
import { felt, cloth, time, BEND } from './shading.js';
import * as P from './props.js';
const { C, Kit } = P;

export const SEA = -0.95;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const random = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };

/* ---------- the lie of the land (x: west to east, z: north to south) ---------- */
export const grassEdge = z => 11.6 + 1.1 * Math.sin(z * 0.22) + 0.5 * Math.sin(z * 0.53 + 1);
export const shore = z => grassEdge(z) + 7.6 + 0.6 * Math.sin(z * 0.31 + 2);
export function land(x, z) {
  const e = grassEdge(z);
  let h = -0.2 * smooth(e - 0.12, e + 0.12, x) - 0.75 * smooth(e + 1, shore(z), x) - 1.2 * smooth(shore(z), shore(z) + 9, x);
  const cliff = smooth(-17.2, -18, z + 0.5 * Math.sin(x * 0.5)) * smooth(e - 1.2, e - 2.2, x);
  return h + cliff * 2.7;
}
export const DECK = { x0: -8.5, x1: 10.5, z0: -7, z1: 2.4, y: 0.13 };
const PIER = { x0: 10.4, x1: 31, z0: -3.3, z1: -0.3, y: 0.13 }, END = { x0: 30, x1: 36, z0: -5.4, z1: 1.8, y: 0.13 };
const within = (r, x, z, m = 0) => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m;
export const onPlanks = (x, z) => within(DECK, x, z) || within(PIER, x, z) || within(END, x, z);
export const height = (x, z) => onPlanks(x, z) ? 0.13 : land(x, z);

const blockers = []; // circles: x, z, radius   boxes: x0, x1, z0, z1
const round = (x, z, r) => blockers.push({ x, z, r });
const square = (x0, x1, z0, z1) => blockers.push({ x0, x1, z0, z1 });
const SIZE = 0.42;
export function canStand(x, z, fromHeight) {
  if (x < -15.5 || z > 21 || z < -16.4) return false;
  const h = height(x, z);
  if (Math.abs(h - fromHeight) > 0.42) return false;
  if (!onPlanks(x, z) && x > shore(z) - 0.25) return false;
  if (x > 19 && !(within(PIER, x, z, 0.35) || within(END, x, z, 0.35) || (within(PIER, x, z, 0) && x > 29.5 && Math.abs(z + 1.8) < 1.15))) if (onPlanks(x, z)) return false;
  for (const b of blockers) {
    if (b.r) { if (Math.hypot(x - b.x, z - b.z) < b.r + SIZE) return false; }
    else if (x > b.x0 - SIZE && x < b.x1 + SIZE && z > b.z0 - SIZE && z < b.z1 + SIZE) return false;
  }
  return true;
}

/* ---------- ground and sea ---------- */
function ground() {
  const W = 110, D = 110, nx = 220, nz = 200, g = new THREE.PlaneGeometry(W, D, nx, nz).rotateX(-Math.PI / 2).translate(-12, 0, -8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, land(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 1 });
  m.onBeforeCompile = s => {
    s.uniforms.time = time;
    s.vertexShader = 'varying vec3 vLand; varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLand = position; vUp = normal.y;');
    s.fragmentShader = `varying vec3 vLand; varying float vUp; uniform float time;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      float edgeOf(float z){ return 11.6 + 1.1*sin(z*.22) + .5*sin(z*.53+1.); }
      ` + s.fragmentShader.replace('#include <color_fragment>', `
      vec2 q = vLand.xz; float wob = vn(q*2.6)*.5 + vn(q*7.)*.2;
      // grass, with a woven pattern of soft triangles
      vec2 t = vec2(q.x + q.y*.5774, q.y*1.1547) * 1.15; vec2 f = fract(t); float tri = h21(floor(t) + step(1., f.x+f.y)*.37);
      vec3 grass = mix(vec3(.235,.50,.135), vec3(.30,.585,.175), vn(q*.16)); grass *= .955 + tri*.10; grass *= .97 + .06*vn(q*22.);
      vec3 sand = mix(vec3(.80,.64,.40), vec3(.87,.73,.49), vn(q*.7)); sand *= .95 + .09*vn(q*26.);
      float sh = edgeOf(q.y) + 7.6 + .6*sin(q.y*.31+2.); float wash = .55*sin(time*.8 + q.y*.25);
      sand = mix(sand, sand*vec3(.66,.62,.60), smoothstep(-1.5+wash*.5, -.7+wash*.5, q.x - sh));
      float isSand = smoothstep(-.03, .03, q.x - edgeOf(q.y) + (wob-.35)*.34);
      vec3 c = mix(grass, sand, isSand);
      c = mix(c, vec3(.17,.40,.10), smoothstep(.34,.0,abs(q.x - edgeOf(q.y) + .2)) * (1.-isSand) * .55);
      // the sandy path up to the market
      float px = .9*sin(q.y*.26)*smoothstep(6.,13.,q.y); float pd = abs(q.x-px) - 1.55 - (wob-.35)*.8;
      float path = smoothstep(.05,-.05,pd) * smoothstep(1.,1.4,q.y);
      vec3 dirt = mix(vec3(.66,.49,.29), vec3(.74,.57,.35), vn(q*1.3)); dirt *= .93 + .12*vn(q*19.); dirt *= 1. - .16*smoothstep(-.35,0.,pd);
      c = mix(c, dirt, path);
      // cliff face
      vec3 rock = mix(vec3(.47,.36,.27), vec3(.60,.48,.36), vn(vec2(q.x*1.1, vLand.y*2.6))); rock *= .85 + .25*step(.5, fract(vLand.y*1.1 + vn(q*.8)*.6));
      c = mix(c, rock, smoothstep(.86,.72,vUp) * step(q.y,-15.));
      diffuseColor.rgb = c;`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

function sea() {
  const g = new THREE.PlaneGeometry(150, 190, 90, 110).rotateX(-Math.PI / 2).translate(88, SEA, -10);
  const m = new THREE.ShaderMaterial({
    uniforms: { time, fogColor: { value: new THREE.Color('#c4e9ee') } }, transparent: true,
    vertexShader: `varying vec2 q; varying float far; uniform float time;
      void main(){ vec3 p = position; q = p.xz; p.y += sin(p.x*.5+time)*.045 + sin(p.z*.7+time*1.3)*.035; vec4 mvPosition = modelViewMatrix * vec4(p,1.); far = -mvPosition.z; ${BEND} gl_Position = projectionMatrix * mvPosition; }`,
    fragmentShader: `varying vec2 q; varying float far; uniform float time; uniform vec3 fogColor;
      float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float sh = 11.6+1.1*sin(q.y*.22)+.5*sin(q.y*.53+1.) + 7.6 + .6*sin(q.y*.31+2.);
        float d = q.x - sh; float wash = .55*sin(time*.8 + q.y*.25);
        vec3 c = mix(vec3(.36,.80,.76), vec3(.07,.47,.62), smoothstep(0.,15.,d));
        c = mix(c, vec3(.05,.36,.55), smoothstep(14.,60.,d));
        float a = vn(q*.9 + vec2(time*.25, time*.18)), b = vn(q*1.25 - vec2(time*.2, -time*.22));
        c += .10 * smoothstep(.075,.0,abs(a-b));                       // netted light on the water
        c = mix(c, vec3(1.), smoothstep(.78,.95, vn(vec2(q.x*.55, q.y*2.6)+time*.12)) * .3);
        float edge = d + wash*.9 + vn(q*1.7+time*.15)*.55;
        float foam = smoothstep(.55,.35,edge) + .75*smoothstep(.16,.05,abs(edge-1.5-.4*sin(time*.5)));
        c = mix(c, vec3(1.), clamp(foam,0.,1.)*.92);
        c = mix(c, fogColor, smoothstep(35.,105.,far));
        gl_FragColor = vec4(c, smoothstep(-.62,-.38,edge) * mix(.86,1.,smoothstep(1.,6.,d)));
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 2; return mesh;
}

/* ---------- signs painted on a canvas ---------- */
function painted(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const FONT = size => `800 ${size}px Grandstander, "Trebuchet MS", sans-serif`;
function fitText(g, text, size, width) { do { g.font = FONT(size); size -= 4; } while (g.measureText(text).width > width); }
const anchorMark = (g, x, y, s, color) => { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = color; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(0, -22, 8, 0, 7); g.moveTo(0, -14); g.lineTo(0, 30); g.moveTo(-14, -2); g.lineTo(14, -2); g.moveTo(-24, 12); g.quadraticCurveTo(-20, 32, 0, 32); g.quadraticCurveTo(20, 32, 24, 12); g.stroke(); g.restore(); };
const shopSign = () => painted(1536, 384, (g, w, h) => {
  g.fillStyle = '#1b2c4d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#eaa62c'; g.lineWidth = 14; g.beginPath(); g.roundRect(24, 24, w - 48, h - 48, 60); g.stroke();
  g.fillStyle = '#fbf3e0'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, 'Dave’s Easy Shop', 180, w - 580); g.fillText('Dave’s Easy Shop', w / 2, h / 2 - 34); g.fillStyle = '#f3c566'; fitText(g, 'Boats, records and everything else', 70, w - 580); g.fillText('Boats, records and everything else', w / 2, h / 2 + 92);
  anchorMark(g, 135, h / 2 - 8, 2.6, '#eaa62c'); anchorMark(g, w - 135, h / 2 - 8, 2.6, '#eaa62c');
});
const gateBanner = () => painted(1536, 330, (g, w, h) => {
  g.fillStyle = '#fbf3e0'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2604a'; g.fillRect(0, 0, w, 34); g.fillRect(0, h - 34, w, 34);
  g.fillStyle = '#1b2c4d'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, 'Dave’s Easy Shop', 190, w - 540); g.fillText('Dave’s Easy Shop', w / 2, h / 2 + 12);
  for (const x of [170, w - 170]) { g.fillStyle = '#eaa62c'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 32 : 72, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(x + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fill(); }
});
const flagArt = (text, back, front) => painted(256, 1024, (g, w, h) => {
  g.fillStyle = back; g.fillRect(0, 0, w, h); g.fillStyle = front; g.globalAlpha = 0.9; g.beginPath(); g.arc(w / 2, 130, 74, 0, 7); g.fill(); g.globalAlpha = 1; anchorMark(g, w / 2, 124, 1.5, back);
  g.translate(w / 2, h / 2 + 90); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, text, 170, 700); g.fillText(text, 0, 8);
});

/* ---------- planks ---------- */
function planks(k, seed = 7) {
  const r = random(seed), shade = ['#c08d5b', '#b67f4d', '#c9986a', '#ad7646'];
  for (let z = DECK.z0 + 0.25, row = 0; z < DECK.z1; z += 0.5, row++) {
    let x = DECK.x0; const first = 2 + r() * 3;
    while (x < DECK.x1 - 0.1) { const len = Math.min(x === DECK.x0 ? first : 4 + r() * 2, DECK.x1 - x); k.box(len - 0.03, 0.14, 0.47, shade[Math.floor(r() * 4)], x + len / 2, 0.06 + r() * 0.012, z, 0, 0, 0, 0.025); x += len; }
  }
  k.box(DECK.x1 - DECK.x0 - 0.04, 0.05, DECK.z1 - DECK.z0 - 0.04, '#5b3822', (DECK.x0 + DECK.x1) / 2, 0.03, (DECK.z0 + DECK.z1) / 2, 0, 0, 0, 0.01); // shadow between the boards
  for (const R of [PIER, END]) for (let x = R.x0 + 0.25; x < (R === PIER ? 30 : R.x1); x += 0.5) k.box(0.47, 0.13, R.z1 - R.z0 + (r() - 0.5) * 0.14, shade[Math.floor(r() * 4)], x, 0.065 + r() * 0.012, (R.z0 + R.z1) / 2, 0, 0, 0, 0.025);
  for (let x = 11.6; x < 30; x += 4.4) for (const z of [PIER.z0, PIER.z1]) post(k, x, z);
  for (const [x, z] of [[30.2, END.z0], [35.8, END.z0], [35.8, END.z1], [30.2, END.z1], [35.8, -1.8]]) post(k, x, z);
  const line = (x, z, x2, z2) => { let a = null; for (let i = 0; i <= 8; i++) { const t = i / 8, q = [x + (x2 - x) * t, 0.78 - Math.sin(t * Math.PI) * 0.24, z + (z2 - z) * t]; if (a) rod(k, a, q, 0.035, C.rope); a = q; } };
  for (let x = 11.6; x < 25.5; x += 4.4) { line(x, PIER.z0, x + 4.4, PIER.z0); line(x, PIER.z1, x + 4.4, PIER.z1); }
  line(30.2, END.z0, 35.8, END.z0); line(35.8, END.z0, 35.8, -1.8); line(35.8, -1.8, 35.8, END.z1);
}
function post(k, x, z) { k.cyl(0.17, 0.19, 2.9, C.dark, x, -0.55, z, 0, 0, 0, 12).cyl(0.18, 0.18, 0.05, C.pale, x, 0.92, z, 0, 0, 0, 12); for (let i = 0; i < 3; i++) k.ring(0.19, 0.035, C.rope, x, 0.7 + i * 0.065, z, Math.PI / 2); }
function rod(k, a, b, r, color) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  k.cyl(r, r, d.length() + r, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, e.x, e.y, e.z, 6);
}

/* ---------- bunting ---------- */
const FLAGS = [C.navy, C.brass, C.cream, C.coral, C.sea];
function bunting(solid, soft, a, b, dip = 0.8, bulbs = false) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(3, Math.round(len / 0.62)), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * dip, a[2] + (b[2] - a[2]) * t], turn = -Math.atan2(b[2] - a[2], b[0] - a[0]);
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.23, 0, 0, 0.23, 0, 0, 0, -0.52, 0], 3)); tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); tri.setIndex([0, 2, 1]);
  for (let i = 0; i < n; i++) {
    rod(solid, at(i / n), at((i + 1) / n), 0.018, bulbs ? C.black : C.cream);
    const q = at((i + 0.5) / n);
    if (bulbs) solid.cyl(0.03, 0.03, 0.08, C.black, q[0], q[1] - 0.05, q[2], 0, 0, 0, 6); else soft.add(tri, FLAGS[i % 5], q[0], q[1], q[2], 0, turn, 0, 1, 1, 1, v => v.y < -0.1 ? 1 : 0);
  }
  return bulbs ? Array.from({ length: n }, (_, i) => at((i + 0.5) / n)) : [];
}
function pole(k, x, z, h = 3.9, y = 0) { k.cyl(0.075, 0.09, h, C.cream, x, y + h / 2, z, 0, 0, 0, 10); for (let i = 0; i < 6; i++) k.cyl(0.083, 0.086, h / 13, C.coral, x, y + h * (i + 0.5) / 6, z, 0, 0, 0, 10); k.ball(0.14, C.brass, x, y + h + 0.06, z); round(x, z, 0.12); }

/* ---------- Dave's stall and the enormous pile behind it ---------- */
export const DAVE = { x: 0, z: -3.2 };
function stall(k, soft, scene) {
  // rug under Dave
  k.cyl(1.35, 1.35, 0.03, C.navy, DAVE.x, 0.15, DAVE.z + 0.1, 0, 0, 0, 36).cyl(1.15, 1.15, 0.032, C.cream, DAVE.x, 0.153, DAVE.z + 0.1, 0, 0, 0, 36).cyl(1.02, 1.02, 0.034, C.coral, DAVE.x, 0.156, DAVE.z + 0.1, 0, 0, 0, 36);
  round(DAVE.x, DAVE.z, 0.5);
  // awning on four posts
  const top = 3.7, back = 4.35, X = 4.7, zf = -2.7, zb = -6.3;
  for (const s of [-1, 1]) { k.cyl(0.09, 0.1, top, C.wood, s * X, top / 2, zf).cyl(0.09, 0.1, back, C.wood, s * X, back / 2, zb); round(s * X, zf, 0.12); }
  const n = 13, w = X * 2.06 / n, slope = Math.atan2(back - top, zf - zb), deep = Math.hypot(back - top, zf - zb) + 0.5;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * w, color = i % 2 ? C.cream : C.navy;
    k.box(w, 0.07, deep, color, x, (top + back) / 2 + 0.07, (zf + zb) / 2 + 0.16, slope, 0, 0, 0.02);
    const half = new THREE.CircleGeometry(w / 2, 14, Math.PI, Math.PI); soft.add(half, color, x, top - 0.22, zf + 0.42, 0, 0, 0, 1, 1.05, 1, v => v.y < -0.05 ? 0.35 : 0); k.box(w, 0.27, 0.035, color, x, top - 0.1, zf + 0.42, 0, 0, 0, 0.008);
  }
  // sign on top
  k.box(6.3, 1.62, 0.16, C.dark, 0, top + 1.05, zf + 0.12, -0.06, 0, 0, 0.05);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 1.52), new THREE.MeshStandardMaterial({ map: shopSign(), roughness: 0.8 })); sign.position.set(0, top + 1.05, zf + 0.21); sign.rotation.x = -0.06; scene.add(sign);
  for (const s of [-1, 1]) k.cyl(0.06, 0.06, 1, C.dark, s * 2.6, top + 0.5, zf + 0.02);
  // two tables of small things
  for (const s of [-1, 1]) {
    const tx = s * 3.05; k.box(2.5, 0.1, 1.15, C.pale, tx, 0.98, -3.5).box(2.52, 0.62, 0.05, s < 0 ? C.coral : C.sea, tx, 0.68, -2.93, 0, 0, 0, 0.01);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.1, 0.9, 0.1, C.dark, tx + a * 1.12, 0.5, -3.5 + b * 0.47);
    for (let i = 0; i < 6; i++) k.cyl(0.21, 0.21, 0.052, s < 0 ? C.cream : C.white, tx - 1.05 + i * 0.42, 0.39, -2.93, Math.PI / 2, 0, 0, 14);
    square(tx - 1.25, tx + 1.25, -4.1, -2.9);
  }
  const T = 1.03, put = (f, x, y, z, turn = 0, size = 1, rx = 0, rz = 0) => k.at(x, y, z, turn, f, size, rx, rz);
  put(P.kettle(C.sea), -3.95, T, -3.3, 0.4, 0.85); put(P.blender, -3.45, T, -3.6, -0.3, 0.8); put(P.toaster, -2.85, T, -3.25, 0.2, 0.8); put(P.bowls, -2.25, T, -3.35, 0, 0.9); put(P.potStack, -2.4, T, -3.8, 0.3, 0.7); put(P.vase(C.navy), -3.1, T, -3.8, 0, 0.7); put(P.camera, -4.05, T, -3.75, 0.5);
  put(P.laptop, 2.45, T, -3.35, 0.2, 0.95); put(P.headphones(C.coral), 3.05, T, -3.15, -0.2); put(P.radio, 3.6, T, -3.65, -0.25, 0.85); put(P.camera, 3.55, T, -3.1, -0.4, 0.9); put(P.lighthouse, 4.1, T, -3.4, 0, 0.62); put(P.books, 2.1, T, -3.75, 0.2, 0.9); put(P.record(C.sun), 2.9, T, -3.85, 0, 0.8, -0.2);

  /* the pile climbs in steps, each one a row of crates and furniture with more things on top */
  square(-9.8, 9.4, -15.6, -6.2);
  const wood = [C.wood, C.pale, '#a86f42', '#c99a64'];
  const step = (y0, z, tall, from, to, seed) => { const q = random(seed); let x = from; while (x < to) { const w = 0.95 + q() * 0.6; put(P.crateWall(w, tall, 1.5, wood[Math.floor(q() * 4)]), x + w / 2, y0, z + (q() - 0.5) * 0.12); x += w + 0.02; } };
  step(0.05, -7.9, 1.25, -8.6, 8.4, 3); step(0.05, -9.4, 2.9, -8.8, 8.6, 5); step(0.05, -10.9, 4.75, -8.2, 8, 8); step(0.05, -12.4, 6.5, -6.2, 6.2, 13); step(0.05, -13.9, 8.1, -3.6, 3.4, 21);
  // floor, in front of the pile
  put(P.gramophone, -6.4, 0.13, -6.1, 0.35, 1.15); put(P.recordCrate, -7.7, 0.13, -5.6, 0.25, 1.05); put(P.barrel(), 6.6, 0.13, -6.1); put(P.barrel('#a86f42'), 7.6, 0.13, -6.4); put(P.ropeCoil, 7.3, 0.13, -5.3, 0, 1.15); put(P.anchor, 5.7, 0.13, -6.3, -0.3, 1.1, -0.18); put(P.teddy, -5.35, 0.13, -6.2, 0.4, 1.05); put(P.suitcase(C.red, C.cream), 8.7, 0.13, -5.9, -0.5); put(P.lantern, 8.3, 0.13, -5.1, 0.3, 1.1);
  put(P.boots(C.sun), -5.6, 0.13, -5.3, 0.5);
  square(-8.3, -5, -6.5, -5.1); square(5.1, 9.2, -6.8, -4.9);
  // first step
  const y1 = 1.28; put(P.television, -7.4, y1, -7.8, 0.25); put(P.recordCrate, -6.1, y1, -7.75, -0.1); put(P.record(C.coral), -5.15, y1, -7.5, 0.2, 1.1, -0.2); put(P.sleeve(C.sun, C.red, 1), -4.6, y1, -7.75, -0.15, 1.1, -0.2); put(P.globe, -3.6, y1, -7.7); put(P.drum, -2.6, y1, -7.8, 0.4); put(P.boxes(), -1.65, y1, -7.7, 0.2); put(P.lamp(C.coral), -0.9, y1, -7.8);
  put(P.toaster, 0.8, y1, -7.75, -0.3); put(P.speaker, 1.6, y1, -7.8, -0.1); put(P.sleeve(C.navy, C.brass, 0), 2.3, y1, -7.6, 0.2, 1.1, -0.2); put(P.recordCrate, 3.3, y1, -7.8, 0.15); put(P.beachBall, 4.4, y1, -7.7); put(P.buoy(), 5.2, y1, -7.8); put(P.lifering, 6.1, y1, -7.6, -0.1, 1, -0.15); put(P.suitcase(), 7.2, y1, -7.8, 0.15); put(P.hat(), 7.2, y1 + 0.63, -7.8, 0.3); put(P.hat(C.navy, C.cream), 0.1, y1, -7.65, 0.2);
  // second step
  const y2 = 2.93; put(P.clothesRack, -6.4, y2, -9.3, 0.08); put(P.armchair(C.teal), -4.3, y2, -9.2, 0.2); put(P.teddy, -4.3, y2 + 0.62, -9.15, 0.1, 0.72); put(P.clock, -3.1, y2, -9.5, 0.1); put(P.painting(C.sky, C.teal), -2.1, y2, -9.2, 0.05, 1.05, -0.16); put(P.floorLamp(), -1.2, y2, -9.5); put(P.drawers(C.coral), 0, y2, -9.4); put(P.radio, 0, y2 + 1.1, -9.35, -0.15, 0.95);
  put(P.gramophone, 1.35, y2, -9.3, -0.3); put(P.guitar(C.coral), 2.25, y2, -9.2, 0, 1.05, -0.14); put(P.guitar(C.sky), 2.95, y2, -9.2, -0.1, 1.05, -0.14); put(P.television, 4, y2, -9.4, -0.2, 0.95); put(P.wheel, 5.3, y2, -9.2, -0.1, 1.15, -0.12); put(P.bicycle(C.sun), 6.9, y2, -9.3, 0.1);
  // third step
  const y3 = 4.78; put(P.rowboat(C.coral, C.cream), -4.9, y3, -10.8, 0.12, 1.25); put(P.barrel(), -2.7, y3, -10.8); put(P.buoy(C.sun), -1.95, y3, -10.7); put(P.plane, -0.8, y3 + 0.1, -10.7, 0.5, 1.15); put(P.lighthouse, 0.5, y3, -10.7, 0, 1.15); put(P.record(C.sea), 1.35, y3, -10.6, -0.1, 1.7, -0.15); put(P.umbrella(C.red, C.cream), 2.7, y3, -10.9, 0, 0.95); put(P.clock, 3.9, y3, -11, -0.12); put(P.rug(C.plum, C.brass), 4.7, y3, -10.8, 0, 1, 0, 0.12); put(P.rug(C.teal, C.cream), 5.15, y3, -10.9, 0, 0.95, 0, -0.05); put(P.armchair(C.plum), 6.2, y3, -10.8, -0.25);
  // top: the boats
  const y4 = 6.53; put(P.sailboat(C.navy, C.cream, C.coral), -3.1, y4, -12.1, 0.15, 1.3); put(P.rowboat(C.sea, C.cream), 2.3, y4, -12.2, -0.1, 1.35); put(P.lifering, 2.3, y4 + 0.85, -11.9, 0, 0.9); put(P.floorLamp(C.coral), 4.75, y4, -12.2); put(P.barrel('#a86f42'), -0.1, y4, -12.3); put(P.record(C.brass), -5.4, y4, -12, 0.25, 1.9, -0.12); put(P.rug(C.red, C.sun), 5.4, y4, -12.3, 0, 1.1, 0, -0.08);
  const y5 = 8.13; put(P.sailboat(C.coral, C.cream, C.navy), 0.2, y5, -13.8, -0.12, 1.5); put(P.lighthouse, -2.9, y5, -13.7, 0, 1.2); put(P.wheel, 2.9, y5, -13.6, -0.2, 1.1);
  put(P.television, -7.4, y3, -10.7, 0.3); put(P.radio, -7.4, y3 + 0.9, -10.7, 0.2); put(P.guitar(C.sun), -8, y2, -9, 0.4, 1.05, -0.14); put(P.speaker, 7.4, y3, -10.7, -0.3, 1.2); put(P.potStack, 7.4, y3 + 1.08, -10.7, 0, 0.9);
  // tall things leaning at both ends
  put(P.surfboard(C.sun, C.coral), -8.95, 0.05, -7.2, 0.35, 1.25, -0.1, 0.06); put(P.surfboard(C.sea, C.cream), -9.35, 0.05, -8.1, 0.5, 1.3, -0.1, 0.12); put(P.surfboard(C.cream, C.navy), 8.75, 0.05, -7.4, -0.3, 1.3, -0.1, -0.08); put(P.paddle, 9.2, 0.05, -8, -0.4, 1.35, -0.1, -0.12); put(P.paddle, 9.5, 0.05, -8.6, -0.4, 1.35, -0.1, -0.16); put(P.rug(C.red, C.sun), -8.6, 0.05, -9.2, 0, 1.3, 0, 0.08);
  put(P.rowboat(C.navy, C.brass), 9.9, -0.02, -11.4, 1.35, 1.3); put(P.wheel, -8.7, 0.05, -11, 0.7, 1.5, -0.1);
  // front of the market: little displays near the gate
  put(P.crate(1.1, 0.7, 0.9), -6.9, 0.13, 0.6, 0.2); put(P.recordCrate, -6.9, 0.83, 0.6, 0.2, 0.85); put(P.record(C.brass), -5.9, 0.13, 0.5, 0.5, 1.2, -0.16); round(-6.9, 0.6, 0.75); round(-5.9, 0.5, 0.3);
  put(P.crate(1, 0.6, 0.9, C.pale), 7.2, 0.13, 0.9, -0.2); put(P.potStack, 7.2, 0.73, 0.9, 0, 0.9); put(P.lifering, 8.3, 0.13, 0.9, -0.4, 1.1, -0.12); round(7.2, 0.9, 0.7); round(8.3, 0.9, 0.45);
}

/* ---------- plants and beach things ---------- */
const blob = (r, seed) => { const g = new THREE.IcosahedronGeometry(r, r > 0.9 ? 3 : 2), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const n = Math.sin(v.x * 5 + seed) * Math.sin(v.y * 6 + seed * 2) * Math.sin(v.z * 5 + seed * 3); v.multiplyScalar(r * (1 + n * 0.1)); p.setXYZ(i, v.x, v.y * 0.86, v.z); } g.computeVertexNormals(); smoothNormals(g); g.setIndex([...Array(p.count).keys()]); return g; };
function smoothNormals(g) { const p = g.attributes.position, n = g.attributes.normal, map = new Map(), key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); for (let i = 0; i < p.count; i++) { const k = key(i), v = map.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); map.set(k, v); } for (let i = 0; i < p.count; i++) { const v = map.get(key(i)), l = Math.hypot(...v); n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); } }
const leafy = fruit => k => { k.cyl(0.17, 0.3, 1.3, '#8a5c38', 0, 0.6, 0, 0, 0, 0, 10); k.add(blob(1.25, 1), '#4c9f49', 0, 2, 0).add(blob(1, 4), '#58ae50', 0.12, 2.85, 0.05).add(blob(0.68, 7), '#66bb58', 0.02, 3.55, 0); if (fruit) for (const [x, y, z] of [[0.75, 1.95, 0.85], [-0.85, 2.05, 0.7], [0.05, 2.6, 0.98]]) k.ball(0.17, fruit, x, y, z).cyl(0.015, 0.015, 0.1, '#5a3b22', x, y + 0.2, z, 0, 0, 0, 5); };
const pine = k => { k.cyl(0.16, 0.26, 0.9, '#7a5233', 0, 0.45, 0, 0, 0, 0, 10); [[1.35, 1.5, 1.25, '#2c7a55'], [1.08, 1.35, 2.15, '#348a5e'], [0.76, 1.25, 3, '#3f9a68']].forEach(([r, h, y, c]) => k.add(new THREE.ConeGeometry(r, h, 16), c, 0, y, 0).add(new THREE.SphereGeometry(r, 16, 5, 0, 7, Math.PI / 2, 0.5), c, 0, y - h / 2 + 0.02, 0, 0, 0, 0, 1, 0.35, 1)); };
const palm = k => {
  let x = 0, y = -0.1; for (let i = 0; i < 9; i++) { k.cyl(0.17 - i * 0.008, 0.2 - i * 0.008, 0.42, i % 2 ? '#b98a57' : '#a97a49', x, y + 0.2, 0, 0, 0, -0.05 - i * 0.018, 10); x += 0.022 + i * 0.012; y += 0.38; }
  for (let i = 0; i < 8; i++) { const g = new THREE.PlaneGeometry(1.9, 0.62, 8, 2), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const u = (p.getX(j) + 0.95) / 1.9, v = p.getY(j) / 0.31; p.setXYZ(j, u * 1.85, 0.32 * Math.sin(u * 2.2) - u * u * 1.15 - Math.abs(v) * 0.13, v * 0.33 * Math.sin(Math.min(1, u * 1.25 + 0.12) * Math.PI * 0.86)); } g.computeVertexNormals(); k.add(g, i % 2 ? '#5fb14d' : '#4c9f49', x, y + 0.1, 0, 0, i * Math.PI / 4 + 0.2, 0, 1, 1, 1, v => Math.max(0, v.x - 0.4) * 0.5); }
  for (const a of [0.5, 2.6, 4.4]) k.ball(0.16, '#7a4a2c', x + Math.cos(a) * 0.2, y - 0.08, Math.sin(a) * 0.2);
};
const flower = color => k => { for (const [x, z, h] of [[0, 0, 0.42], [0.2, 0.1, 0.32], [-0.16, 0.14, 0.34]]) { k.cyl(0.018, 0.022, h, '#3f8a3c', x, h / 2, z, 0, 0, 0, 5); for (let i = 0; i < 5; i++) k.ball(0.062, color, x + Math.cos(i * 1.257) * 0.075, h, z + Math.sin(i * 1.257) * 0.075, 1, 0.55, 1); k.ball(0.05, C.sun, x, h + 0.025, z); } k.ball(0.1, '#4c9f49', 0.02, 0.05, 0.05, 1.7, 0.7, 1.5); };
const bush = (a = '#4c9f49', b) => k => { k.add(blob(0.62, 2), a, 0, 0.42, 0).add(blob(0.45, 5), a, 0.48, 0.32, 0.08).add(blob(0.42, 6), a, -0.46, 0.3, 0.06); if (b) for (const [x, y, z] of [[0, 0.75, 0.42], [0.35, 0.5, 0.42], [-0.32, 0.5, 0.42], [0.62, 0.45, 0.34], [-0.1, 0.4, 0.58], [0.15, 0.9, 0.1]]) k.ball(0.09, b, x, y, z); };
const rock = k => k.add(blob(0.6, 9), '#a3a39b', 0, 0.2, 0, 0, 0.4, 0, 1.2, 0.8, 1).add(blob(0.32, 3), '#b2b1a8', 0.62, 0.08, 0.2);
const shell = c => k => { for (let i = -2; i <= 2; i++) k.ball(0.06, c, Math.sin(i * 0.42) * 0.1, 0.05, -Math.cos(i * 0.42) * 0.1, 0.8, 0.6, 1.9); k.ball(0.045, C.cream, 0, 0.05, 0.03); };
const star = k => { for (let i = 0; i < 5; i++) k.ball(0.075, C.coral, Math.cos(i * 1.257) * 0.12, 0.05, Math.sin(i * 1.257) * 0.12, 1, 0.55, 1); k.ball(0.09, '#f08a5d', 0, 0.06, 0, 1, 0.6, 1); };

function plants(k, sway) {
  const r = random(42), tree = (f, x, z, s = 1, kit = k) => { kit.at(x, land(x, z) - 0.05, z, r() * 6.28, f, s); round(x, z, 0.3); };
  // the west side and the top of the cliff
  [[-13, 12.5, 0], [-15.8, 8.8, 1], [-12.6, 5, 2], [-16.4, 3, 1], [-13.4, -1, 0], [-16.8, -4.2, 1], [-12.7, -7.6, 1], [-15.6, -11, 0], [-11.8, -13.6, 1], [-17.6, 14.5, 1], [-7.2, 14.2, 0], [7.4, 13.2, 2], [-19.5, 6, 0], [-20.4, -1, 1], [-20, -8, 0], [-22, 11, 1], [-23.5, 3, 0], [-24, -5, 1], [5, 17.6, 1], [-10.6, 18.2, 1]]
    .forEach(([x, z, t]) => tree([leafy(C.red), pine, leafy('#f0954a')][t], x, z, 0.92 + r() * 0.25));
  for (let i = 0; i < 26; i++) { const x = -26 + i * 1.42 + (r() - 0.5), z = -20.5 - r() * 9; if (x < 8.6) tree(r() > 0.45 ? pine : leafy(), x, z, 0.95 + r() * 0.35); }
  [[13.6, 8.6, 1], [15.2, 14.6, 1.1], [13.2, -8.8, 1.05], [14.8, -13.6, 1.15], [13.1, 18.6, 0.95], [16.2, -19, 1.1]].forEach(([x, z, s]) => tree(palm, x, z, s, sway));
  // bushes along the path and flowers
  [[-3.4, 9.4, C.pink], [3.5, 9.2, C.sun], [-3.2, 13.2], [3.9, 12.6, C.pink], [-10.4, 1.4, C.sun], [-10.6, -4.6, C.pink], [10, 6.6], [-6, 5.2, C.pink], [6.2, 5.4, C.sun]].forEach(([x, z, c]) => { k.at(x, 0, z, r() * 0.8 - 0.4, bush(['#4c9f49', '#58ae50'][+(r() > 0.5)], c), 0.95); round(x, z, 0.6); });
  const colors = [C.red, C.sun, C.white, C.pink, '#8a6bd1', '#f0954a'];
  for (let i = 0; i < 64; i++) { const x = -14 + r() * 24, z = 4 + r() * 16, d = Math.abs(x - 0.9 * Math.sin(z * 0.26)); if (d > 2.5 && x < grassEdge(z) - 1) sway.at(x, 0, z, r() * 6, flower(colors[Math.floor(r() * 6)]), 0.95); }
  for (let i = 0; i < 14; i++) { const x = -14.5 + r() * 4, z = -14 + r() * 16; sway.at(x, 0, z, r() * 6, flower(colors[i % 6]), 0.95); }
  // the beach
  [[17.2, 5.5, 1], [15.8, -6.6, 0.8], [16.8, 12, 0.9], [18.8, -10.5, 1.4]].forEach(([x, z, s]) => { k.at(x, land(x, z), z, r() * 6, rock, s); round(x, z, 0.6 * s); });
  for (let i = 0; i < 26; i++) { const z = -16 + r() * 36, x = grassEdge(z) + 1.2 + r() * 5.6; if (z < 1 && z > -5) continue; k.at(x, land(x, z), z, r() * 6, r() > 0.3 ? shell([C.pink, C.cream, '#d9b6e0', C.brass][Math.floor(r() * 4)]) : star, 1.1 + r() * 0.5); }
  k.at(14.6, land(14.6, 5), 5, 0.5, P.umbrella(C.coral, C.cream), 1.4, 0, 0.1); k.at(15.9, land(15.9, 4.3), 4.3, 0.2, P.beachBall, 1.1); round(14.6, 5, 0.2); round(15.9, 4.3, 0.4);
  k.box(1.1, 0.03, 2, C.navy, 14.5, land(14.5, 6.6) + 0.02, 6.6, -0.0, 0.3, -0.09, 0.01).box(0.3, 0.035, 2.01, C.cream, 14.5, land(14.5, 6.6) + 0.025, 6.6, 0, 0.3, -0.09, 0.01);
}

function clouds() {
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8fb4c6', fog: false }), r = random(5);
  for (let i = 0; i < 12; i++) { const k = new Kit(); for (const [x, y, s] of [[-1.7, 0, 0.95], [-0.7, 0.42, 1.25], [0.6, 0.5, 1.4], [1.8, 0.05, 1]]) k.ball(s, C.white, x, y, 0, 1, 0.82, 0.6); k.box(4.4, 0.8, 0.9, C.white, 0, -0.42, 0, 0, 0, 0, 0.35); const c = new THREE.Mesh(k.geometry(), m), a = i / 12 * 6.283 + r() * 0.3; c.position.set(Math.cos(a) * 82, 13 + r() * 16, Math.sin(a) * 82); c.scale.setScalar(2.6 + r() * 2.2); c.lookAt(0, c.position.y, 0); g.add(c); }
  return g;
}

/* ---------- put it all together ---------- */
export function buildWorld(scene) {
  scene.add(ground(), sea());
  const solid = new Kit(), stock = new Kit(), soft = new Kit(), green = new Kit(), leaves = new Kit();
  planks(solid); stall(stock, soft, scene); plants(green, leaves);

  // ring of poles and bunting round the market
  const H = 3.9, ring = [[-3.3, 7], [-9.1, 5.2], [-10.2, -0.6], [-9.7, -5.4], [9.7, -5.2], [10.1, 0.6], [9.2, 5.2], [3.3, 7]];
  ring.forEach(([x, z]) => pole(solid, x, z, H));
  const pair = (a, b, dip) => bunting(solid, soft, [ring[a][0], H - 0.1, ring[a][1]], [ring[b][0], H - 0.1, ring[b][1]], dip);
  pair(0, 1, 0.7); pair(1, 2, 0.7); pair(2, 3, 0.6); pair(4, 5, 0.6); pair(5, 6, 0.6); pair(6, 7, 0.7);
  bunting(solid, soft, [-9.7, H - 0.1, -5.4], [-4.7, 3.65, -2.7], 0.5); bunting(solid, soft, [9.7, H - 0.1, -5.2], [4.7, 3.65, -2.7], 0.5);
  bunting(solid, soft, [-10.2, H - 0.05, -0.6], [-3.05, 5.2, -2.55], 0.9); bunting(solid, soft, [10.1, H - 0.05, 0.6], [3.05, 5.2, -2.55], 0.9);
  const bulbs = [...bunting(solid, soft, [-9.1, H, 5.2], [-3, 5, -2.5], 1, true), ...bunting(solid, soft, [9.2, H, 5.2], [3, 5, -2.5], 1, true)];
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff0b8' }), bulbs.length);
  bulbs.forEach((b, i) => lamps.setMatrixAt(i, new THREE.Matrix4().makeTranslation(b[0], b[1] - 0.15, b[2]))); lamps.frustumCulled = false; scene.add(lamps);

  // the gate
  const clothMesh = (g, map, sway, x, y, z, turn = 0) => { const p = g.attributes.position, s = new Float32Array(p.count); for (let i = 0; i < p.count; i++) s[i] = sway(p.getX(i), p.getY(i)); g.setAttribute('sway', new THREE.BufferAttribute(s, 1)); const m = new THREE.Mesh(g, cloth({ map })); m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = true; scene.add(m); return m; };
  for (const s of [-1, 1]) solid.cyl(0.09, 0.09, 1.1, C.cream, s * 3.3, 4.35, 7).ball(0.16, C.brass, s * 3.3, 4.98, 7);
  clothMesh(new THREE.PlaneGeometry(6.4, 1.3, 24, 4), gateBanner(), (x, y) => (0.65 - y) * 0.35 * Math.cos(x / 6.4 * Math.PI), 0, 4.05, 7);
  // tall flags
  [['Boats', C.navy, C.cream, -4.6, 7.4, 0.2], ['Records', C.coral, C.cream, -7.2, 6.6, 0.35], ['Treasures', C.brass, C.deep, 4.6, 7.4, -0.2], ['Gadgets', C.teal, C.cream, 7.2, 6.6, -0.35]].forEach(([t, a, b, x, z, turn]) => {
    solid.cyl(0.05, 0.06, 4.1, C.dark, x, 2.05, z, 0, 0, 0, 8).ball(0.09, C.brass, x, 4.15, z); round(x, z, 0.12);
    clothMesh(new THREE.PlaneGeometry(0.85, 3.1, 4, 14).translate(0.47, 0, 0), flagArt(t, a, b), (px, py) => Math.max(0, px - 0.05) * 1.1, x, 2.5, z, turn);
  });

  scene.add(solid.mesh(felt({ vertexColors: true }, 0.12, true)), stock.mesh(felt({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }, 0.16, true)), green.mesh(felt({ vertexColors: true }, 0.35, true)), soft.mesh(cloth({ vertexColors: true })), leaves.mesh(cloth({ vertexColors: true })));
  const sky = clouds(); scene.add(sky);

  // boats on the water, gulls in the air, butterflies in the flowers
  const boats = [[P.sailboat(C.coral, C.cream, C.sun), 27, 3.2, 0.3, 1.55], [P.rowboat(C.teal, C.cream), 22.8, 1.3, 0.1, 1.2], [P.rowboat(C.sun, C.navy), 25, -5.2, -0.15, 1.2], [P.sailboat(C.navy, C.white, C.sea), 50, -26, 0.8, 1.9]].map(([f, x, z, turn, s]) => { const k = new Kit(); k.at(0, 0, 0, 0, f, s); const m = k.mesh(felt({ vertexColors: true, side: THREE.DoubleSide }, 0.15)); m.position.set(x, SEA, z); m.rotation.y = turn; m.renderOrder = 1; scene.add(m); return m; });
  const wing = (color, w, d) => { const k = new Kit(); k.ball(w / 2, color, w / 2, 0, 0, 1, 0.08, d / w); return k.geometry(); };
  const flyers = (n, body, wingColor, w, d) => Array.from({ length: n }, (_, i) => { const g = new THREE.Group(), m = felt({ vertexColors: true, side: THREE.DoubleSide }, 0.2), geo = wing(wingColor, w, d), a = new THREE.Mesh(geo, m), b = new THREE.Mesh(geo, m); b.scale.x = -1; const k = new Kit(); body(k); g.add(a, b, new THREE.Mesh(k.geometry(), m)); g.userData = { a, b, i }; scene.add(g); return g; });
  const gulls = flyers(4, k => k.ball(0.2, C.white, 0, 0, 0, 0.8, 0.8, 1.8).ball(0.12, C.white, 0, 0.09, 0.34).cyl(0.01, 0.04, 0.14, C.brass, 0, 0.07, 0.5, Math.PI / 2, 0, 0, 8), '#e9eef2', 0.95, 0.34);
  const flies = [...flyers(3, k => k.ball(0.03, C.black, 0, 0, 0, 1, 1, 2.6), C.sun, 0.19, 0.24), ...flyers(3, k => k.ball(0.03, C.black, 0, 0, 0, 1, 1, 2.6), C.sky, 0.19, 0.24)];
  return t => {
    time.value = t; sky.rotation.y = t * 0.004;
    boats.forEach((b, i) => { b.position.y = SEA - 0.12 + Math.sin(t * 1.1 + i * 2) * 0.07; b.rotation.z = Math.sin(t * 0.9 + i) * 0.045; b.rotation.x = Math.sin(t * 0.7 + i * 3) * 0.04; });
    gulls.forEach((g, i) => { const a = t * (0.16 + i * 0.02) + i * 1.8, R = 9 + i * 3.2; g.position.set(24 + Math.cos(a) * R, 7.4 + i * 0.9 + Math.sin(t * 0.6 + i) * 0.5, -2 + Math.sin(a) * R); g.rotation.y = -a; g.rotation.z = 0.2; const f = Math.sin(t * 5 + i) * (Math.sin(t * 0.7 + i * 2) > 0 ? 0.5 : 0.08); g.userData.a.rotation.z = f; g.userData.b.rotation.z = -f; });
    flies.forEach((g, i) => { const c = [[-5, 11], [5, 11], [-8, 8.5], [-11, 3], [6.5, 8], [-4, 15]][i], a = t * 0.5 + i * 2; g.position.set(c[0] + Math.sin(a) * 1.8, 1.05 + Math.sin(t * 2.1 + i) * 0.35, c[1] + Math.sin(a * 1.7) * 1.4); g.rotation.y = a * 1.4; const f = Math.abs(Math.sin(t * 13 + i)) * 1.2; g.userData.a.rotation.z = f; g.userData.b.rotation.z = -f; });
  };
}
