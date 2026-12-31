import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { PerspectiveCamera } from 'three';
import { GameEngine } from '../engine/GameEngine.ts';
import { loadAthlete } from '../view/AthleteView.ts';
import { dprRange, guessQuality, type Quality } from '../view/quality.ts';
import { live } from './bits.tsx';
import { Hud } from './Hud.tsx';
import { FriendlyScreen, FrikikScreen, Invite, LeagueScreen, LookScreen, Match, Menu, NameScreen, OnlineScreen, Practice, RanksScreen, RoomScreen, StatsScreen, TeamScreen } from './Screens.tsx';
import { SettingsScreen } from './Settings.tsx';
import { app, profile, settings } from './store.ts';

const DOWN: Record<Quality['name'], Quality['name']> = { high: 'medium', medium: 'low', low: 'low' };
/** the only place where React touches the picture: it creates the engine and gives it a pulse */
function Driver({ setDpr }: { setDpr: (d: number) => void }): ReactNode {
  const gl = useThree(s => s.gl), scene = useThree(s => s.scene), camera = useThree(s => s.camera) as PerspectiveCamera, size = useThree(s => s.size), eng = useRef<GameEngine | null>(null), choice = settings.use(s => s.quality), [q, setQ] = useState<Quality['name']>(() => choice === 'auto' ? guessQuality() : choice), low = useRef(0);
  useEffect(() => { let dead = false; loadAthlete(new URL('model/', document.baseURI).href).then(A => { if (dead) return; const e = new GameEngine(gl, scene, camera, A, gl.domElement, q); eng.current = live.engine = e; const named = profile.get().name.length >= 2; app.set({ ready: true, screen: named ? 'menu' : 'name' }); if (named) void e.net.connect(); if (import.meta.env.DEV || new URLSearchParams(location.search).has('test')) (window as unknown as { FRIKIK: GameEngine }).FRIKIK = e; }).catch((x: unknown) => { console.error('load failed', x); app.set({ fail: 'Oyun dosyaları yüklenemedi. Bağlantını denetleyip sayfayı yenile.' }); }); return () => { dead = true; eng.current?.dispose(); }; }, []);
  useEffect(() => { setQ(choice === 'auto' ? guessQuality() : choice); }, [choice]); useEffect(() => { eng.current?.quality(q); app.set({ quality: q }); low.current = 0; }, [q]); useEffect(() => { setDpr(dprRange(q, size.width, size.height)[1]); }, [q, size.width, size.height]);
  useFrame((_, dt) => eng.current?.frame(dt));
  // pixels first, decoration second: the simulation itself never gets cheaper
  return <PerformanceMonitor ms={350} iterations={7} threshold={0.8} flipflops={5} bounds={() => [44, 56]} factor={1} step={0.25} onChange={({ factor }) => { const [floor, top] = dprRange(q, size.width, size.height); setDpr(floor + (top - floor) * factor); if (factor === 0 && choice === 'auto' && ++low.current > 1 && q !== 'low') setQ(DOWN[q]); }} />;
}
const PAGES: Record<string, () => ReactNode> = { name: NameScreen, menu: Menu, league: LeagueScreen, team: TeamScreen, friendly: FriendlyScreen, frikik: FrikikScreen, match: Match, practice: Practice, online: OnlineScreen, room: RoomScreen, settings: SettingsScreen, look: LookScreen, stats: StatsScreen, ranks: RanksScreen, game: Hud };
export function App(): ReactNode {
  const screen = app.use(s => s.screen), fail = app.use(s => s.fail), toasts = app.use(s => s.toasts), /* Canvas puts its own dpr back every time App renders, so the governor's choice has to live here */ [dpr, setDpr] = useState(() => { const c = settings.get().quality; return dprRange(c === 'auto' ? guessQuality() : c, innerWidth, innerHeight)[1]; }), [lost, setLost] = useState(false), P = PAGES[screen]; useEffect(() => { document.body.dataset.screen = screen; document.getElementById('boot')?.remove(); }, [screen]);
  useEffect(() => { const k = (e: KeyboardEvent): void => { if (e.key !== 'Escape' || app.get().screen === 'game') return; const s = app.get().screen; if (s === 'room') { live.engine?.net.leave(); app.set({ screen: 'online' }); } else if (s !== 'menu' && s !== 'name' && s !== 'load') { if (s === 'online') live.engine?.net.leave(); app.set({ screen: 'menu' }); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return <><Canvas className="stage" shadows="percentage" dpr={dpr} gl={{ antialias: true, powerPreference: 'high-performance', stencil: false }} camera={{ fov: 40, near: 0.1, far: 700, position: [0, 3, 30] }} onCreated={({ gl }) => { const c = gl.domElement; c.addEventListener('webglcontextlost', e => { e.preventDefault(); setLost(true); }); c.setAttribute('aria-hidden', 'true'); }} fallback={<p>Bu tarayıcı 3 boyutlu çizimi desteklemiyor.</p>}><Driver setDpr={setDpr} /></Canvas>
    {screen === 'load' && !fail && <div className="load" role="status"><h1>Atkı Ligi</h1><i /><p>Stadyum hazırlanıyor</p></div>}{(fail || lost) && <div className="over"><section className="endcard"><h2>{lost ? 'Görüntü durdu' : 'Açılamadı'}</h2><p>{lost ? 'Cihaz ekran kartını oyundan aldı. Yenileyince kaldığın menüden devam edersin.' : fail}</p><div className="row"><button type="button" className="b pri" onClick={() => location.reload()}><span>Yenile</span></button></div></section></div>}
    {P && <P />}<Invite /><div className="toasts" role="status" aria-live="polite">{toasts.map(t => <p key={t.id}>{t.text}</p>)}</div></>;
}
