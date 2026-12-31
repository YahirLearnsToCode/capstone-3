// Loads the two sculpted characters and moves their arms, legs, head and tail.
import * as THREE from './lib/three.module.js';
import { felt } from './shading.js';

const PIVOTS = {
  head: [0, 1.06, 0], torso: [0, 0.4, 0], tail: [0.05, 0.42, -0.32],
  armL: [-0.215, 0.97, 0], armR: [0.215, 0.97, 0], legL: [-0.175, 0.42, 0], legR: [0.175, 0.42, 0]
};
const SHINY = new Set(['GOLD', 'NOSE', 'VISOR', 'BOOT']);
const linear = Float32Array.from({ length: 256 }, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r);

function decode(base64) {
  const text = atob(base64), bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes.buffer;
}

function merge(list) {
  const nv = list.reduce((t, g) => t + g.p.length / 3, 0), ni = list.reduce((t, g) => t + g.i.length, 0);
  const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), c = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), index = new Uint32Array(ni);
  let v = 0, k = 0;
  for (const g of list) {
    p.set(g.p, v * 3); n.set(g.n, v * 3); c.set(g.c, v * 3); if (g.uv) uv.set(g.uv, v * 2);
    for (let i = 0; i < g.i.length; i++) index[k + i] = g.i[i] + v;
    v += g.p.length / 3; k += g.i.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(p, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  out.setAttribute('color', new THREE.BufferAttribute(c, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

const loader = new THREE.TextureLoader();
async function picture(url) {
  const t = await loader.loadAsync(new URL(url, import.meta.url).href);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export async function loadCharacter(name, faces, extras = {}) {
  const [{ pieces, data }, ...textures] = await Promise.all([
    import(`./models/${name}.js`),
    ...Object.keys(faces).map(f => picture(faces[f])), ...Object.keys(extras).map(e => picture(extras[e]))
  ]);
  const face = {}; Object.keys(faces).forEach((f, i) => face[f] = textures[i]);
  const extra = {}; Object.keys(extras).forEach((e, i) => extra[e] = textures[Object.keys(faces).length + i]);
  const buffer = decode(data);

  const materials = {
    matte: felt({ vertexColors: true }, 0.5),
    tint: felt({ vertexColors: true }, 0.35),
    shiny: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }),
    FUR: felt({ vertexColors: true, map: face.steady }, 0.35)
  };
  for (const e in extra) materials[e] = felt({ vertexColors: true, map: extra[e] }, 0.35);

  // Sort the pieces into body parts, then join the ones that share a material.
  const groups = {};
  for (const q of pieces) {
    const [ox, oy, oz] = PIVOTS[q.part];
    const raw = new Int16Array(buffer, q.p, q.nv * 3), rn = new Int8Array(buffer, q.n, q.nv * 3), rc = new Uint8Array(buffer, q.c, q.nv * 3);
    const p = new Float32Array(q.nv * 3), c = new Float32Array(q.nv * 3), n = new Float32Array(q.nv * 3);
    const uv = q.tex ? new Float32Array(q.nv * 2) : null;
    for (let i = 0; i < q.nv; i++) {
      const x = raw[i * 3] / 8000, y = raw[i * 3 + 1] / 8000, z = raw[i * 3 + 2] / 8000;
      p[i * 3] = x - ox; p[i * 3 + 1] = y - oy; p[i * 3 + 2] = z - oz;
      if (uv) { uv[i * 2] = (x - q.tex[0]) / q.tex[2] / 2 + 0.5; uv[i * 2 + 1] = (y - q.tex[1]) / q.tex[2] / 2 + 0.5; }
    }
    for (let i = 0; i < c.length; i++) { c[i] = linear[rc[i]]; n[i] = rn[i] / 127; }
    const index = q.big ? new Uint32Array(buffer, q.i, q.ni) : new Uint16Array(buffer, q.i, q.ni);
    const look = q.tex ? q.mat : name === 'player' && (q.mat === 'COAT' || q.mat === 'COLLAR') ? 'tint' : SHINY.has(q.mat) ? 'shiny' : 'matte';
    ((groups[q.part] ??= {})[look] ??= []).push({ p, n, c, uv, i: index });
  }

  const root = new THREE.Group(), body = new THREE.Group(), parts = {};
  root.add(body);
  for (const part in groups) {
    const g = parts[part] = new THREE.Group();
    g.position.set(...PIVOTS[part]);
    for (const look in groups[part]) {
      const mesh = new THREE.Mesh(merge(groups[part][look]), materials[look]);
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
    }
    body.add(g);
  }

  let blinkAt = 2, phase = 0, stride = 0;
  const me = {
    root, body, parts, materials, face,
    mood: 'steady', talking: false, wave: 0, lookYaw: 0,
    // speed: 0 = standing still, 1 = walking, 1.6 = running
    update(dt, t, speed) {
      stride += ((speed > 0.05 ? Math.min(speed, 1.6) : 0) - stride) * Math.min(1, dt * 10);
      phase += dt * (6.5 + speed * 4.5) * (stride > 0.02 ? 1 : 0);
      const s = Math.sin(phase), breathe = Math.sin(t * 2.1);
      parts.legL.rotation.x = s * 0.75 * stride; parts.legR.rotation.x = -s * 0.75 * stride;
      parts.legL.position.y = 0.42 + Math.max(0, -Math.cos(phase)) * 0.07 * stride;
      parts.legR.position.y = 0.42 + Math.max(0, Math.cos(phase)) * 0.07 * stride;
      parts.armL.rotation.x = -s * 0.8 * stride; parts.armR.rotation.x = s * 0.8 * stride;
      parts.armL.rotation.z = -breathe * 0.03; parts.armR.rotation.z = breathe * 0.03;
      body.position.y = Math.abs(Math.cos(phase)) * 0.07 * stride;
      body.rotation.x = 0.07 * stride; body.rotation.z = s * 0.035 * stride;
      parts.torso.scale.set(1 - breathe * 0.006, 1 + breathe * 0.012, 1 - breathe * 0.006);
      parts.head.position.y = PIVOTS.head[1] + breathe * 0.008;
      parts.head.rotation.y += (me.lookYaw - parts.head.rotation.y) * Math.min(1, dt * 6);
      parts.head.rotation.z = -s * 0.03 * stride + (me.talking ? Math.sin(t * 5) * 0.03 : 0);
      parts.head.rotation.x = me.talking ? Math.sin(t * 7.3) * 0.035 : 0;
      parts.tail.rotation.y = Math.sin(t * 1.7) * 0.14 + s * 0.12 * stride;
      if (me.wave > 0) {
        me.wave -= dt;
        const k = Math.min(1, me.wave * 4, (me.waveLength - me.wave) * 5);
        parts.armR.rotation.z = (2.05 + Math.sin(t * 11) * 0.28) * Math.max(0, k);
      } else if (me.talking) {
        parts.armR.rotation.z = 0.35 + Math.sin(t * 3.1) * 0.25; parts.armR.rotation.x = -0.35;
        parts.armL.rotation.z = -0.12 - Math.sin(t * 2.3) * 0.1;
      }
      blinkAt -= dt;
      if (blinkAt < -0.13) blinkAt = 1.8 + Math.random() * 3.2;
      let f = me.mood;
      if (me.talking && face.talk) f = Math.sin(t * 19) > 0 ? 'talk' : 'steady';
      if (blinkAt < 0 && f !== 'laugh' && f !== 'happy') f = 'blink';
      materials.FUR.map = face[f] || face.steady;
    },
    waveFor(seconds) { me.wave = me.waveLength = seconds; }
  };
  return me;
}

export const loadDave = () => loadCharacter('dave', {
  steady: 'models/dave-face-steady.webp', blink: 'models/dave-face-blink.webp',
  talk: 'models/dave-face-talk.webp', laugh: 'models/dave-face-laugh.webp'
}, { BEARD: 'models/dave-beard.webp', BADGE: 'models/dave-badge.webp' });

export const loadPlayer = () => loadCharacter('player', {
  steady: 'models/player-face-steady.webp', blink: 'models/player-face-blink.webp', happy: 'models/player-face-happy.webp'
});
