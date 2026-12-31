import { CanvasTexture, Color, DataTexture, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, RGBAFormat, type Vector3 } from 'three';
import { ARENA, PITCH } from '../../shared/constants.ts';
import { CX, CZ, L as LL, PEN, W as LW } from '../../shared/league/mac.js';
import { Rng } from '../../shared/math.ts';

export type PitchKind = 'full' | 'arena' | 'league';
/** tileable noise: r fine blades, g patches, b/a normal */
function grassNoise(size = 256): DataTexture {
  const r = new Rng(77), layer = (n: number): Float32Array => { const g = new Float32Array(n * n).map(() => r.next()), o = new Float32Array(size * size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * n, v = y / size * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), q = (p: number, w: number): number => g[(w % n) * n + (p % n)]!; o[y * size + x] = (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; } return o; };
  const f = layer(128), m = layer(48), p = layer(9), q = layer(20), d = new Uint8Array(size * size * 4), h = (x: number, y: number): number => { const i = ((y + size) % size) * size + ((x + size) % size); return f[i]! * 0.6 + m[i]! * 0.4; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x, k = i * 4; d[k] = h(x, y) * 255; d[k + 1] = (p[i]! * 0.6 + q[i]! * 0.4) * 255; d[k + 2] = 128 + (h(x - 1, y) - h(x + 1, y)) * 200; d[k + 3] = 128 + (h(x, y - 1) - h(x, y + 1)) * 200; }
  const t = new DataTexture(d, size, size, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** white lines as signed distances, so they stay sharp at any distance */
const LINES = /* glsl */`
float bar(vec2 p, vec2 a, vec2 b){ vec2 c=(a+b)*.5,h=abs(b-a)*.5+.06; vec2 d=abs(p-c)-h; return max(d.x,d.y); }
float frameD(vec2 p, vec2 c, vec2 h){ vec2 d=abs(p-c)-h; return abs(max(d.x,d.y))-.06; }
float ring(vec2 p, vec2 c, float r){ return abs(length(p-c)-r)-.06; }
float lines(vec2 p){
  float d=1e3;
  if(uKind<.5){
    d=min(d,frameD(p,vec2(0.,${(PITCH.l / 2).toFixed(1)}),vec2(${(PITCH.w / 2).toFixed(1)},${(PITCH.l / 2).toFixed(1)})));
    vec2 q=vec2(p.x, p.y>${(PITCH.l / 2).toFixed(1)} ? ${PITCH.l.toFixed(1)}-p.y : p.y);
    d=min(d,abs(q.y-${(PITCH.l / 2).toFixed(1)})-.06+step(${(PITCH.w / 2).toFixed(1)},abs(q.x))*9.);
    d=min(d,ring(q,vec2(0.,${(PITCH.l / 2).toFixed(1)}),9.15)); d=min(d,length(q-vec2(0.,${(PITCH.l / 2).toFixed(1)}))-.12);
    d=min(d,frameD(q,vec2(0.,${(PITCH.boxL / 2).toFixed(2)}),vec2(${(PITCH.boxW / 2).toFixed(2)},${(PITCH.boxL / 2).toFixed(2)})));
    d=min(d,frameD(q,vec2(0.,${(PITCH.sixL / 2).toFixed(2)}),vec2(${(PITCH.sixW / 2).toFixed(2)},${(PITCH.sixL / 2).toFixed(2)})));
    d=min(d,length(q-vec2(0.,11.))-.11); d=min(d,max(ring(q,vec2(0.,11.),9.15),${PITCH.boxL.toFixed(1)}-q.y));
    d=min(d,max(ring(vec2(abs(q.x),q.y),vec2(${(PITCH.w / 2).toFixed(1)},0.),1.),max(abs(q.x)-${(PITCH.w / 2).toFixed(1)},-q.y)));
  } else if(uKind<1.5){
    vec2 q=abs(p); d=min(d,frameD(p,vec2(0.),vec2(${(ARENA.w / 2 - 0.12).toFixed(2)},${(ARENA.l / 2 - 0.02).toFixed(2)})));
    d=min(d,q.y-.06+step(${(ARENA.w / 2).toFixed(1)},q.x)*9.); d=min(d,ring(p,vec2(0.),3.)); d=min(d,length(p)-.12);
    d=min(d,frameD(vec2(p.x,q.y),vec2(0.,${(ARENA.l / 2 - ARENA.boxL / 2).toFixed(2)}),vec2(${(ARENA.boxW / 2).toFixed(2)},${(ARENA.boxL / 2).toFixed(2)}))); d=min(d,length(vec2(p.x,q.y)-vec2(0.,${(ARENA.l / 2 - 7).toFixed(1)}))-.1);
  } else {
    vec2 q=abs(p); float w=${(LW / 2).toFixed(2)},l=${(LL / 2).toFixed(2)}; d=min(d,frameD(p,vec2(0.),vec2(w,l))); d=min(d,q.y-.06+step(w,q.x)*9.); d=min(d,ring(p,vec2(0.),6.)); d=min(d,length(p)-.12);
    d=min(d,frameD(vec2(p.x,q.y),vec2(0.,l-${(CZ / 2).toFixed(2)}),vec2(${CX.toFixed(2)},${(CZ / 2).toFixed(2)}))); d=min(d,length(vec2(p.x,q.y)-vec2(0.,l-${PEN.toFixed(2)}))-.11); d=min(d,max(ring(q,vec2(0.,l-${PEN.toFixed(2)}),4.),q.y-l+${CZ.toFixed(2)})); d=min(d,max(ring(q,vec2(w,l),.8),max(q.x-w,q.y-l)));
  }
  return d; }
/* mown stripes, measured in stripes */
float stripe(vec2 p){ return uKind<.5 ? p.y/5.25 : uKind<1.5 ? p.y/3.8 : p.y/4.8334+.5; }`;

/** colour of the turf at a point; the ground and the standing blades share it, so blades never read as specks */
const TURF = /* glsl */`
vec3 turf(vec2 p, vec4 n1, vec4 n2, vec4 n3, float mow){
  vec3 g = mix(vec3(.040,.098,.022), vec3(.070,.148,.034), mow); g *= .72 + .56 * n1.r; g *= .84 + .32 * n2.g; g = mix(g, g * vec3(1.25,1.05,.75), smoothstep(.45,.85,n3.g) * .5);
  float wear = uKind < .5 ? exp(-dot(p * vec2(.16,.34) - vec2(0.,.35), p * vec2(.16,.34) - vec2(0.,.35))) : 0.; g = mix(g, vec3(.12,.105,.048) * (.6 + .7 * n1.r), wear * .42 * smoothstep(.25,.75,n2.g + n1.r * .3)); return g; }`;

export class Pitch {
  readonly group = new Group(); private readonly noise = grassNoise(); private readonly kind = { value: 0 }; private readonly eye = { value: [0, 0] }; private readonly time = { value: 0 }; private readonly worn = { value: 0 }; private blades: Mesh | null = null; readonly ground: Mesh; private readonly tint = { value: new Color('#ffffff') };
  constructor() {
    const mat = new MeshStandardMaterial({ roughness: 0.93, metalness: 0 }); mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uNoise: { value: this.noise }, uKind: this.kind, uWorn: this.worn }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vW; uniform sampler2D uNoise; uniform float uKind, uWorn; vec2 gN;\n${LINES}\n${TURF}`)
        .replace('#include <map_fragment>', /* glsl */`
          vec2 rot = mat2(.8,.6,-.6,.8) * vW; vec4 n1 = texture2D(uNoise, vW * .62), n2 = texture2D(uNoise, rot * .17), n3 = texture2D(uNoise, vW * .021 + .3);
          float band = stripe(vW), w = fwidth(band) * .8, s1 = abs(fract(band * .5) * 2. - 1.) - .5, mow = smoothstep(-w - .015, w + .015, s1);
          vec3 g = turf(vW, n1, n2, n3, mow);
          float d = lines(vW), aa = fwidth(d) + .012; float paint = (1. - smoothstep(-aa, aa, d)) * (.72 + .36 * n1.r); g = mix(g, vec3(.80,.83,.80), clamp(paint, 0., 1.) * .92);
          gN = (n1.ba - .5) * .9 + (n2.ba - .5) * .5; diffuseColor.rgb = g;`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat nf = 1. / (1. + length(vViewPosition) * .05); normal = normalize(normal + (viewMatrix * vec4(gN.x, 0., gN.y, 0.)).xyz * .55 * nf);')
        // mown grass shines when the blades lean away from the viewer
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.98, .86, mow);');
    };
    this.ground = new Mesh(new PlaneGeometry(170, 210), mat); this.ground.rotation.x = -Math.PI / 2; this.ground.receiveShadow = true; this.group.add(this.ground);
  }
  set(kind: PitchKind): void { this.kind.value = kind === 'full' ? 0 : kind === 'arena' ? 1 : 2; this.ground.position.z = kind === 'full' ? PITCH.l / 2 : 0; }
  /** real blades around the camera, placed by the vertex shader so that nothing is uploaded per frame */
  grass(count: number): void {
    if (this.blades) { this.blades.removeFromParent(); this.blades.geometry.dispose(); (this.blades.material as MeshStandardMaterial).dispose(); this.blades = null; } if (!count) return; const g = new InstancedBufferGeometry(), r = new Rng(5), o = new Float32Array(count * 4);
    g.setAttribute('position', new Float32BufferAttribute([-0.0055, 0, 0, 0.0055, 0, 0, -0.0035, 0.55, 0, 0.0035, 0.55, 0, 0, 1, 0], 3)); g.setAttribute('normal', new Float32BufferAttribute([0, 1, 0.25, 0, 1, 0.25, 0, 1, 0.25, 0, 1, 0.25, 0, 1, 0.25], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    for (let i = 0; i < count; i++) { o[i * 4] = r.next(); o[i * 4 + 1] = r.next(); o[i * 4 + 2] = r.next() * 6.283; o[i * 4 + 3] = r.range(0.6, 1.25); } const a = new InstancedBufferAttribute(o, 4); a.setUsage(DynamicDrawUsage); g.setAttribute('aSeed', a); g.instanceCount = count;
    const m = new MeshStandardMaterial({ roughness: 0.9, side: 2 }), R = count > 12000 ? 9 : 6.5; m.onBeforeCompile = s => { Object.assign(s.uniforms, { uEye: this.eye, uTime: this.time, uNoise: { value: this.noise }, uKind: this.kind, uTintG: this.tint }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aSeed; uniform vec2 uEye; uniform float uTime, uKind; uniform sampler2D uNoise; varying vec3 vC;\n${LINES}\n${TURF}`).replace('#include <begin_vertex>', /* glsl */`
      float R=${R.toFixed(1)}; vec2 cell = uEye + (fract(aSeed.xy - uEye / (2.*R)) - .5) * 2. * R; float far = length(cell - uEye) / R, k = 1. - smoothstep(.55, 1., far); float h = .026 * aSeed.w * k; float c = cos(aSeed.z), s0 = sin(aSeed.z); vec3 q = position; q.x *= 1. + far * 1.5; float bend = q.y * q.y * (.014 + .006 * sin(uTime * 1.7 + cell.x * .8 + cell.y * .6)); vec3 transformed = vec3(cell.x + c * q.x + s0 * bend, q.y * h, cell.y + s0 * q.x - c * bend);
      float band = stripe(cell); float mow = step(0., abs(fract(band * .5) * 2. - 1.) - .5); vC = turf(cell, texture2D(uNoise, cell * .62), texture2D(uNoise, mat2(.8,.6,-.6,.8) * cell * .17), texture2D(uNoise, cell * .021 + .3), mow) * (.86 + .5 * q.y * q.y); float d = lines(cell); vC = mix(vC, vec3(.75,.78,.74), (1. - smoothstep(-.01,.03,d)) * .85);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <map_fragment>', 'diffuseColor.rgb = vC;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); vec3 nonPerturbedNormal = normal;'); };
    this.blades = new Mesh(g, m); this.blades.frustumCulled = false; this.blades.receiveShadow = true; this.group.add(this.blades);
  }
  update(t: number, eye: Vector3, dir: Vector3): void { this.time.value = t; const k = Math.min(6, 2.5 + eye.y * 1.6), l = Math.hypot(dir.x, dir.z) || 1; this.eye.value = [eye.x + dir.x / l * k, eye.z + dir.z / l * k]; if (this.blades) this.blades.visible = eye.y < 4.5; }
  dispose(): void { this.grass(0); this.noise.dispose(); this.ground.geometry.dispose(); (this.ground.material as MeshStandardMaterial).dispose(); }
}
export const canvasTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); return new CanvasTexture(c); };
