import { Bone, BufferGeometry, type Camera, Color, DoubleSide, Float32BufferAttribute, Group, Matrix4, type Material, MeshStandardMaterial, NoColorSpace, Object3D, Skeleton, SkinnedMesh, Sphere, SRGBColorSpace, type Texture, TextureLoader, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Look } from '../../shared/net/protocol.ts';
import { AnimationController, type Motion } from './AnimationController.ts';
import { paintKit } from './kit.ts';
import { Clip, type Moves, type Rig } from './rig.ts';

export const HAIRS = ['short02', 'short03', 'short04', 'afro01', 'bald'] as const, HAIR_NAMES = ['Kısa', 'Dalgalı', 'Yana taralı', 'Afro', 'Kazınmış'] as const, SKINS = ['light', 'olive', 'brown', 'dark'] as const;
export interface AthleteAssets { rig: Rig; clips: Record<string, Clip>; geo: Record<string, BufferGeometry>; skins: Texture[]; heads: Texture[]; cloth: Texture; inverses: Matrix4[] }

let cache: Promise<AthleteAssets> | null = null;
export const loadAthlete = (base: string): Promise<AthleteAssets> => cache ??= load(base).catch(e => { cache = null; throw e; });
async function load(base: string): Promise<AthleteAssets> {
  const get = async (f: string): Promise<Response> => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r; }, tl = new TextureLoader(), tex = (f: string, srgb = true): Promise<Texture> => tl.loadAsync(base + f).then(t => { t.flipY = false; t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.anisotropy = 4; return t; });
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); const [glb, meta, bin, cloth, skins, heads] = await Promise.all([loader.loadAsync(base + 'athlete.glb'), get('moves.json').then(r => r.json() as Promise<Moves>), get('moves.bin').then(r => r.arrayBuffer()), tex('cloth_normal.webp', false), Promise.all(SKINS.map(s => tex(`skin_${s}.webp`))), Promise.all(HAIRS.map(h => tex(`head_${h}.webp`)))]);
  const meshes: SkinnedMesh[] = []; glb.scene.updateMatrixWorld(true); glb.scene.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) meshes.push(o as SkinnedMesh); }); const sk = meshes[0]!.skeleton, names = sk.bones.map(b => b.name), rest = sk.bones.map(b => b.getWorldPosition(new Vector3())), parent = sk.bones.map(b => names.indexOf(b.parent?.name ?? '')), index = Object.fromEntries(names.map((n, i) => [n, i])), rig: Rig = { names, parent, rest, index, local: rest.map((r, i) => parent[i]! < 0 ? r.clone() : r.clone().sub(rest[parent[i]!]!)) };
  // undo the quantisation of the file once, so that all meshes and players share one simple skeleton
  const geo: Record<string, BufferGeometry> = {}, v = new Vector3(); for (const m of meshes) { const s = m.geometry, M = new Matrix4().makeTranslation(rest[0]!.x, rest[0]!.y, rest[0]!.z).multiply(m.skeleton.boneInverses[m.skeleton.bones.findIndex(b => b.name === names[0])]!), map = m.skeleton.bones.map(b => index[b.name]!), g = new BufferGeometry(), n = s.attributes.position!.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), U1 = new Float32Array(n * 2), J = new Uint16Array(n * 4), W = new Float32Array(n * 4), a = s.attributes;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.position!, i).applyMatrix4(M).toArray(P, i * 3); v.fromBufferAttribute(a.normal!, i).normalize().toArray(N, i * 3); U[i * 2] = a.uv!.getX(i); U[i * 2 + 1] = a.uv!.getY(i); U1[i * 2] = a.uv1!.getX(i); U1[i * 2 + 1] = a.uv1!.getY(i); let t = 0; for (let k = 0; k < 4; k++) { J[i * 4 + k] = map[a.skinIndex!.getComponent(i, k)]!; t += W[i * 4 + k] = a.skinWeight!.getComponent(i, k); } for (let k = 0; k < 4; k++) W[i * 4 + k]! /= t || 1; }
    g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setAttribute('uv', new Float32BufferAttribute(U, 2)); g.setAttribute('uv1', new Float32BufferAttribute(U1, 2)); g.setAttribute('skinIndex', new Float32BufferAttribute(J, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(W, 4)); g.setIndex(s.index!.clone()); g.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 2.4); let name = m.name, o: Object3D | null = m; while (o && !/^(skin|kit|head_)/.test(name)) { o = o.parent; name = o?.name ?? ''; } geo[name] = g; }
  const data = new Int16Array(bin), clips = Object.fromEntries(Object.entries(meta.clips).map(([k, c]) => [k, new Clip(rig, c, meta.bones, data)])); return { rig, clips, geo, skins, heads, cloth, inverses: rest.map(r => new Matrix4().makeTranslation(-r.x, -r.y, -r.z)) };
}

/** skin: arms and hands can be dressed (long sleeves, gloves) without extra meshes */
function skinMaterial(map: Texture, sleeve: Color | null, glove: Color | null): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map, roughness: 0.56, metalness: 0 }); m.onBeforeCompile = s => {
    s.uniforms.uSleeve = { value: sleeve ?? new Color(0) }; s.uniforms.uGlove = { value: glove ?? new Color(0) }; s.uniforms.uDress = { value: [sleeve ? 1 : 0, glove ? 1 : 0] };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv1; varying float vZone; uniform float uDress[2];').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = uv1.x; transformed += normal * (vZone > 1.5 ? .013 * uDress[1] : vZone > .5 ? .011 * uDress[0] : 0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vZone; uniform vec3 uSleeve, uGlove; uniform float uDress[2];').replace('#include <map_fragment>', '#include <map_fragment>\nfloat kGlove = step(1.5, vZone) * uDress[1], kSleeve = step(.5, vZone) * (1. - step(1.5, vZone)) * uDress[0]; diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.06, 1., .97), uGlove, kGlove); diffuseColor.rgb = mix(diffuseColor.rgb, uSleeve, kSleeve);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .85, max(kGlove, kSleeve));')
      // light bleeding through skin at the terminator
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\nfloat wrapN = dot(normal, directionalLights[0].direction); reflectedLight.directDiffuse += (1. - max(kGlove, kSleeve)) * diffuseColor.rgb * vec3(.42, .1, .05) * directionalLights[0].color * smoothstep(-.35, .05, wrapN) * (1. - smoothstep(.05, .4, wrapN)) * .22;\n#endif');
  }; m.customProgramCacheKey = () => 'athlete-skin'; return m;
}
function headMaterial(map: Texture, tint: Color): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map, alphaTest: 0.42, side: DoubleSide, roughness: 0.62 }); m.onBeforeCompile = s => {
    s.uniforms.uTint = { value: tint }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv1; varying float vZone;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = uv1.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vZone; uniform vec3 uTint;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat kHair = step(.5, vZone); float lum = dot(diffuseColor.rgb, vec3(.35, .45, .2)); diffuseColor.rgb = mix(diffuseColor.rgb, uTint * (.45 + 1.5 * lum), kHair); if (vZone > 1.5) diffuseColor.rgb = vec3(.02);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.12, .62, kHair);');
  }; m.customProgramCacheKey = () => 'athlete-head'; return m;
}

/** One visible footballer: three skinned meshes on one skeleton, driven by an AnimationController. */
export class AthleteView {
  readonly root = new Group(); readonly anim: AnimationController; private bones: Bone[] = []; private skeleton: Skeleton; private parts: { mesh: SkinnedMesh; name: string }[] = []; private low = false; private look: Look; private readonly lid: [number, number]; private readonly eye: [number, number]; private readonly jaw: number;
  constructor(private readonly A: AthleteAssets, look: Look, private readonly keeper = false, readonly height = 1, private readonly texSize = 1024) {
    const { rig } = A; rig.names.forEach((n, i) => { const b = new Bone(); b.name = n; b.position.copy(rig.local[i]!); this.bones.push(b); if (rig.parent[i]! >= 0) this.bones[rig.parent[i]!]!.add(b); else this.root.add(b); }); this.skeleton = new Skeleton(this.bones, A.inverses.map(m => m.clone())); this.anim = new AnimationController(rig, A.clips); this.look = look; this.lid = [rig.index.LeftLid!, rig.index.RightLid!]; this.eye = [rig.index.LeftEye!, rig.index.RightEye!]; this.jaw = rig.index.Jaw!; this.root.scale.setScalar(height); this.dress(look);
  }
  dress(look: Look): void {
    this.look = look; for (const p of this.parts) { p.mesh.removeFromParent(); free(p.mesh.material as Material); } this.parts = []; const { A } = this, kit = new MeshStandardMaterial({ map: paintKit(look, this.texSize), normalMap: A.cloth, roughness: 0.82, side: DoubleSide }); kit.normalScale.set(0.55, 0.55);
    const add = (name: string, m: Material): void => { const g = A.geo[this.low ? `${name}_low` : name]!, s = new SkinnedMesh(g, m); s.boundingSphere = g.boundingSphere!.clone(); s.bind(this.skeleton, new Matrix4()); s.castShadow = true; s.receiveShadow = true; this.root.add(s); this.parts.push({ mesh: s, name }); };
    add('skin', skinMaterial(A.skins[look.skin] ?? A.skins[0]!, this.keeper ? new Color(look.shirt) : null, this.keeper ? new Color('#e8ecef') : null)); add('kit', kit); add(`head_${HAIRS[look.hair] ?? 'bald'}`, headMaterial(A.heads[look.hair] ?? A.heads[4]!, new Color(look.tint)));
  }
  /** fewer triangles for players who are far away or only cast shadows */
  detail(low: boolean): void { if (low === this.low) return; this.low = low; for (const p of this.parts) p.mesh.geometry = this.A.geo[low ? `${p.name}_low` : p.name]!; }
  distanceDetail(c: Camera, bias = 1): void { this.detail(c.position.distanceTo(this.root.position) * bias > (this.low ? 15 : 17)); }
  place(x: number, y: number, z: number, face: number): void { this.root.position.set(x, y, z); this.root.rotation.y = face; }
  /** world position → the model space the stances use */
  toModel(x: number, y: number, z: number, o: Vector3): Vector3 { const f = this.root.rotation.y, dx = x - this.root.position.x, dz = z - this.root.position.z, c = Math.cos(f), s = Math.sin(f); return o.set((dx * c - dz * s) / this.height, (y - this.root.position.y) / this.height, (dx * s + dz * c) / this.height); }
  update(dt: number, m: Motion, o?: Parameters<AnimationController['update']>[2]): void {
    this.anim.update(dt, m, o); const p = this.anim.pose, a = this.anim; for (let i = 0; i < this.bones.length; i++) this.bones[i]!.quaternion.copy(p.q[i]!); this.bones[0]!.position.copy(p.hip);
    this.bones[this.jaw]!.rotation.set(p.jaw * 0.3, 0, 0); for (const l of this.lid) this.bones[l]!.rotation.set(a.blink * 0.5 + a.eyePitch * 0.4, 0, 0); for (const e of this.eye) this.bones[e]!.rotation.set(a.eyePitch, a.eyeYaw, 0);
  }
  get current(): Look { return this.look; }
  dispose(): void { for (const p of this.parts) free(p.mesh.material as Material); this.skeleton.dispose(); this.root.removeFromParent(); }
}
function free(m: Material): void { const s = m as MeshStandardMaterial; if (s.normalMap) s.map?.dispose(); m.dispose(); }
