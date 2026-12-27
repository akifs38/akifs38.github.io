import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { DT } from '../src/shared/constants.ts';
import { MatchSim } from '../src/shared/sim/MatchSim.ts';
import { SetPieceSim } from '../src/shared/sim/SetPieceSim.ts';
import { loadAthlete } from '../src/client/view/AthleteView.ts';
import { GameView } from '../src/client/view/GameView.ts';
import { DEFAULT_LOOK, KEEPER_LOOK, RIVAL_LOOK } from '../src/client/view/kit.ts';
import { QUALITY, type Venue } from '../src/client/view/quality.ts';
import type { CameraName } from '../src/client/view/CameraController.ts';
import { overWall } from '../test/lib/aim.ts';
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const r = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(num('dpr', 1)); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.toneMapping = ACESFilmicToneMapping; document.body.append(r.domElement); const scene = new Scene(), cam = new PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 700), t0 = performance.now(), A = await loadAthlete(new URL('../public/model/', location.href).href), v = new GameView(r, scene, cam, A, QUALITY[(q.get('q') ?? 'high') as 'high'], (q.get('v') ?? 'night') as Venue); v.ball.dress(num('ball', 0)); const T = num('t', 0);
if (q.get('m') === 'match') { const s = new MatchSim({ seed: num('seed', 7), seconds: 120, level: 'advanced', sides: ['ai', 'ai'], perTeam: 2, keepers: [true, true] }); v.showMatch(s, [DEFAULT_LOOK, RIVAL_LOOK]); for (let i = 0; i < T * 60; i++) { v.beforeTick(s); s.step([null, null]); if (i > T * 60 - 90) { v.lens.match(s, 0, v.ballPos, DT); v.update(DT, s, 1); } } v.aim.rings(s, 0, ['#fff', '#f55']); v.lens.cut(); v.lens.match(s, 0, v.ballPos, DT); v.update(DT, s, 1); }
else { const s = new SetPieceSim({ kind: q.get('m') === 'pen' ? 'penalty' : 'freekick', humanKeeper: false, level: 'advanced', seed: num('seed', 5) }); s.place({ x: num('x', -5), z: num('z', 22), wall: num('w', 5) }); v.showSetPiece(s, { shooter: DEFAULT_LOOK, keeper: KEEPER_LOOK, wall: RIVAL_LOOK }); const c = overWall(s.spot, num('tx', 2.9), num('ty', 1.8), 'curve', num('bend', 0.7)); v.lens.use((q.get('c') ?? 'behind') as CameraName, true); s.pose(c); const go = T >= 0; if (go && T > 0) s.shoot(c); const n = Math.max(20, T * 60); if (q.has('cheer')) v.stadium.cheer(1); for (let i = 0; i < n; i++) { v.beforeTick(s); s.step(); v.lens.setPiece(s, v.ballPos, c.yaw, DT, 0); v.update(DT, s, 1); } if (T === 0) v.aim.show(s, c, 0.9, cam.position, 1); if (!q.has('soft')) { v.lens.cut(); v.lens.setPiece(s, v.ballPos, c.yaw, DT, 0); } v.update(DT, s, 1); }
r.render(scene, cam); console.log(`kurulum ${(performance.now() - t0).toFixed(0)} ms, çizim ${r.info.render.calls}, üçgen ${r.info.render.triangles}`); document.title = 'ok';
