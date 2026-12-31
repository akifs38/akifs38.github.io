import { BALL, DT } from '../../../shared/constants.ts';
import { ALAN, BOY, type Gol, type Isaret, L, Mac, type Olay, type Oyuncu, W } from '../../../shared/league/mac.js';
import { record } from '../../../shared/league/season.ts';
import { NO, puan, TAKIM } from '../../../shared/league/takim.js';
import { wrapAngle } from '../../../shared/math.ts';
import type { Look } from '../../../shared/net/protocol.ts';
import { newBall } from '../../../shared/physics/PhysicsEngine.ts';
import { live } from '../../ui/bits.tsx';
import { type EndCard, hud, profile, season, stats } from '../../ui/store.ts';
import { awayKit, KEEPER_LOOK, teamKit, teamMarks } from '../../view/kit.ts';
import type { GameEngine } from '../GameEngine.ts';
import type { Action } from '../InputManager.ts';
import { type Command, Play, vibrate } from './Play.ts';

export interface LeagueOptions { rival: number; /** counts for the table */ league: boolean }
/** seconds per half */
const HALF = Number(new URLSearchParams(location.search).get('sure')) || 90;
const BREAKS: Record<Olay['tur'], string> = { santra: '', tac: 'Taç', korner: 'Korner', aut: 'Aut', serbest: 'Serbest vuruş', penalti: 'Penaltı' };
/** names of the three places a goal is shown from, as in CameraController.again */
const ANGLES = ['keeper', 'side', 'behind'] as const;
const PRESS = 'Pres’e basılı tut: adamın topa koşar, biri de yardıma gelir';
/** how the numbers of a frame are carried from one tick to the next: angles the short way round, clocks and codes not at all */
const TURN = 1, STEP = 2, KIND = new Uint8Array(BOY); for (let i = 0; i < 12; i++) { const j = 3 + i * ALAN; KIND[j + 2] = TURN; for (const q of [3, 4, 7, 8, 11]) KIND[j + q] = STEP; }
function between(a: Float32Array, b: Float32Array, u: number, o: Float32Array): Float32Array { for (let i = 0; i < BOY; i++) o[i] = KIND[i] === STEP ? b[i]! : KIND[i] === TURN ? a[i]! + wrapAngle(b[i]! - a[i]!) * u : a[i]! + (b[i]! - a[i]!) * u; if (Math.hypot(b[0]! - a[0]!, b[2]! - a[2]!) > 3) for (let i = 0; i < 3; i++) o[i] = b[i]!; return o; }

/** faces of the six, the same people for a team in every match */
const FACES: Pick<Look, 'skin' | 'hair' | 'tint'>[] = [{ skin: 0, hair: 2, tint: '#3a2718' }, { skin: 1, hair: 0, tint: '#17100c' }, { skin: 2, hair: 3, tint: '#0f0c0a' }, { skin: 0, hair: 1, tint: '#8a6a3c' }, { skin: 1, hair: 4, tint: '#2b1d14' }, { skin: 3, hair: 0, tint: '#0f0c0a' }, { skin: 1, hair: 1, tint: '#2b1d14' }, { skin: 0, hair: 0, tint: '#5a3b22' }], BOOTS = ['#e9ecef', '#101114', '#d3213a', '#2f7de0', '#ff7a1a', '#101114'];
/** my forward: the player from the "look" page */
const ME = 4;
function squad(t: number, away: boolean, keeper: Partial<Look>, me: Look | null): Look[] { const kit = teamKit(t, away); return NO.map((number, i) => { const f = FACES[(i + t * 3) % FACES.length]!; if (!i) return { ...KEEPER_LOOK, ...keeper, ...f, number }; return { ...kit, ...f, boots: BOOTS[(i + t) % BOOTS.length]!, number, ...(me && i === ME ? { skin: me.skin, hair: me.hair, tint: me.tint, boots: me.boots, number: me.number } : {}) }; }); }

/** 6-a-side: the match rules of mac.js, the players, pitch and stadium of everything else. */
export class LeagueMode extends Play {
  readonly sim = { ball: newBall() }; private readonly mac: Mac; private readonly team: number; private readonly colors: [string, string]; private last: Float32Array = new Float32Array(BOY); private now: Float32Array = new Float32Array(BOY); private readonly mid = new Float32Array(BOY); private state: 'play' | 'goal' | 'replay' | 'break' | 'over' = 'play'; private over = false;
  private power = -1; private passing = -1; private film: Float32Array[] = []; private filmAt = 0; private clip: { f: Float32Array[]; t: number; n: number; s: number } | null = null; private tipT = 0; private lessons: ['attack' | 'defend', string][] = []; private left = 0; private radarT = 0; private netted = false; private offs = 0; private timers: ReturnType<typeof setTimeout>[] = [];
  constructor(e: GameEngine, readonly o: LeagueOptions) {
    super(e); e.input.context = 'match'; const S = season.get(), t = this.team = S.t ?? 0, me = profile.get().look, away = awayKit(t, o.rival); this.colors = teamMarks(teamKit(t), teamKit(o.rival, away));
    const orange = [teamKit(t).shirt, teamKit(o.rival, away).shirt].some(c => /^#f[2-5]/.test(c) && c !== '#f1f0ea') ? { shirt: '#6d4bd1', shorts: '#2a1d57', socks: '#6d4bd1', trim: '#ffffff' } : { shirt: '#e8791e', shorts: '#1b1d22', socks: '#e8791e', trim: '#1b1d22' };
    this.mac = new Mac({ zor: S.zor, tohum: (Math.random() * 1e9) | 0, sure: HALF, olay: this.event }); this.mac.yaz(this.now); this.last.set(this.now); e.view.showLeague([...squad(t, false, {}, me), ...squad(o.rival, away, orange, null)]); e.view.lens.cut(); e.view.settle();
    hud.set({ kind: 'match', league: o.league ? 'league' : 'friendly', title: 'Atkı Ligi', names: [TAKIM[t]!.ad, TAKIM[o.rival]!.ad], colors: this.colors, score: [0, 0], clock: '1’' }); e.audio.whistle();
    const first = !S.oynadi, start = this.mac.d.tk === 0; this.tip(first ? (start ? 'Sol tarafta sürükle: koş. Pas ile maçı başlat.' : 'Sol tarafta sürükle: koş') : start ? 'Pas ile başlat' : '', 5); this.lessons = first ? [['attack', 'Üçgen pasın kime gideceğini gösterir. İçi boşsa yol kapalı'], ['attack', 'Kaleye yaklaşınca Şut’a basılı tut, bırak'], ['attack', 'Uzun, topu havadan ileri atar'], ['defend', PRESS], ['defend', 'Kay topu alır, Geç öbür oyuncuya geçer']] : S.pres ? [] : [['defend', PRESS]]; season.set({ oynadi: 1, pres: 1 });
  }
  private who(p: Oyuncu): string { return p.t === 0 && p.i === ME && profile.get().name ? profile.get().name : TAKIM[p.t ? this.o.rival : this.team]!.kisi[p.i]!; }
  private tip(text: string, s = 2.2): void { this.tipT = s; hud.set({ tip: text }); }
  private later(ms: number, f: () => void): void { this.timers.push(setTimeout(f, ms)); }

  private event = (t: string, v: Olay): void => {
    const { audio: a, view } = this.e, p = this.sim.ball.p, M = this.mac; switch (t) {
      case 'vurus': a.kick(p, 0.15 + v.g * 0.5); if (v.p.t === 0 && this.mac.aktif) vibrate(8); break;
      case 'sut': a.kick(p, 0.5 + v.g * 0.5); a.crowd('build'); view.lens.kick(0.15 + v.g * 0.3); if (v.p.t === 0) vibrate(16); break;
      case 'sek': a.bounce(p, v.h); break; case 'direk': a.post(p, v.h); a.crowd('near'); view.lens.kick(0.8); vibrate([10, 20, 30]); break;
      case 'tuttu': case 'celdi': a.gloves(p, t === 'celdi' ? 18 : 12); a.crowd('save'); this.tip(`${this.who(v.p)} kurtardı`, 1.6); break;
      case 'auta': if (v.yakin) a.crowd('near'); break; case 'kay': a.slide({ x: v.p.x, y: 0, z: v.p.z }); break; case 'kapti': a.body(p, 12); if (v.p.t === 0) vibrate(14); break; case 'faul': a.whistle(); vibrate(40); break;
      case 'dur': { if (v.tur !== 'serbest' && v.tur !== 'penalti') a.whistle(); const mine = v.tk === 0; this.tip(BREAKS[v.tur] + (mine ? (v.tur === 'penalti' ? ': yön ver, Şut’a basılı tut' : v.tur === 'serbest' ? ': pas ya da şut' : ': senin') : v.tur === 'penalti' ? ': kalecinin atlayacağı yönü tut' : ''), v.tur === 'penalti' ? 4 : 2); break; }
      case 'gol': { const mine = v.t === 0; a.crowd(mine ? 'goal' : 'away'); a.whistle(); view.stadium.cheer(mine ? 1 : 0.35); vibrate(mine ? [30, 40, 60] : 30); this.state = 'goal'; this.netted = false; this.letGo(); if (mine) stats.set(s => ({ goals: s.goals + 1 })); hud.set({ score: [...M.skor], banner: mine ? 'GOL!' : 'Gol yedik', sub: this.line(v), tip: '' }); break; }
      case 'devre': case 'bitti': this.state = t === 'devre' ? 'break' : 'over'; this.letGo(); a.whistle(t === 'bitti'); hud.set({ tip: '' }); this.later(900, t === 'devre' ? () => this.half() : () => this.end()); break;
    }
  };
  private line(g: Pick<Gol, 'dk' | 'p' | 'kk'>): string { return `${g.dk}’ ${this.who(g.p)}${g.kk ? ' (kendi kalesine)' : ''}`; }
  private card(c: Pick<EndCard, 'title' | 'sub' | 'rematch'> & Partial<EndCard>): void { const [a, b] = this.mac.ist as [Mac['ist'][number], Mac['ist'][number]], own = Math.round(a.top / (a.top + b.top || 1) * 100), s = (n: number): string => String(n); hud.set({ banner: '', sub: '', end: { score: `${this.mac.skor[0]} - ${this.mac.skor[1]}`, names: hud.get().names, online: false, rows: [['Şut', s(a.sut), s(b.sut)], ['İsabetli', s(a.isabet), s(b.isabet)], ['Kurtarış', s(a.kurtaris), s(b.kurtaris)], ['Topla oynama', `%${own}`, `%${100 - own}`], ['Faul', s(a.faul), s(b.faul)]], goals: this.mac.goller.map(g => ({ text: this.line(g), color: this.colors[g.t] })), ...c } }); }
  private half(): void { this.card({ title: 'Devre arası', sub: '', rematch: 'İkinci yarı', leave: null, act: () => { hud.set({ end: null }); this.mac.ikinci(); this.restart(); this.e.audio.whistle(); } }); }
  private end(): void {
    if (this.over) return; this.over = true; const [a, b] = this.mac.skor, won = a > b, lg = this.o.league; this.played(won, false); stats.set(s => ({ shots: s.shots + this.mac.ist[0]!.sut })); if (lg) season.set(s => record(s, a, b)); const S = season.get(), champion = lg && S.lig.length === 6 && puan(S.lig)[0]!.t === S.t; if (won || champion) { this.e.audio.crowd('goal'); this.e.view.stadium.cheer(1); }
    this.card({ title: champion ? 'Lig şampiyonu oldun!' : a === b ? 'Berabere' : won ? 'Kazandın' : 'Kaybettin', sub: lg ? (won ? '3 puan' : a === b ? '1 puan' : 'Puan yok') : 'Dostluk maçı', rematch: lg ? 'Puan durumu' : 'Yeniden oyna', leave: lg ? null : 'Menü', act: lg ? () => this.e.leaveGame('menu') : undefined });
  }
  /** after a kick-off has been set up again */
  private restart(): void { this.mac.yaz(this.now); this.last.set(this.now); this.film = []; this.clip = null; this.state = 'play'; this.e.view.lens.cut(); this.e.view.settle(); this.e.input.clear(); hud.set({ banner: '', sub: '', replay: false }); if (this.mac.d.tk === 0) this.tip('Pas ile başlat'); }
  private letGo(): void { this.power = this.passing = -1; this.mac.girdi.x = this.mac.girdi.z = 0; this.mac.girdi.pres = false; document.documentElement.style.setProperty('--power', '0'); hud.set({ charging: false }); }

  // ------------------------------------------------------------------ hands: a tap passes, a hold on Pass or the Long key lifts the ball, a hold on Shoot loads it
  press(a: Action): void {
    if (this.state === 'replay') { this.finishReplay(); return; } if (this.state !== 'play') return; const M = this.mac, att = M.hucum(), /* on glass Shoot and Pass are gone while defending: a late finger must not turn into a sliding tackle */ keys = this.e.input.device !== 'touch';
    switch (a) { case 'shoot': if (att) this.power = 0; else if (keys) M.bas('sut'); break; case 'pass': if (att) this.passing = 0; else if (keys) M.degis(); break; case 'through': if (att) M.bas('uzun'); break; case 'slide': if (!att) M.bas('sut'); break; case 'swap': if (!att) M.degis(); break; default: }
  }
  release(a: Action): void { if (this.state !== 'play') return; if (a === 'shoot') this.shoot(); if (a === 'pass' && this.passing >= 0) { this.passing = -1; if (this.mac.hucum()) this.mac.bas('pas'); } }
  private shoot(): void { if (this.power < 0) return; const g = Math.min(1, this.power / 0.85); this.power = -1; if (this.mac.hucum()) this.mac.bas('sut', g); }
  override command(c: Command): void { if (this.state !== 'replay') return; if (c.c === 'next') this.finishReplay(); if (c.c === 'camera') { this.clip!.n = (this.clip!.n + 1) % 3; this.e.view.lens.cut(); hud.set({ camera: ANGLES[this.clip!.n]! }); } }
  private hands(dt: number): void {
    const { input: i } = this.e, G = this.mac.girdi, m = i.move(); G.x = m.x; G.z = -m.y; G.pres = i.held('tackle'); if (this.power >= 0 && (this.power += dt) > 1.15) this.shoot(); if (this.passing >= 0 && (this.passing += dt) > 0.24) { this.passing = -1; if (this.mac.hucum()) this.mac.bas('uzun'); }
  }

  // ------------------------------------------------------------------ the goal once more, slowly
  override get replaying(): boolean { return this.state === 'replay'; }
  private showGoal(): void { const f = this.film.slice(-150, -38); if (f.length < 40) { this.finishReplay(); return; } this.clip = { f, t: 0, n: this.mac.goller.length % 3, s: this.mac.b.z > 0 ? 1 : -1 }; this.state = 'replay'; this.e.view.lens.cut(); this.e.view.settle(); hud.set({ replay: true, banner: '', sub: '', camera: ANGLES[this.clip.n]! }); }
  private finishReplay(): void { this.mac.golSonu(); this.restart(); this.e.audio.whistle(); }

  /** the ball of a frame as the picture and the sound need it; the league's ball is drawn at true size */
  private carry(k: Float32Array, a: Float32Array, b: Float32Array, s: number): void { const B = this.sim.ball, { p, v, w } = B, jump = Math.hypot(b[0]! - a[0]!, b[2]! - a[2]!) > 3, f = jump ? 0 : 1 / s; p.x = k[0]!; p.y = Math.max(BALL.r, k[1]! - 0.03); p.z = k[2]!; v.x = (b[0]! - a[0]!) * f; v.y = (b[1]! - a[1]!) * f; v.z = (b[2]! - a[2]!) * f; if (p.y < 0.3) { w.x = v.z / BALL.r; w.z = -v.x / BALL.r; } }

  frame(dt: number): void {
    const { view: V, input: i } = this.e, M = this.mac; i.takeDrag(); let k: Float32Array = this.mid, lag = 0, slow = dt;
    if (this.state === 'replay') { const c = this.clip!; c.t += dt * 30 * 0.62; slow = dt * 0.62; const n = Math.floor(c.t); if (n >= c.f.length - 1) { this.finishReplay(); return; } const a = c.f[n]!, b = c.f[n + 1]!, u = c.t - n; k = between(a, b, u, this.mid); lag = (1 - u) / 30; this.carry(k, a, b, 1 / 30); }
    else {
      if (this.state === 'play') this.hands(dt); const u = this.advance(dt, () => { const t = this.last; this.last = this.now; this.now = t; M.adim(DT); M.yaz(this.now); if ((this.filmAt += DT) >= 1 / 30) { this.filmAt %= 1 / 30; this.film.push(this.now.slice()); if (this.film.length > 165) this.film.shift(); } });
      k = between(this.last, this.now, u, this.mid); lag = (1 - u) * DT; this.carry(k, this.last, this.now, DT); if (this.state === 'goal') { const b = this.sim.ball; if (!this.netted && Math.abs(b.p.z) > L / 2 + 1) { this.netted = true; this.e.audio.net(b.p, 18); } if (M.golT > 2.7) this.showGoal(); }
    }
    const end = this.state === 'over', [x, y] = M.skor, lost = this.state === 'goal' && M.golT > 0.5 ? 1 - M.goller.at(-1)!.t : -1; V.updateLeague(slow, k, this.sim.ball, lag, t => end ? (x === y ? 0 : (t === 0) === x > y ? 1 : -1) : t === lost ? -1 : 0);
    const B = V.ballPos; if (this.state === 'replay') V.lens.again(this.clip!.n, this.clip!.s, B, dt); else if (this.state === 'goal' && M.golT > 0.5) { const j = 3 + M.golcu.n * ALAN; V.lens.scorer(k[j]!, k[j + 1]!, dt); } else V.lens.league(B.x, B.z, dt);
    this.marks(k, dt); if (this.state === 'play') { const j = 3 + M.aktif.n * ALAN; this.steps(dt, k[j]!, k[j + 1]!, k[j + 6]!); this.show(dt); }
  }
  /** a ring under my player and under the one who helps him press, a triangle over the man who would get the pass */
  private marks(k: Float32Array, dt: number): void {
    const V = this.e.view, M = this.mac; if (this.state !== 'play') { V.aim.circles([]); V.aim.mate(null, null, true, V.camera, dt); return; } const at = (p: Oyuncu): { x: number; y: number; z: number } => { const j = 3 + p.n * ALAN; return { x: k[j]!, y: 0, z: k[j + 1]! }; }, q: Isaret | null = M.isaretle(dt, this.passing > 0.12), h = M.yardimci();
    V.aim.circles([{ ...at(M.aktif), color: '#c8f560', size: 1.15 }, ...(h ? [{ ...at(h), color: '#ffffff', size: 0.9 }] : [])]); V.aim.mate(q ? at(q.m) : null, q ? at(M.aktif) : null, q?.acik ?? true, V.camera, dt);
  }
  private show(dt: number): void {
    const M = this.mac, att = M.hucum(); /* the keys do not change under a finger: a loose ball turns from mine to his several times a second */ if (att) this.offs += dt; else this.offs = 0; const mine = att && (!this.e.input.held('tackle') || this.offs > 0.6), charging = this.power >= 0; document.documentElement.style.setProperty('--power', charging ? Math.min(1, this.power / 0.85).toFixed(3) : '0');
    if (this.tipT > 0 && (this.tipT -= dt) <= 0) hud.set({ tip: '' }); if (this.lessons.length && this.tipT <= 0 && M.t > 3 && M.faz === 'oyun' && (this.lessons[0]![0] === 'attack') === att) this.tip(this.lessons.shift()![1], 4); this.left -= dt; if (this.left <= 0) { this.left = 0.1; hud.set({ clock: `${Math.max(1, Math.ceil(M.dk()))}’` }); } hud.set({ hasBall: mine, charging }); if ((this.radarT -= dt) <= 0) { this.radarT = 0.05; this.radar(); }
  }
  private radar(): void {
    const g = live.radar?.getContext('2d'); if (!g) return; const { width: w, height: h } = g.canvas, o = 6, X = (x: number): number => o + (x + W / 2) / W * (w - o * 2), Z = (z: number): number => o + (z + L / 2) / L * (h - o * 2), M = this.mac; g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.strokeRect(o, o, w - o * 2, h - o * 2); g.beginPath(); g.moveTo(o, h / 2); g.lineTo(w - o, h / 2); g.stroke();
    for (const p of M.o) { const me = p === M.aktif; g.beginPath(); g.arc(X(p.x), Z(p.z), me ? 9 : 7, 0, 7); g.fillStyle = this.colors[p.t]; g.fill(); g.lineWidth = me ? 5 : 2; g.strokeStyle = me ? '#c8f560' : 'rgba(255,255,255,.8)'; g.stroke(); } g.beginPath(); g.arc(X(M.b.x), Z(M.b.z), 5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#000'; g.stroke();
  }
  override dispose(): void { super.dispose(); this.timers.forEach(clearTimeout); document.documentElement.style.setProperty('--power', '0'); this.e.view.aim.circles([]); this.e.view.aim.mate(null, null, true, this.e.view.camera, 0); }
}
