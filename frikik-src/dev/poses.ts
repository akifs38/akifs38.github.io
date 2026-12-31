import type { ActionName } from '../src/client/view/AnimationController.ts';
import { AmbientLight, DirectionalLight, GridHelper, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, SphereGeometry, Vector3, WebGLRenderer, PCFShadowMap, Color } from 'three';
import { AthleteView, loadAthlete } from '../src/client/view/AthleteView.ts';
import { KEEPER_LOOK, KITS, DEFAULT_LOOK } from '../src/client/view/kit.ts';
const q = new URLSearchParams(location.search), list = (q.get('l') ?? '').split(',').filter(Boolean), cols = Number(q.get('c') ?? 6), yaw = Number(q.get('yaw') ?? 0.7), dist = Number(q.get('d') ?? 4.2), cy = Number(q.get('y') ?? 0.95), W = innerWidth, H = innerHeight, rows = Math.ceil(list.length / cols);
const r = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.setScissorTest(true); r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.toneMappingExposure = 1; document.body.append(r.domElement);
const A = await loadAthlete(new URL('../public/model/', location.href).href), none = { fwd: 0, side: 0, spin: 0, look: null as Vector3 | null };
list.forEach((it, i) => {
  const [name, t0, kit = '4', skin = '1', hair = '0'] = it.split(':'), t = Number(t0 ?? 0), s = new Scene(); s.background = new Color('#8b939c'); s.add(new HemisphereLight('#dfe9f5', '#5a6a4c', 1.6), new AmbientLight('#fff', 0.25)); const L = new DirectionalLight('#fff4e2', 3); L.position.set(3, 6, 4); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); s.add(L); const f = new Mesh(new PlaneGeometry(8, 8), new MeshStandardMaterial({ color: '#5f8a4a' })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; s.add(f, new GridHelper(4, 8, '#335', '#6a7'));
  const k = kit === 'k', look = k ? KEEPER_LOOK : { ...DEFAULT_LOOK, ...KITS[Number(kit)]!.look, skin: Number(skin), hair: Number(hair) }, a = new AthleteView(A, look, k); s.add(a.root); if (q.has('low')) a.detail(true);
  if (/^(walk|run|side|idle)/.test(name!)) { const v = name === 'walk' ? 1.5 : name === 'run' ? 5.2 : name === 'side' ? 0 : 0; for (let n = 0; n < 60 + t * 60; n++) a.update(1 / 60, { ...none, fwd: v, side: name === 'side' ? 1.6 : 0, look: new Vector3(1, 0.2, 3) }); } else { a.anim.play(name as ActionName, t); for (let n = 0; n < 40; n++) { a.anim.play(name as ActionName, t); a.update(1 / 60, { ...none, look: new Vector3(0, 0.1, 2) }); } }
  if (q.has('blink')) { a.anim.blink = 1; }
  const c = new PerspectiveCamera(30, (W / cols) / (H / rows), 0.05, 50); c.position.set(Math.sin(yaw) * dist, cy + 0.25, Math.cos(yaw) * dist); c.lookAt(0, cy, 0); if (name === 'kick') { const b = new Mesh(new SphereGeometry(0.11), new MeshStandardMaterial()); b.position.set(-0.08, 0.11, 0.42); b.castShadow = true; s.add(b); }
  const w = W / cols, h = H / rows, x = (i % cols) * w, y = H - (Math.floor(i / cols) + 1) * h; r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.render(s, c); a.dispose();
}); document.title = 'ok';
