// Shared look: a gently curved world, and soft felt-like edges on the characters.
import * as THREE from './lib/three.module.js';

export const time = { value: 0 };
export const clearance = { value: 6 }; // scenery closer to the camera than this melts away

// Everything further than a few steps away drops a little, so the island feels like it sits on a small round world.
export const BEND = `
  { float far = max(0.0, -mvPosition.z - 9.0); mvPosition.y -= far * far * 0.0042; }
`;
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex
  .replace('gl_Position = projectionMatrix * mvPosition;', BEND + 'gl_Position = projectionMatrix * mvPosition;');

const MELT = `
  float gap = length(vViewPosition);
  if (gap < clearance && smoothstep(clearance * 0.55, clearance, gap) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
`;
const melt = s => { s.uniforms.clearance = clearance; s.fragmentShader = 'uniform float clearance;\n' + s.fragmentShader.replace('#include <color_fragment>', MELT + '#include <color_fragment>'); };

// Matte material that catches a little light round its edges, like short fur or wool.
export function felt(options, strength = 0.4, scenery = false) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, ...options });
  m.onBeforeCompile = s => {
    if (scenery) melt(s);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6);
      outgoingLight += (diffuseColor.rgb * 0.9 + 0.05) * edge * ${strength.toFixed(2)};
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'felt' + strength + scenery;
  return m;
}

// Cloth that sways. The "sway" attribute says how much each point may move.
export function cloth(options) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide, ...options });
  m.onBeforeCompile = s => {
    s.uniforms.time = time; melt(s);
    s.vertexShader = 'uniform float time; attribute float sway;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.z += sin(time * 2.1 + position.x * 1.3 + position.z) * 0.16 * sway;
      transformed.x += sin(time * 1.6 + position.x * 0.9 + position.z * 1.4) * 0.05 * sway;`);
  };
  m.customProgramCacheKey = () => 'cloth';
  return m;
}
