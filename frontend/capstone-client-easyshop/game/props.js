// Small modelling kit, and every item in Dave's pile, built from simple shapes.
import * as THREE from './lib/three.module.js';

export const C = {
  navy: '#24406c', deep: '#1b2c4d', brass: '#eaa62c', cream: '#fbf3e0', white: '#ffffff', coral: '#e2604a', red: '#c8452f',
  sea: '#5fb7bd', teal: '#2f8f8c', leaf: '#5fae4e', pine: '#2f7d53', wood: '#b9804c', dark: '#7a4a2c', pale: '#dcb27c',
  black: '#23232b', grey: '#8d97a5', silver: '#c9d2d8', pink: '#f0a3a0', plum: '#7b5a9c', sky: '#8cc6e8', rope: '#dcb06a', sun: '#f6cf55'
};

const unit = {};
function roundedUnit(w, h, d, r) {
  const key = [w, h, d, r].map(v => v.toFixed(2)).join();
  if (unit[key]) return unit[key];
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  const half = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const s = [Math.sign(v.x), Math.sign(v.y), Math.sign(v.z)];
    // corners round off, faces stay almost flat
    v.set(...['x', 'y', 'z'].map(a => Math.abs(v[a]) > 0.4 ? Math.sign(v[a]) : 0));
    const inner = [0, 1, 2].map(a => s[a] * half[a]);
    v.normalize();
    p.setXYZ(i, inner[0] + v.x * r, inner[1] + v.y * r, inner[2] + v.z * r);
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return unit[key] = g;
}

// Collects many coloured shapes into one mesh, so a huge pile is still quick to draw.
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.s = []; this.stack = [new THREE.Matrix4()]; }
  get m() { return this.stack[this.stack.length - 1]; }
  at(x, y, z, turn, draw, scale = 1, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, turn, rz, 'YXZ')), new THREE.Vector3(scale, scale, scale));
    this.stack.push(this.m.clone().multiply(m)); draw(this); this.stack.pop(); return this;
  }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, sway) {
    const local = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    const m = this.m.clone().multiply(local), nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), col = new THREE.Color(color);
    const P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); const loose = sway ? sway(v) : 0; v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.s.push(loose);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(col.r, col.g, col.b);
    }
    const flip = m.determinant() < 0, I = g.index;
    for (let i = 0; i < I.count; i += 3) flip ? this.i.push(base + I.getX(i), base + I.getX(i + 2), base + I.getX(i + 1)) : this.i.push(base + I.getX(i), base + I.getX(i + 1), base + I.getX(i + 2));
    return this;
  }
  box(w, h, d, color, x, y, z, rx, ry, rz, r) { return this.add(roundedUnit(w, h, d, r ?? Math.min(0.05, w / 3, h / 3, d / 3)), color, x, y, z, rx, ry, rz); }
  cyl(r1, r2, h, color, x, y, z, rx, ry, rz, sides = 18) { return this.add(new THREE.CylinderGeometry(r1, r2, h, sides), color, x, y, z, rx, ry, rz); }
  ball(r, color, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0) { return this.add(new THREE.SphereGeometry(r, r < 0.07 ? 7 : r < 0.16 ? 9 : r < 0.3 ? 14 : 20, r < 0.07 ? 5 : r < 0.16 ? 7 : r < 0.3 ? 10 : 14), color, x, y, z, 0, 0, rz, sx, sy, sz); }
  ring(r, tube, color, x, y, z, rx, ry, rz, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, tube, 6, r < 0.15 ? 12 : 24, arc), color, x, y, z, rx, ry, rz); }
  spin(points, color, x, y, z, rx, ry, rz) { return this.add(new THREE.LatheGeometry(points.map(q => new THREE.Vector2(...q)), 20), color, x, y, z, rx, ry, rz); }
  shape(points, depth, color, x, y, z, rx, ry, rz) {
    const s = new THREE.Shape(points.map(q => new THREE.Vector2(...q))), g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
    g.setIndex([...Array(g.attributes.position.count).keys()]); return this.add(g, color, x, y, z, rx, ry, rz);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('sway', new THREE.Float32BufferAttribute(this.s, 1));
    g.setIndex(this.i); return g;
  }
  mesh(material, cast = true) { const m = new THREE.Mesh(this.geometry(), material); m.castShadow = cast; m.receiveShadow = true; return m; }
}

/* ------------------------------------------------------------------ boats */
function hull(k, color, trim, L = 3, W = 1.15, H = 0.6) {
  const across = 12, along = 22, p = [], idx = [];
  const g = new THREE.BufferGeometry();
  for (const inside of [0, 1]) for (let a = 0; a <= along; a++) {
    const u = a / along * 2 - 1, w = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.62) * W / 2 * (inside ? 0.86 : 1), keel = H * (0.0 + 0.55 * Math.pow(Math.abs(u), 4)) + (inside ? 0.1 : 0), top = H + 0.2 * u * u;
    for (let b = 0; b <= across; b++) { const t = b / across * Math.PI; p.push(u * L / 2 * (inside ? 0.95 : 1), top - (top - keel) * Math.pow(Math.max(0, Math.sin(t)), 0.7), -Math.cos(t) * w); }
  }
  const row = across + 1, half = (along + 1) * row;
  for (const s of [0, half]) for (let a = 0; a < along; a++) for (let b = 0; b < across; b++) { const q = s + a * row + b, f = [q, q + 1, q + row, q + 1, q + row + 1, q + row]; idx.push(...(s ? f.reverse() : f)); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
  k.add(g, color);
  for (const side of [-1, 1]) for (let a = 0; a < 14; a++) {
    const f = a => { const u = a / 14 * 2 - 1; return [u * L / 2 * 0.98, H + 0.2 * u * u, side * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.62) * W / 2 * 0.95]; };
    const [x, y, z] = f(a), [x2, y2, z2] = f(a + 1), len = Math.hypot(x2 - x, y2 - y, z2 - z);
    k.add(new THREE.CapsuleGeometry(0.05, len, 2, 6), trim, (x + x2) / 2, (y + y2) / 2, (z + z2) / 2, ...new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x2 - x, y2 - y, z2 - z).normalize())).toArray().slice(0, 3));
  }
}
export const rowboat = (color = C.coral, trim = C.cream) => k => { hull(k, color, trim); for (const x of [-0.65, 0.1, 0.8]) k.box(0.28, 0.06, 0.95, C.pale, x, 0.42, 0); k.cyl(0.03, 0.03, 2, C.pale, 0, 0.72, 0.42, 0, 0, 1.45, 8); k.box(0.5, 0.05, 0.18, C.pale, 1.1, 0.86, 0.42, 0, 0, -0.1); };
export const sailboat = (color = C.navy, sail = C.cream, stripe = C.coral) => k => {
  hull(k, color, C.brass, 2.6, 1, 0.55); k.cyl(0.045, 0.055, 3, C.pale, 0.1, 1.9, 0, 0, 0, 0, 8);
  k.shape([[0, 0], [1.05, 0], [0, 2.3]], 0.03, sail, 0.18, 0.95, -0.015); k.shape([[0, 0], [-0.85, 0], [0, 1.9]], 0.03, stripe, 0, 0.95, -0.015);
  k.shape([[0, 0], [0.4, 0.12], [0, 0.24]], 0.02, C.brass, 0.1, 3.35, 0);
};
export const surfboard = (a, b) => k => { k.ball(0.5, a, 0, 1.15, 0, 0.6, 2.3, 0.1).ball(0.5, b, 0, 1.15, 0.012, 0.16, 2.22, 0.1); };
export const paddle = k => { k.cyl(0.035, 0.035, 1.7, C.pale, 0, 1.2, 0, 0, 0, 0, 8).ball(0.2, C.coral, 0, 0.35, 0, 0.75, 1.7, 0.2); };
export const buoy = (a = C.red) => k => { k.spin([[0, 0], [0.24, 0.06], [0.3, 0.3], [0.2, 0.55], [0.08, 0.72], [0, 0.74]], a).cyl(0.29, 0.27, 0.14, C.cream, 0, 0.36, 0).cyl(0.03, 0.03, 0.3, C.dark, 0, 0.8, 0, 0, 0, 0, 8); };
export const lifering = k => { k.ring(0.42, 0.13, C.cream, 0, 0.55, 0); for (let i = 0; i < 4; i++) k.ring(0.42, 0.138, C.red, 0, 0.55, 0, 0, 0, i * Math.PI / 2 + 0.2, 0.55); };
export const anchor = k => { k.cyl(0.07, 0.07, 1.3, C.deep, 0, 0.8, 0).ring(0.14, 0.045, C.deep, 0, 1.55, 0).cyl(0.05, 0.05, 0.75, C.deep, 0, 1.22, 0, 0, 0, Math.PI / 2).ring(0.55, 0.075, C.deep, 0, 0.72, 0, 0, 0, Math.PI + 0.25, Math.PI - 0.5); for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(0.14, 0.26, 4), C.deep, s * 0.56, 0.68, 0, 0, 0, -s * 0.35); };
export const wheel = k => { k.ring(0.5, 0.065, C.wood, 0, 0.75, 0).cyl(0.13, 0.13, 0.14, C.brass, 0, 0.75, 0, Math.PI / 2); for (let i = 0; i < 4; i++) k.cyl(0.03, 0.03, 1.46, C.dark, 0, 0.75, 0, 0, 0, i * Math.PI / 4, 8); };

/* ------------------------------------------------------------------ music */
export const record = (label = C.coral) => k => { k.cyl(0.42, 0.42, 0.025, C.black, 0, 0.42, 0, Math.PI / 2, 0, 0, 30).ring(0.3, 0.006, C.grey, 0, 0.42, 0.013).ring(0.2, 0.006, C.grey, 0, 0.42, 0.013).cyl(0.14, 0.14, 0.03, label, 0, 0.42, 0, Math.PI / 2).cyl(0.02, 0.02, 0.04, C.cream, 0, 0.42, 0, Math.PI / 2); };
export const sleeve = (a, b, style = 0) => k => {
  k.box(0.8, 0.8, 0.03, a, 0, 0.4, 0, 0, 0, 0, 0.01);
  if (style === 0) k.cyl(0.26, 0.26, 0.02, b, 0, 0.4, 0.02, Math.PI / 2); else if (style === 1) for (let i = 0; i < 3; i++) k.box(0.8, 0.09, 0.02, b, 0, 0.18 + i * 0.2, 0.014, 0, 0, 0, 0.008); else k.shape([[-0.3, 0.12], [0.3, 0.12], [0, 0.66]], 0.004, b, 0, 0, 0.005);
};
const covers = [[C.coral, C.cream], [C.navy, C.brass], [C.sun, C.red], [C.teal, C.cream], [C.plum, C.pink], [C.cream, C.navy], [C.sky, C.white], [C.pine, C.sun]];
export const recordCrate = k => {
  k.box(1, 0.08, 0.95, C.wood, 0, 0.05, 0); for (const y of [0.18, 0.42]) { for (const z of [-0.46, 0.46]) k.box(1, 0.17, 0.05, C.wood, 0, y, z); for (const x of [-0.48, 0.48]) k.box(0.05, 0.17, 0.95, C.wood, x, y, 0); }
  for (let i = 0; i < 11; i++) { const [a, b] = covers[(i * 3) % 8]; k.at((i % 3 - 1) * 0.02, 0.12, -0.36 + i * 0.07, 0, sleeve(a, b, i % 3), 1, -0.14); }
};
export const gramophone = k => {
  k.box(0.8, 0.34, 0.7, C.dark, 0, 0.2, 0).cyl(0.29, 0.29, 0.03, C.black, 0, 0.4, 0.02, 0, 0, 0, 26).cyl(0.09, 0.09, 0.04, C.red, 0, 0.405, 0.02);
  k.cyl(0.035, 0.05, 0.62, C.brass, -0.05, 0.68, -0.26, 0.1, 0, 0, 10).spin([[0.04, 0], [0.07, 0.25], [0.15, 0.48], [0.33, 0.68], [0.56, 0.78], [0.54, 0.79], [0.3, 0.72], [0.1, 0.5]], C.brass, -0.05, 0.94, -0.3, 0.95).cyl(0.02, 0.02, 0.2, C.brass, 0.46, 0.22, 0, 0, 0, Math.PI / 2, 8);
};
export const guitar = (a = C.coral) => k => { k.ball(0.32, a, 0, 0.34, 0, 1, 1, 0.3).ball(0.25, a, 0, 0.72, 0, 1, 1, 0.36).cyl(0.1, 0.1, 0.03, C.black, 0, 0.6, 0.09, Math.PI / 2).box(0.09, 0.85, 0.06, C.dark, 0, 1.2, 0.05).box(0.16, 0.22, 0.06, C.dark, 0, 1.68, 0.04).box(0.2, 0.05, 0.04, C.dark, 0, 0.3, 0.1); };
export const drum = k => { k.cyl(0.42, 0.42, 0.5, C.red, 0, 0.28, 0, 0, 0, 0, 24).cyl(0.4, 0.4, 0.04, C.cream, 0, 0.55, 0, 0, 0, 0, 24).ring(0.42, 0.035, C.brass, 0, 0.53, 0, Math.PI / 2).ring(0.42, 0.035, C.brass, 0, 0.04, 0, Math.PI / 2); for (const s of [-1, 1]) k.cyl(0.02, 0.02, 0.7, C.pale, s * 0.06, 0.6, 0, 0, s * 0.5, Math.PI / 2, 8); };
export const radio = k => { k.box(0.8, 0.5, 0.3, C.teal, 0, 0.27, 0, 0, 0, 0, 0.1).cyl(0.16, 0.16, 0.04, C.cream, -0.18, 0.28, 0.15, Math.PI / 2).cyl(0.05, 0.05, 0.05, C.brass, 0.18, 0.18, 0.16, Math.PI / 2).cyl(0.05, 0.05, 0.05, C.brass, 0.31, 0.18, 0.16, Math.PI / 2).box(0.26, 0.12, 0.03, C.cream, 0.24, 0.36, 0.15).cyl(0.012, 0.012, 0.6, C.silver, 0.3, 0.8, 0, 0, 0, -0.35, 6); };
export const speaker = k => { k.box(0.5, 0.9, 0.42, C.black, 0, 0.45, 0).cyl(0.17, 0.17, 0.03, C.grey, 0, 0.3, 0.21, Math.PI / 2).cyl(0.06, 0.06, 0.05, C.black, 0, 0.3, 0.22, Math.PI / 2).cyl(0.1, 0.1, 0.03, C.grey, 0, 0.66, 0.21, Math.PI / 2); };

/* ------------------------------------------------------------------ gadgets and kitchen things from the shop */
export const television = k => { k.box(1.05, 0.8, 0.6, C.wood, 0, 0.5, 0, 0, 0, 0, 0.09).box(0.68, 0.54, 0.06, C.sky, -0.12, 0.52, 0.29, 0, 0, 0, 0.05).cyl(0.05, 0.05, 0.05, C.cream, 0.38, 0.64, 0.31, Math.PI / 2).cyl(0.05, 0.05, 0.05, C.cream, 0.38, 0.48, 0.31, Math.PI / 2); for (const s of [-1, 1]) k.cyl(0.012, 0.012, 0.55, C.silver, s * 0.16, 1.13, 0, 0, 0, -s * 0.5, 6).cyl(0.03, 0.03, 0.12, C.dark, s * 0.4, 0.06, 0); };
export const laptop = k => { k.box(0.72, 0.05, 0.5, C.silver, 0, 0.03, 0, 0, 0, 0, 0.02).box(0.6, 0.01, 0.24, C.black, 0, 0.058, -0.06).box(0.72, 0.5, 0.04, C.silver, 0, 0.29, -0.31, -0.25, 0, 0, 0.02).box(0.63, 0.41, 0.02, C.sea, 0, 0.295, -0.285, -0.25, 0, 0, 0.008); };
export const camera = k => { k.box(0.5, 0.32, 0.2, C.black, 0, 0.17, 0).box(0.51, 0.1, 0.21, C.silver, 0, 0.3, 0).cyl(0.13, 0.14, 0.2, C.grey, 0, 0.17, 0.17, Math.PI / 2).cyl(0.1, 0.1, 0.02, C.sky, 0, 0.17, 0.275, Math.PI / 2).box(0.14, 0.08, 0.14, C.silver, 0, 0.38, 0); };
export const headphones = (a = C.coral) => k => { k.ring(0.26, 0.035, a, 0, 0.3, 0, 0, 0, 0, Math.PI); for (const s of [-1, 1]) k.cyl(0.13, 0.13, 0.1, a, s * 0.26, 0.24, 0, 0, 0, Math.PI / 2).cyl(0.11, 0.11, 0.06, C.black, s * 0.2, 0.24, 0, 0, 0, Math.PI / 2); };
export const kettle = (a = C.sea) => k => { k.spin([[0, 0], [0.26, 0], [0.31, 0.12], [0.26, 0.34], [0.14, 0.42], [0, 0.44]], a).ball(0.05, C.dark, 0, 0.48, 0).cyl(0.035, 0.06, 0.3, a, 0.32, 0.26, 0, 0, 0, -0.9, 10).ring(0.22, 0.03, C.dark, 0, 0.42, 0, 0, 0, 0.3, Math.PI - 0.6); };
export const blender = k => { k.cyl(0.15, 0.2, 0.24, C.red, 0, 0.12, 0).cyl(0.17, 0.12, 0.42, '#bfe3e6', 0, 0.45, 0).cyl(0.18, 0.18, 0.06, C.black, 0, 0.69, 0).cyl(0.04, 0.04, 0.03, C.cream, 0, 0.12, 0.19, Math.PI / 2).ring(0.12, 0.025, '#bfe3e6', 0.17, 0.46, 0, 0, 0, -Math.PI / 2, Math.PI); };
export const toaster = k => { k.box(0.56, 0.36, 0.3, C.silver, 0, 0.2, 0, 0, 0, 0, 0.1).box(0.4, 0.02, 0.05, C.black, 0, 0.38, 0.05).box(0.4, 0.02, 0.05, C.black, 0, 0.38, -0.05).box(0.34, 0.2, 0.04, '#d99a52', 0, 0.42, 0.05).box(0.34, 0.2, 0.04, '#d99a52', 0, 0.4, -0.05).box(0.05, 0.05, 0.08, C.black, 0.3, 0.24, 0); };
export const potStack = k => { [[0.36, C.red], [0.3, C.brass], [0.24, C.sea]].forEach(([r, c], i) => { const y = i * 0.24; k.cyl(r, r * 0.94, 0.22, c, 0, y + 0.12, 0, 0, 0, 0, 22); for (const s of [-1, 1]) k.ring(0.06, 0.02, C.black, s * (r + 0.03), y + 0.15, 0, Math.PI / 2); }); k.ball(0.23, C.sea, 0, 0.71, 0, 1, 0.35, 1).ball(0.045, C.black, 0, 0.82, 0); };
export const bowls = k => [[0.32, C.coral], [0.27, C.sun], [0.22, C.sea], [0.17, C.cream]].forEach(([r, c], i) => k.spin([[0, 0], [r * 0.5, 0.01], [r, r * 0.62], [r * 0.93, r * 0.62], [r * 0.45, 0.05], [0, 0.04]], c, 0, i * 0.075, 0));
export const lamp = (a = C.coral) => k => { k.cyl(0.16, 0.2, 0.06, C.brass, 0, 0.03, 0).cyl(0.025, 0.025, 0.55, C.brass, 0, 0.3, 0, 0, 0, 0, 8).cyl(0.16, 0.32, 0.34, a, 0, 0.68, 0, 0, 0, 0, 20); };
export const floorLamp = (a = C.sun) => k => { k.cyl(0.22, 0.26, 0.07, C.dark, 0, 0.04, 0).cyl(0.03, 0.03, 2, C.dark, 0, 1, 0, 0, 0, 0, 8).cyl(0.22, 0.42, 0.46, a, 0, 2.1, 0, 0, 0, 0, 20); };

/* ------------------------------------------------------------------ clothes */
export const shirt = (a, b) => k => { k.shape([[-0.24, 0], [0.24, 0], [0.24, 0.5], [0.42, 0.42], [0.5, 0.62], [0.2, 0.84], [0.09, 0.78], [-0.09, 0.78], [-0.2, 0.84], [-0.5, 0.62], [-0.42, 0.42], [-0.24, 0.5]], 0.07, a); if (b) for (const y of [0.14, 0.34, 0.54]) k.box(0.485, 0.07, 0.1, b, 0, y, 0.035, 0, 0, 0, 0.01); };
export const clothesRack = k => {
  for (const s of [-1, 1]) k.cyl(0.035, 0.035, 1.75, C.brass, s * 1, 0.9, 0, 0, 0, 0, 8).cyl(0.03, 0.03, 0.7, C.brass, s * 1, 0.05, 0, Math.PI / 2, 0, 0, 8);
  k.cyl(0.03, 0.03, 2.1, C.brass, 0, 1.76, 0, 0, 0, Math.PI / 2, 8);
  [[C.navy, C.cream], [C.coral], [C.sun], [C.cream, C.red], [C.teal], [C.plum], [C.sky, C.navy], [C.pink]].forEach(([a, b], i) => { k.at(-0.8 + i * 0.23, 0.72, 0, 1.15, shirt(a, b), 1.05); k.ring(0.05, 0.012, C.silver, -0.8 + i * 0.23, 1.7, 0); });
};
export const hat = (a = C.pale, b = C.red) => k => { k.cyl(0.36, 0.38, 0.035, a, 0, 0.02, 0, 0, 0, 0, 24).cyl(0.17, 0.21, 0.22, a, 0, 0.14, 0).cyl(0.213, 0.216, 0.06, b, 0, 0.07, 0); };
export const boots = (a = C.dark) => k => { for (const s of [-1, 1]) k.cyl(0.1, 0.1, 0.32, a, s * 0.14, 0.24, -0.04).box(0.2, 0.16, 0.36, a, s * 0.14, 0.09, 0.05, 0, 0, 0, 0.06); };

/* ------------------------------------------------------------------ furniture and odds and ends */
export const crate = (w = 1, h = 1, d = 1, a = C.wood) => k => {
  k.box(w - 0.08, h - 0.06, d - 0.08, C.dark, 0, h / 2, 0, 0, 0, 0, 0.02); const n = Math.max(2, Math.round(h / 0.26));
  for (let i = 0; i < n; i++) { const y = (i + 0.5) * h / n; for (const s of [-1, 1]) k.box(w, h / n - 0.03, 0.06, a, 0, y, s * (d / 2 - 0.02), 0, 0, 0, 0.02).box(0.06, h / n - 0.03, d, a, s * (w / 2 - 0.02), y, 0, 0, 0, 0, 0.02); }
  k.box(w + 0.02, 0.05, d + 0.02, a, 0, h - 0.02, 0, 0, 0, 0, 0.02);
};
// a tall stack of crates that is only ever seen from the front
const plain = new THREE.BoxGeometry(1, 1, 1);
export const crateWall = (w, h, d, a = C.wood) => k => {
  const n = Math.round(h / 0.3), H = h / n; k.add(plain, C.dark, 0, h / 2, -0.02, 0, 0, 0, w - 0.03, h - 0.04, d - 0.06);
  for (let i = 0; i < n; i++) for (const s of [[0, d / 2 - 0.03, w, 0.07], [w / 2 - 0.02, 0, 0.05, d], [-w / 2 + 0.02, 0, 0.05, d]]) k.add(plain, a, s[0], (i + 0.5) * H, s[1], 0, 0, 0, s[2], H - 0.035, s[3]);
  k.box(w + 0.02, 0.06, d + 0.02, a, 0, h - 0.02, 0, 0, 0, 0, 0.02); for (const s of [-1, 1]) k.add(plain, C.dark, s * (w / 2 - 0.09), h / 2, d / 2 + 0.012, 0, 0, 0, 0.09, h - 0.1, 0.03);
};
export const barrel = (a = C.wood) => k => { k.spin([[0, 0], [0.34, 0], [0.42, 0.28], [0.43, 0.5], [0.42, 0.72], [0.34, 1], [0.3, 1], [0.3, 0.95], [0, 0.95]], a); for (const [y, r] of [[0.16, 0.395], [0.5, 0.44], [0.84, 0.395]]) k.ring(r, 0.03, C.deep, 0, y, 0, Math.PI / 2); };
export const suitcase = (a = C.dark, b = C.brass) => k => { k.box(0.95, 0.6, 0.28, a, 0, 0.32, 0, 0, 0, 0, 0.08).box(0.1, 0.61, 0.3, b, -0.27, 0.32, 0, 0, 0, 0, 0.02).box(0.1, 0.61, 0.3, b, 0.27, 0.32, 0, 0, 0, 0, 0.02).ring(0.1, 0.025, C.black, 0, 0.62, 0, 0, 0, 0, Math.PI); };
export const globe = k => { k.cyl(0.2, 0.24, 0.07, C.dark, 0, 0.04, 0).cyl(0.035, 0.035, 0.25, C.brass, 0, 0.18, 0).ball(0.33, C.sea, 0, 0.6, 0).ring(0.38, 0.025, C.brass, 0, 0.6, 0, 0, 0, -1.9, Math.PI); for (const [x, y, z, s] of [[0.12, 0.72, 0.22, 0.13], [-0.16, 0.58, 0.24, 0.12], [0.05, 0.44, 0.26, 0.09], [-0.2, 0.75, -0.12, 0.14], [0.27, 0.55, -0.08, 0.12]]) k.ball(s, C.leaf, x, y, z, 1, 0.8, 0.7); };
export const clock = k => { k.box(0.62, 0.2, 0.46, C.dark, 0, 0.1, 0).box(0.5, 1.5, 0.36, C.wood, 0, 0.9, 0).box(0.64, 0.66, 0.46, C.dark, 0, 1.9, 0, 0, 0, 0, 0.1).cyl(0.24, 0.24, 0.04, C.cream, 0, 1.92, 0.23, Math.PI / 2, 0, 0, 26).ring(0.24, 0.025, C.brass, 0, 1.92, 0.25).box(0.03, 0.17, 0.02, C.black, 0, 1.99, 0.265).box(0.13, 0.03, 0.02, C.black, 0.05, 1.92, 0.265).box(0.3, 0.9, 0.03, C.deep, 0, 0.9, 0.18).cyl(0.09, 0.09, 0.03, C.brass, 0.03, 0.62, 0.21, Math.PI / 2); };
export const armchair = (a = C.teal) => k => { k.box(1.05, 0.35, 0.95, a, 0, 0.33, 0, 0, 0, 0, 0.12).box(1.05, 0.85, 0.28, a, 0, 0.75, -0.38, -0.08, 0, 0, 0.14); for (const s of [-1, 1]) k.box(0.24, 0.42, 0.95, a, s * 0.5, 0.58, 0, 0, 0, 0, 0.12); k.box(0.62, 0.16, 0.62, C.cream, 0, 0.55, 0.08, 0, 0, 0, 0.08); };
export const drawers = (a = C.sky) => k => { k.box(1.2, 1.05, 0.62, a, 0, 0.58, 0); for (let i = 0; i < 3; i++) { k.box(1.05, 0.27, 0.05, C.cream, 0, 0.27 + i * 0.32, 0.31); for (const s of [-1, 1]) k.ball(0.04, C.brass, s * 0.3, 0.27 + i * 0.32, 0.36); } };
export const books = k => { let y = 0; [[C.red, 0.5], [C.navy, 0.46], [C.sun, 0.42], [C.pine, 0.48], [C.plum, 0.4]].forEach(([c, w], i) => { k.box(w, 0.1, 0.34, c, (i % 2) * 0.03, y + 0.05, 0, 0, i * 0.4 - 0.6, 0, 0.02).box(w - 0.04, 0.07, 0.32, C.cream, (i % 2) * 0.03 + 0.03, y + 0.05, 0, 0, i * 0.4 - 0.6, 0, 0.01); y += 0.1; }); };
export const rug = (a, b) => k => { k.cyl(0.17, 0.17, 1.9, a, 0, 0.95, 0).cyl(0.175, 0.175, 0.12, b, 0, 1.6, 0).cyl(0.175, 0.175, 0.12, b, 0, 0.35, 0).cyl(0.09, 0.09, 1.92, C.cream, 0, 0.95, 0); };
export const umbrella = (a, b) => k => { k.cyl(0.03, 0.03, 1.9, C.dark, 0, 0.95, 0, 0, 0, 0, 8); for (let i = 0; i < 8; i++) k.add(new THREE.SphereGeometry(0.95, 4, 6, i * Math.PI / 4, Math.PI / 4, 0, 1.15), i % 2 ? a : b, 0, 1.15, 0, 0, 0, 0, 1, 0.85, 1); k.ball(0.05, C.brass, 0, 1.98, 0); };
export const bicycle = (a = C.coral) => k => { for (const x of [-0.6, 0.6]) { k.ring(0.4, 0.035, C.black, x, 0.43, 0).cyl(0.05, 0.05, 0.1, C.silver, x, 0.43, 0, Math.PI / 2); for (let i = 0; i < 4; i++) k.cyl(0.007, 0.007, 0.78, C.silver, x, 0.43, 0, 0, 0, i * Math.PI / 4, 4); } const bar = (x, y, x2, y2) => k.cyl(0.03, 0.03, Math.hypot(x2 - x, y2 - y), a, (x + x2) / 2, (y + y2) / 2, 0, 0, 0, Math.atan2(y2 - y, x2 - x) - Math.PI / 2, 8); bar(-0.6, 0.43, -0.05, 0.43); bar(-0.05, 0.43, 0.42, 0.95); bar(-0.22, 0.95, 0.42, 0.95); bar(-0.05, 0.43, -0.25, 1.08); bar(-0.6, 0.43, -0.22, 0.95); bar(0.6, 0.43, 0.38, 1.18); k.box(0.32, 0.08, 0.18, C.dark, -0.27, 1.12, 0).cyl(0.022, 0.022, 0.6, C.silver, 0.38, 1.2, 0, Math.PI / 2, 0, 0, 8).box(0.32, 0.24, 0.34, C.pale, 0.66, 1.04, 0); };
export const lantern = k => { k.box(0.34, 0.07, 0.34, C.deep, 0, 0.04, 0).cyl(0.13, 0.13, 0.32, '#ffe9a8', 0, 0.24, 0).add(new THREE.ConeGeometry(0.25, 0.18, 4), C.deep, 0, 0.5, 0, 0, Math.PI / 4).ring(0.09, 0.018, C.brass, 0, 0.62, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.018, 0.018, 0.36, C.deep, x * 0.13, 0.24, z * 0.13, 0, 0, 0, 6); };
export const ropeCoil = k => { for (let i = 0; i < 4; i++) k.ring(0.32 - i * 0.015, 0.075, i % 2 ? '#c99b55' : C.rope, 0, 0.08 + i * 0.125, 0, Math.PI / 2); };
export const teddy = k => { k.ball(0.26, C.pale, 0, 0.26, 0, 1, 1.05, 0.9).ball(0.23, C.pale, 0, 0.66, 0).ball(0.1, C.cream, 0, 0.61, 0.17, 1.2, 0.9, 1).ball(0.03, C.black, 0, 0.65, 0.27); for (const s of [-1, 1]) k.ball(0.09, C.pale, s * 0.17, 0.85, 0).ball(0.09, C.pale, s * 0.24, 0.38, 0.1, 0.9, 1.4, 0.9).ball(0.11, C.pale, s * 0.16, 0.08, 0.2, 0.9, 0.9, 1.4).ball(0.026, C.black, s * 0.08, 0.71, 0.21); };
export const plane = k => { k.ball(0.26, C.red, 0, 0.45, 0, 2.6, 0.9, 0.9).box(0.42, 0.05, 2, C.cream, 0.12, 0.5, 0).box(0.26, 0.04, 0.75, C.cream, -0.62, 0.52, 0).box(0.24, 0.32, 0.04, C.cream, -0.62, 0.66, 0).box(0.05, 0.75, 0.1, C.dark, 0.7, 0.45, 0, 0.5).ball(0.07, C.brass, 0.7, 0.45, 0); };
export const lighthouse = k => { [C.cream, C.red, C.cream, C.red].forEach((c, i) => k.cyl(0.27 - i * 0.03 - 0.03, 0.27 - i * 0.03, 0.34, c, 0, 0.17 + i * 0.34, 0)); k.cyl(0.21, 0.21, 0.05, C.deep, 0, 1.38, 0).cyl(0.12, 0.12, 0.2, '#ffe9a8', 0, 1.5, 0).add(new THREE.ConeGeometry(0.19, 0.18, 16), C.red, 0, 1.69, 0); };
export const vase = (a = C.navy) => k => { k.spin([[0, 0], [0.15, 0], [0.26, 0.25], [0.22, 0.48], [0.1, 0.62], [0.15, 0.74], [0.12, 0.74], [0.08, 0.62]], a).ring(0.255, 0.02, C.cream, 0, 0.27, 0, Math.PI / 2); };
export const painting = (a, b) => k => { k.box(1.1, 0.85, 0.07, C.brass, 0, 0.43, 0).box(0.94, 0.69, 0.05, a, 0, 0.43, 0.02).box(0.94, 0.24, 0.05, b, 0, 0.21, 0.025, 0, 0, 0, 0.01).ball(0.1, C.sun, 0.22, 0.58, 0.04, 1, 1, 0.2).shape([[0, 0], [0.16, 0], [0, 0.28]], 0.01, C.white, -0.18, 0.33, 0.04); };
export const beachBall = k => { [C.red, C.cream, C.sun, C.cream, C.sea, C.cream].forEach((c, i) => k.add(new THREE.SphereGeometry(0.36, 6, 12, i * Math.PI / 3, Math.PI / 3), c, 0, 0.36, 0, 0.4, 0, 0.3)); };
export const boxes = (a = C.coral) => k => { k.box(0.6, 0.3, 0.42, C.cream, 0, 0.15, 0, 0, 0.1, 0, 0.02).box(0.63, 0.09, 0.45, a, 0, 0.29, 0, 0, 0.1, 0, 0.02).box(0.5, 0.26, 0.4, C.sky, 0.03, 0.46, 0, 0, -0.2, 0, 0.02).box(0.53, 0.08, 0.43, C.navy, 0.03, 0.58, 0, 0, -0.2, 0, 0.02); };
