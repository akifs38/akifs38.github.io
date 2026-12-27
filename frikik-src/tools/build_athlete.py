"""Builds the footballer model from CC0 MakeHuman data and the movement clips from CMU motion capture.

    python3 tools/build_athlete.py <ara3d-data/package/assets> <ara3d/package/dist/index.js> <out dir>

Kit atlas (uv1, origin top left): front 0-.5 x 0-.5 | back .5-1 x 0-.5 | sleeves 0-.5 x .5-.75 (left, right)
shorts .5-1 x .5-.75 (front, back) | socks 0-.25 x .75-1 | boots .25-.5 x .75-1
"""
import base64, json, re, struct, sys
import numpy as np
from PIL import Image, ImageFilter
from mhpack import Human

DATA, CLIPS, OUT = sys.argv[1:4]
A, M = 'averagemuscle-averageweight', 'maxmuscle-averageweight'
SHAPE = {'macrodetails/caucasian-male-young': .62, 'macrodetails/african-male-young': .2, 'macrodetails/asian-male-young': .18,
         f'macrodetails/universal-male-young-{A}': .5, f'macrodetails/universal-male-young-{M}': .5,
         f'macrodetails/proportions/male-young-{A}-idealproportions': .8}
H = Human(DATA, SHAPE)
CAT = json.load(open(f'{DATA}/catalog.json'))
item = lambda kind, id: next(x for x in CAT[kind] if x['id'] == id)
J = lambda n: H.joint(n)

# ---------------------------------------------------------------- skeleton: joints of the source rig folded into a game rig
BONES = [  # name, parent, joint at the head, source bones it carries
    ('Hips', None, 'root____head', 'root pelvis.L pelvis.R'),
    ('Spine', 'Hips', 'spine05____head', 'spine05 spine04'),
    ('Spine1', 'Spine', 'spine03____head', 'spine03 spine02'),
    ('Spine2', 'Spine1', 'spine01____head', 'spine01 breast.L breast.R'),
    ('Neck', 'Spine2', 'neck01____head', 'neck01 neck02 neck03'),
    ('Head', 'Neck', 'head____head', 'head'),
    ('Jaw', 'Head', 'jaw____head', 'jaw'),
]
for s, S in (('L', 'Left'), ('R', 'Right')):
    BONES += [(f'{S}Eye', 'Head', f'eye.{s}____head', f'eye.{s}'), (f'{S}Lid', 'Head', f'eye.{s}____head', f'orbicularis03.{s}'),
              (f'{S}Shoulder', 'Spine2', f'clavicle.{s}____head', f'clavicle.{s} shoulder01.{s}'),
              (f'{S}Arm', f'{S}Shoulder', f'upperarm01.{s}____head', f'upperarm01.{s} upperarm02.{s}'),
              (f'{S}ForeArm', f'{S}Arm', f'lowerarm01.{s}____head', f'lowerarm01.{s} lowerarm02.{s}'),
              (f'{S}Hand', f'{S}ForeArm', f'wrist.{s}____head', f'wrist.{s}'),
              (f'{S}Fingers', f'{S}Hand', f'finger3-1.{s}____head', ' '.join(f'finger{f}-{k}.{s}' for f in (2, 3, 4, 5) for k in (1, 2, 3))),
              (f'{S}UpLeg', 'Hips', f'upperleg01.{s}____head', f'upperleg01.{s} upperleg02.{s}'),
              (f'{S}Leg', f'{S}UpLeg', f'lowerleg01.{s}____head', f'lowerleg01.{s} lowerleg02.{s}'),
              (f'{S}Foot', f'{S}Leg', f'foot.{s}____head', f'foot.{s}'),
              (f'{S}Toe', f'{S}Foot', f'toe1-1.{s}____head', ' '.join(f'toe{f}-{k}.{s}' for f in range(1, 6) for k in (1, 2, 3)))]
names = [b[0] for b in BONES]
src = {b['name']: b['parent'] for b in H.meta['bones']}
own = {s: i for i, b in enumerate(BONES) for s in b[3].split()}
def owner(n):
    while n not in own: n = src[n]
    return own[n]
remap = np.array([owner(b['name']) for b in H.meta['bones']])
NV = H.meta['vertexCount']; W0 = np.zeros((NV, len(BONES)))
off = H.raw['wOff']; vi = np.repeat(np.arange(NV), np.diff(off).astype(int))
np.add.at(W0, (vi, remap[H.raw['wBone']]), H.raw['wVal'])
W0 /= np.maximum(W0.sum(1, keepdims=True), 1e-9)
head = np.array([J(b[2]) for b in BONES])
KNEE, HIP, ANK = (J(f'{n}.L____head') for n in ('lowerleg01', 'upperleg01', 'foot'))
ELB, SHO, WRI = (J(f'{n}.L____head') for n in ('lowerarm01', 'upperarm01', 'wrist'))

# ---------------------------------------------------------------- mesh helpers (quads, positions in decimetres)
class Part:
    def __init__(s, V, F, W, U=None, uv=None): s.V, s.F, s.W = V.astype('f8').copy(), F.copy(), W; s.U = F.copy() if U is None else U.copy(); s.uv = np.zeros((int(s.U.max()) + 1, 2)) if uv is None else uv.astype('f8')
    def keep(s, m): s.F, s.U = s.F[m], s.U[m]; return s
    def comps(s):
        p = np.arange(len(s.V))
        def f(a):
            while p[a] != a: p[a] = p[p[a]]; a = p[a]
            return a
        for q in s.F:
            r = f(q[0])
            for k in q[1:]: p[f(k)] = r
        return np.array([f(q[0]) for q in s.F])
    def normals(s):
        N = np.zeros_like(s.V); a, b, c, d = (s.V[s.F[:, k]] for k in range(4)); n = np.cross(c - a, d - b)
        for k in range(4): np.add.at(N, s.F[:, k], n)
        return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    def smooth(s, n, pin=None):
        E = np.concatenate([s.F[:, [k, (k + 1) % 4]] for k in range(4)]); E = np.concatenate([E, E[:, ::-1]])
        for _ in range(n):
            S = np.zeros_like(s.V); C = np.zeros(len(s.V)); np.add.at(S, E[:, 0], s.V[E[:, 1]]); np.add.at(C, E[:, 0], 1)
            m = C > 0
            if pin is not None: m &= ~pin
            s.V[m] = .5 * s.V[m] + .5 * S[m] / C[m, None]
        return s
    def rim(s):
        """boundary edges, oriented"""
        c = {}
        for i, q in enumerate(s.F):
            for k in range(4):
                a, b = q[k], q[(k + 1) % 4]
                if a != b: c.setdefault((min(a, b), max(a, b)), []).append((a, b, s.U[i][k], s.U[i][(k + 1) % 4]))
        return [e[0] for e in c.values() if len(e) == 1]
    def hem(s, sel, inward):
        """folds an open edge inside so cloth has thickness; inward(positions) -> moved positions"""
        R = [e for e in s.rim() if sel(s.V[e[0]]) and sel(s.V[e[1]])]
        if not R: return s
        ids = sorted({x for e in R for x in e[:2]}); n0 = len(s.V); mp = {v: n0 + k for k, v in enumerate(ids)}
        s.V = np.concatenate([s.V, inward(s.V[ids])]); s.W = np.concatenate([s.W, s.W[ids]])
        s.F = np.concatenate([s.F, np.array([[b, a, mp[a], mp[b]] for a, b, _, _ in R])]); s.U = np.concatenate([s.U, np.array([[ub, ua, ua, ub] for _, _, ua, ub in R])])
        return s

def cloth(kind, id):
    x = item(kind, id); f = H.fit(x['file']); W = (W0[f['ref']] * f['w'][..., None]).sum(1); W = np.maximum(W, 0); W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    return Part(f['V'], f['F'], W, f['U'], f['uv']), x
mirror = lambda x: np.abs(x)

# ---------------------------------------------------------------- jersey and shorts from a shirt and trousers
suit, suitItem = cloth('outfits', 'male_casualsuit06')
c = suit.comps(); top = {k: suit.V[suit.F[c == k]].reshape(-1, 3)[:, 1].max() for k in np.unique(c)}; cnt = {k: (c == k).sum() for k in top}
upper = np.array([top[k] > SHO[1] - .3 for k in c])
import copy
jersey = copy.deepcopy(suit).keep(upper); trousers = copy.deepcopy(suit).keep(~upper)
N = jersey.normals(); jersey.V += N * .07
CUT = KNEE[1] + .72; crotch = HIP[1] - 1.0; waist = HIP[1] + .9
fy = trousers.V[trousers.F][:, :, 1].mean(1); trousers.keep(fy > CUT)
trousers.smooth(6)
V = trousers.V; side = np.sign(V[:, 0]); side[side == 0] = 1
t = np.clip((HIP[1] + .3 - V[:, 1]) / (HIP[1] + .3 - CUT), 0, 1)
ax = np.stack([side * (HIP[0] + (KNEE[0] - HIP[0]) * np.clip((HIP[1] - V[:, 1]) / (HIP[1] - KNEE[1]), 0, 1)), V[:, 1], HIP[2] + (KNEE[2] - HIP[2]) * np.clip((HIP[1] - V[:, 1]) / (HIP[1] - KNEE[1]), 0, 1)], 1)
d = V - ax; ang = np.arctan2(d[:, 2], d[:, 0] * side); r = np.hypot(d[:, 0], d[:, 2]); inner = np.clip(-np.cos(ang), 0, 1)
low = np.clip((crotch + .35 - V[:, 1]) / .8, 0, 1)
grow = 1 + t * (.30 - .16 * inner) + t * .05 * np.sin(ang * 7 + side) + .02
nr = r * grow
trousers.V[:, 0] = np.where(low > 0, ax[:, 0] + d[:, 0] * (1 + (grow - 1) * low), V[:, 0] * (1.05)); trousers.V[:, 2] = np.where(low > 0, ax[:, 2] + d[:, 2] * grow, HIP[2] + (V[:, 2] - HIP[2]) * 1.07)
trousers.V[:, 0] = np.where((low > 0) & (trousers.V[:, 0] * side < .04), side * .04, trousers.V[:, 0])
rimv = {v for e in trousers.rim() for v in e[:2] if trousers.V[v][1] < crotch}
for v in rimv: trousers.V[v][1] = CUT + .04
trousers.smooth(1, pin=np.isin(np.arange(len(V)), list(rimv)))
def inleg(P):
    s = np.sign(P[:, 0]); c = np.stack([s * KNEE[0] * 1.02, P[:, 1], np.full(len(P), KNEE[2])], 1); return P + (c - P) * [[.12, 0, .12]] + [[0, .25, 0]]
trousers.hem(lambda p: p[1] < crotch, inleg)
ARM = (ELB - SHO) / np.linalg.norm(ELB - SHO)
def insleeve(P):
    s = np.sign(P[:, 0])[:, None]; m = P * [[1, 1, 1]]; Q = np.abs(P) * [[1, 0, 0]] + P * [[0, 1, 1]]; k = ((Q - SHO) @ ARM)[:, None]; C = SHO + ARM * k; R = Q + (C - Q) * .1 - ARM * .2; R[:, 0] *= s[:, 0]; return R
hemY = min(jersey.V[e[0]][1] for e in jersey.rim())
jersey.hem(lambda p: abs(p[0]) > SHO[0] + .5, insleeve)
jersey.hem(lambda p: p[1] < hemY + 1.0 and abs(p[0]) < 2.4, lambda P: P * [[.95, 1, .95]] + [[0, .25, 0]])

# ---------------------------------------------------------------- body: only what the kit leaves visible
reg = H.regions[H.faces[:, 0]]; B = Part(H.P, H.faces, W0, H.fuv, H.uv); fc = H.P[H.faces].mean(1); ax_ = np.abs(fc) * [1, 0, 0] + fc * [0, 1, 1]
arm = (ax_ - SHO) @ ARM; jv = np.abs(jersey.V) * [1, 0, 0] + jersey.V * [0, 1, 1]; jv = jv[np.isin(np.arange(len(jv)), np.unique(jersey.F)) & (jv[:, 0] > SHO[0] + .45)]; sleeve = ((jv - SHO) @ ARM).max()
SOCK = KNEE[1] - .62
vis = (reg <= 1) | ((reg == 2) & (fc[:, 1] > SHO[1] + .28)) | ((reg == 4) & (arm > .62)) | (reg == 5) | (reg == 6) | (((reg == 7) | (reg == 8)) & (fc[:, 1] < CUT + 1.1) & (fc[:, 1] > SOCK - .4))
skin = copy.deepcopy(B).keep(vis)
# what lies under cloth shrinks a little, so that it never pokes through when a limb bends
va = np.abs(B.V) * [1, 0, 0] + B.V * [0, 1, 1]; under = np.where(np.isin(H.regions, [7, 8]) & (B.V[:, 1] > CUT - .1), np.clip((B.V[:, 1] - CUT + .1) / .5, 0, 1), np.where(H.regions == 4, np.clip((1.45 - (va - SHO) @ ARM) / .4, 0, 1), 0))
skin.V -= B.normals() * under[:, None] * .16
sock = copy.deepcopy(B).keep(((reg == 8) | (reg == 7) | (reg == 9)) & (fc[:, 1] < SOCK) & (fc[:, 1] > ANK[1] - .35)); sock.smooth(3); sock.V += sock.normals() * .09
# the cut follows polygons; level the open edge so that the sock ends in a clean ring
rs = {v for e in sock.rim() for v in e[:2] if sock.V[v][1] > SOCK - .7}
for v in rs: sock.V[v][1] = SOCK - .12
sock.hem(lambda p: p[1] > SOCK - .7, lambda P: P + (np.stack([np.sign(P[:, 0]) * KNEE[0], P[:, 1], np.full(len(P), KNEE[2] - .1)], 1) - P) * [[.12, 0, .12]] - [[0, .1, 0]])
boot, _ = cloth('shoes', 'shoes05'); c = boot.comps(); tb = {k: boot.V[boot.F[c == k]].reshape(-1, 3)[:, 1].max() for k in np.unique(c)}
print('boot parts', {int(k): (round(v, 2), int((c == k).sum())) for k, v in tb.items()}, 'ankle', ANK[1])
boot.keep(boot.V[boot.F][:, :, 1].mean(1) < ANK[1] + .35)

# ---------------------------------------------------------------- triangulate, split by uv, assign zones
FLOOR = boot.V[boot.F].reshape(-1, 3)[:, 1].min(); TOP = H.P[H.regions == 0][:, 1].max(); SCALE = 1.82 / (TOP - FLOOR)
P2 = lambda V: (V - [0, FLOOR, 0]) * SCALE

def flat(part, uv1=None, zone=0.):
    """-> arrays of unique (position, uv, uv1) corners and triangles"""
    N = part.normals(); F = part.F; T = np.concatenate([np.stack([F[:, a], F[:, b], F[:, c]], 1) for a, b, c in ((0, 1, 2), (0, 2, 3))])
    K = np.concatenate([np.stack([part.U[:, a], part.U[:, b], part.U[:, c]], 1) for a, b, c in ((0, 1, 2), (0, 2, 3))])
    ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, K = T[ok], K[ok]
    fid = np.concatenate([np.arange(len(F))] * 2)[ok]
    v, u = T.reshape(-1), K.reshape(-1); uv = part.uv[u]
    u1 = uv1(part.V[v], N[v], np.repeat(part.V[F].mean(1)[fid], 3, 0), np.repeat(np.cross(part.V[F[:, 2]] - part.V[F[:, 0]], part.V[F[:, 3]] - part.V[F[:, 1]])[fid], 3, 0)) if uv1 else np.zeros((len(v), 2))
    z = np.full(len(v), zone) if np.isscalar(zone) else zone[v]
    key = np.round(np.concatenate([v[:, None], uv * 8192, u1 * 8192], 1)).astype('i8'); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    vv = v[first]; W = part.W[vv]; o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True)
    return dict(p=P2(part.V[vv]), n=N[vv], uv=uv[first], uv1=u1[first], z=z[first], j=o, w=w, i=inv.reshape(-1).astype('u4'))

XS = np.abs(trousers.V[:, 0]).max() * 1.02
X = np.abs(jersey.V[:, 0])[np.abs(jersey.V[:, 0]) < 2.6].max(); y1 = jersey.V[:, 1].max(); y0 = hemY - .05; HALF = 2.35
TZ = np.median(jersey.V[np.abs(jersey.V[:, 0]) < 1.5][:, 2])
def uvJersey(p, n, c, fn):
    a = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; ca = np.abs(c) * [1, 0, 0] + c * [0, 1, 1]; k = (a - SHO) @ ARM; isS = ((ca - SHO) @ ARM > .25) & (ca[:, 0] > SHO[0] - .1); back = c[:, 2] < TZ
    # wrap the panels around the trunk so that stripes keep their width at the sides
    th = np.arctan2(p[:, 0] / 1.75, (p[:, 2] - TZ) * np.where(back, -1, 1) / 1.2); u = np.clip(th / (np.pi / 2), -1.03, 1.03) * .238 * np.where(back, -1, 1) + np.where(back, .75, .25); v = np.clip((y1 - p[:, 1]) / (y1 - y0), 0, 1) * .49 + .005
    up = np.array([-ARM[1], ARM[0], 0]); r = a - SHO - ARM * k[:, None]; an = np.arctan2(r @ np.array([0, 0, 1]), r @ up) / np.pi
    can = np.sign(ca[:, 2] - SHO[2]); an = np.where((np.abs(an) > .8) & (np.sign(an) != can), -an, an)
    su = np.where(p[:, 0] > 0, .125, .375) + an * .12; sv = .505 + np.clip(k / sleeve, 0, 1) * .24
    return np.stack([np.where(isS, su, u), np.where(isS, sv, v)], 1)
def uvShorts(p, n, c, fn):
    back = fn[:, 2] < 0; u = np.clip(p[:, 0] / XS, -1, 1) * .12 * np.where(back, -1, 1) + np.where(back, .875, .625); return np.stack([u, .505 + np.clip((waist + .4 - p[:, 1]) / (waist + .4 - CUT), 0, 1) * .24], 1)
def uvSock(p, n, c, fn): return np.stack([.125 + np.clip((p[:, 0] * np.sign(p[:, 0]) - KNEE[0]) / 1.0, -1, 1) * .12, .755 + np.clip((SOCK - p[:, 1]) / (SOCK - ANK[1] + .4), 0, 1) * .24], 1)
zb = boot.V[boot.F].reshape(-1, 3); bz0, bz1 = zb[:, 2].min(), zb[:, 2].max(); by1 = ANK[1] + .4
def uvBoot(p, n, c, fn): return np.stack([.255 + (p[:, 2] - bz0) / (bz1 - bz0) * .24, .755 + np.clip((by1 - p[:, 1]) / (by1 - FLOOR), 0, 1) * .24], 1)

def join(L):
    o, r = 0, {k: [] for k in L[0]}
    for q in L:
        for k in q: r[k].append(q[k] + o if k == 'i' else q[k])
        o += len(q['p'])
    return {k: np.concatenate(v) for k, v in r.items()}
flatuv = lambda q: (q.__setitem__('uv', np.full_like(q['uv'], .002)), q)[1]
kit = join([flat(jersey, uvJersey), flatuv(flat(trousers, uvShorts, 1.)), flatuv(flat(sock, uvSock, 2.)), flatuv(flat(boot, uvBoot, 3.))])
zs = np.zeros(NV); zs[(H.regions == 4) | (H.regions == 5)] = 1; zs[H.regions == 6] = 2
body = flat(skin, None, zs)
q = kit['uv1'][kit['i'].reshape(-1, 3)]; ext = (q.max(1) - q.min(1)).max(1); bad = np.where(ext > .16)[0]; print('wide faces', len(bad), 'sleeve length', sleeve, 'TZ', TZ, [(np.round(kit['p'][kit['i'].reshape(-1, 3)[b]].mean(0), 2).tolist(), np.round(q[b], 2).tolist()) for b in bad[:6]])

# ---------------------------------------------------------------- hair, brows, lashes and eyes: one mesh and one 1024x512 atlas per hairstyle
tex = lambda f: Image.open(f'{DATA}/textures/{f}').convert('RGBA')
fit = lambda f: (lambda q: Part(q['V'], q['F'], (W0[q['ref']] * q['w'][..., None]).sum(1).clip(0), q['U'], q['uv']))(H.fit(f))
def place(q, box): q = dict(q); u = q['uv'].copy(); q['uv'] = np.stack([box[0] + np.clip(u[:, 0], 0, 1) * box[2], box[1] + (1 - np.clip(u[:, 1], 0, 1)) * box[3]], 1); return q
eyes = fit('proxies/eyes_low-poly.pack'); brow = fit(item('eyebrows', 'eyebrow006')['file']); lash = fit(item('eyelashes', 'eyelashes01')['file'])
eyeI, browI, lashI = item('eyes', 'brown'), item('eyebrows', 'eyebrow006'), item('eyelashes', 'eyelashes01')
HAIRS = ['short02', 'short03', 'short04', 'afro01', None]
heads = {}
for hid in HAIRS:
    at = Image.new('RGBA', (1024, 512), (0, 0, 0, 0)); L = []
    if hid:
        x = item('hair', hid); im = tex(x['material'].get('dye') or x['material']['diffuse']).resize((508, 508), Image.LANCZOS); at.paste(im, (2, 2)); h = fit(x['file']); L.append(place(flat(h, None, 1.), (2 / 1024, 2 / 512, 508 / 1024, 508 / 512)))
    at.paste(tex(eyeI['material']['diffuse']).resize((252, 252), Image.LANCZOS), (514, 2)); at.paste(tex(browI['material']['diffuse']).resize((252, 126), Image.LANCZOS), (770, 2)); at.paste(tex(lashI['material']['diffuse']).resize((252, 126), Image.LANCZOS), (770, 130))
    L += [place(flat(eyes), (514 / 1024, 2 / 512, 252 / 1024, 252 / 512)), place(flat(brow, None, 1.), (770 / 1024, 2 / 512, 252 / 1024, 126 / 512)), place(flat(lash, None, 2.), (770 / 1024, 130 / 512, 252 / 1024, 126 / 512))]
    heads[hid or 'bald'] = (join(L), at)
body['uv'][:, 1] = 1 - body['uv'][:, 1]; kit['uv'][:, 1] = 1 - kit['uv'][:, 1]
print('triangles', 'kit', len(kit['i']) // 3, 'body', len(body['i']) // 3, {k: len(v[0]['i']) // 3 for k, v in heads.items()})

# ---------------------------------------------------------------- glb
class GLB:
    def __init__(s): s.b = b''; s.j = dict(asset=dict(version='2.0', generator='frikik build_athlete'), accessors=[], bufferViews=[], meshes=[], nodes=[], materials=[], skins=[], scenes=[dict(nodes=[])], scene=0)
    def acc(s, a, comp, typ, target=None, mm=False):
        d = a.tobytes(); s.b += b'\0' * (-len(s.b) % 4); v = dict(buffer=0, byteOffset=len(s.b), byteLength=len(d));
        if target: v['target'] = target
        s.b += d; s.j['bufferViews'].append(v); q = dict(bufferView=len(s.j['bufferViews']) - 1, componentType=comp, count=len(a) if typ != 'SCALAR' or a.ndim == 1 else a.size, type=typ)
        if mm: q.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        s.j['accessors'].append(q); return len(s.j['accessors']) - 1
    def prim(s, name, q, uv1=False):
        at = dict(POSITION=s.acc(q['p'].astype('<f4'), 5126, 'VEC3', 34962, True), NORMAL=s.acc(q['n'].astype('<f4'), 5126, 'VEC3', 34962), TEXCOORD_0=s.acc(q['uv'].astype('<f4'), 5126, 'VEC2', 34962), JOINTS_0=s.acc(q['j'].astype('u1'), 5121, 'VEC4', 34962), WEIGHTS_0=s.acc(q['w'].astype('<f4'), 5126, 'VEC4', 34962))
        at['TEXCOORD_1'] = s.acc((q['uv1'] if uv1 else np.stack([q['z'], q['z'] * 0], 1)).astype('<f4'), 5126, 'VEC2', 34962)
        s.j['materials'].append(dict(name=name, doubleSided=name != 'skin')); s.j['meshes'].append(dict(name=name, primitives=[dict(attributes=at, indices=s.acc(q['i'].astype('<u4'), 5125, 'SCALAR', 34963), material=len(s.j['materials']) - 1)])); return len(s.j['meshes']) - 1
    def save(s, f):
        s.j['buffers'] = [dict(byteLength=len(s.b))]; j = json.dumps(s.j, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); b = s.b + b'\0' * (-len(s.b) % 4)
        open(f, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(b), 0x004E4942) + b)
g = GLB(); hp = P2(head)
for i, b in enumerate(BONES):
    pa = names.index(b[1]) if b[1] else None; g.j['nodes'].append(dict(name=b[0], translation=(hp[i] - (hp[pa] if pa is not None else 0)).tolist()))
    if pa is not None: g.j['nodes'][pa].setdefault('children', []).append(i)
ib = np.tile(np.eye(4, dtype='<f4'), (len(BONES), 1, 1)); ib[:, 3, :3] = -hp
g.j['skins'].append(dict(joints=list(range(len(BONES))), inverseBindMatrices=g.acc(ib.reshape(-1, 16), 5126, 'MAT4'), skeleton=0))
kids = [0]
for n, q, k in [('skin', body, 0), ('kit', kit, 1)] + [(f'head_{k}', v[0], 0) for k, v in heads.items()]:
    m = g.prim(n, q, bool(k)); g.j['nodes'].append(dict(name=n, mesh=m, skin=0)); kids.append(len(g.j['nodes']) - 1)
g.j['nodes'].append(dict(name='athlete', children=kids)); g.j['scenes'][0]['nodes'] = [len(g.j['nodes']) - 1]
g.save(f'{OUT}/athlete.raw.glb')
for k, v in heads.items(): v[1].save(f'{OUT}/head_{k}.png')
for k, f in dict(light='skin_young_caucasian_male.jpg', olive='skin_middleage_caucasian_male.jpg', brown='skin_young_asian_male.jpg', dark='skin_young_african_male.jpg').items(): Image.open(f'{DATA}/textures/{f}').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/skin_{k}.png')
cn = Image.open(f"{DATA}/textures/{suitItem['material']['normal']}").convert('RGB').filter(ImageFilter.GaussianBlur(9)).resize((512, 512), Image.LANCZOS); cn.paste((128, 128, 255), (400, 470, 512, 512)); cn.save(f'{OUT}/cloth_normal.png')

# ---------------------------------------------------------------- movement clips -> local rotations of this rig
s = open(CLIPS, encoding='utf8').read()
q_mul = lambda a, b: np.stack([a[..., 3] * b[..., 0] + a[..., 0] * b[..., 3] + a[..., 1] * b[..., 2] - a[..., 2] * b[..., 1], a[..., 3] * b[..., 1] - a[..., 0] * b[..., 2] + a[..., 1] * b[..., 3] + a[..., 2] * b[..., 0], a[..., 3] * b[..., 2] + a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0] + a[..., 2] * b[..., 3], a[..., 3] * b[..., 3] - a[..., 0] * b[..., 0] - a[..., 1] * b[..., 1] - a[..., 2] * b[..., 2]], -1)
conj = lambda q: q * [-1, -1, -1, 1]
def arc(a, b): a, b = (np.array(v, 'f8') / np.linalg.norm(v) for v in (a, b)); q = np.append(np.cross(a, b), 1 + a @ b); return q / np.linalg.norm(q)
nxt = {f'{S}{a}': f'{S}{b}' for S in ('Left', 'Right') for a, b in (('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('Hand', 'Fingers'), ('UpLeg', 'Leg'), ('Leg', 'Foot'))}
restdir = {a: hp[names.index(b)] - hp[names.index(a)] for a, b in nxt.items()}
CL = {'walk': 'walk', 'run': 'run', 'strafeR': 'strafe_right', 'strafeL': 'strafe_left', 'jump': 'jump', 'cry': 'cry', 'laugh': 'laugh_hard'}
used = [n for n in names if not n.endswith(('Eye', 'Lid', 'Fingers', 'Toe')) and n != 'Jaw']; blob, metaC = b'', {}
for out, key in CL.items():
    m = next(m for m in re.finditer(r'[{,]' + key + r':\{duration:([\d.]+),loop:(\S\S)(?:,travel:\[([^\]]*)\])?,frames:(\d+),bones:\[([^\]]*)\],rot:`([^`]*)`,hips:`([^`]*)`,dir:(\{.*?\})(?:,bias:(\{.*?\}))?[,}]', s))
    dur, loop, trav, fr, bn, rot, hips, dr, bi = m.groups(); fr = int(fr); bn = bn.replace('`', '').split(',')
    js = lambda t: json.loads(re.sub(r'(?<![\d.])(-?)\.(\d)', r'\g<1>0.\2', re.sub(r'(\w+):', r'"\1":', t))) if t else {}
    R = np.frombuffer(base64.b64decode(rot + '=' * (-len(rot) % 4)), '<i2').reshape(fr, len(bn), 4).astype('f8'); R /= np.linalg.norm(R, axis=2, keepdims=True); hi = np.frombuffer(base64.b64decode(hips + '=' * (-len(hips) % 4)), '<i2').reshape(fr, 3) / 1e4
    dr, bi = js(dr), js(bi); Wq = {}
    for k, b in enumerate(bn): Wq[b] = q_mul(R[:, k], np.broadcast_to(q_mul(np.array(bi.get(b, [0, 0, 0, 1.])), arc(restdir[b], dr[b]) if b in dr else np.array([0, 0, 0, 1.])), (fr, 4)))
    L = []
    for n in used:
        p = BONES[names.index(n)][1]; q = Wq[n] if p is None else q_mul(conj(Wq[p]), Wq[n]); q = q / np.linalg.norm(q, axis=1, keepdims=True)
        for f in range(1, fr):
            if q[f] @ q[f - 1] < 0: q[f] *= -1
        L.append(q)
    metaC[out] = dict(dur=float(dur), loop=loop == '!0', travel=[float(x) for x in trav.split(',')] if trav else [0, 0, 0], frames=fr, at=len(blob) // 2)
    blob += np.round(np.stack(L, 1) * 32767).astype('<i2').tobytes() + np.round(hi * 1e4).astype('<i2').tobytes(); print(out, dur, fr, 'hips y', hi[:, 1].min(), hi[:, 1].max())
open(f'{OUT}/moves.bin', 'wb').write(blob); json.dump(dict(bones=used, clips=metaC), open(f'{OUT}/moves.json', 'w'))
print('scale', SCALE, 'hip', hp[0], 'knee', P2(KNEE), 'ankle', P2(ANK), 'shoulder', P2(SHO), 'elbow', P2(ELB), 'wrist', P2(WRI))
