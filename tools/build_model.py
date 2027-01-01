"""Строит 3D-модель тренера (SDF -> marching cubes -> веса костей) и пишет web/model.js.
Запуск: python3 tools/build_model.py   (нужны numpy и scikit-image)"""
import numpy as np, base64, json, sys, os
from skimage.measure import marching_cubes

V = lambda *a: np.array(a, float)
# ---------- SDF-примитивы (P: [...,3]) ----------
def length(a): return np.sqrt((a*a).sum(-1))
def sphere(P, c, r): return length(P-V(*c))-r
def ell(P, c, r, R=None):
    q = P-V(*c)
    if R is not None: q = q@R
    r = V(*r); k0 = length(q/r); k1 = length(q/(r*r))
    return k0*(k0-1)/np.maximum(k1, 1e-9)
def cone(P, a, b, r1, r2):
    """Сужающаяся капсула"""
    a, b = V(*a), V(*b); ba = b-a; l2 = ba@ba
    h = np.clip(((P-a)@ba)/l2, 0, 1)
    return length(P-a-h[..., None]*ba)-(r1+(r2-r1)*h)
def smin(a, b, k):
    h = np.maximum(k-np.abs(a-b), 0)/k
    return np.minimum(a, b)-h*h*k*.25
def smax(a, b, k): return -smin(-a, -b, k)
def U(k, *d):
    r = d[0]
    for x in d[1:]: r = smin(r, x, k)
    return r
def sstep(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)

# ---------- Скелет в исходной позе (x+ = левая сторона, z+ = вперёд) ----------
ad = V(.60, -.80, 0); ad /= np.linalg.norm(ad)      # направление руки
au = V(.80, .60, 0);  au /= np.linalg.norm(au)      # наружу (тыл ладони)
SH = V(.172, 1.432, -.015); EL = SH+ad*.285; WR = EL+ad*.255
HIP = V(.092, .935, 0); KN = V(.118, .505, .008); AN = V(.140, .088, -.012)
PIV = dict(pelvis=V(0, .96, 0), spine=V(0, 1.05, 0), chest=V(0, 1.20, 0), neck=V(0, 1.495, -.018),
           head=V(0, 1.575, -.002), clav=V(.035, 1.44, 0), sh=SH, el=EL, wr=WR, hip=HIP, kn=KN, an=AN)
EY = 1.682   # уровень глаз
def arm(s, u=0, v=0): return tuple(SH+ad*s+au*u+V(0, 0, v))
RA = np.stack([ad, au, V(0, 0, 1)], 1)   # столбцы: вдоль, наружу, вперёд

# ---------- Части тела ----------
def sx(P): Q = P.copy(); Q[..., 0] = np.abs(Q[..., 0]); return Q
def torso(P):
    Q = sx(P)
    d = U(.07, ell(Q, (0, 1.30, -.005), (.142, .19, .100)), ell(Q, (0, 1.10, .002), (.118, .17, .082)),
          ell(Q, (0, .965, -.004), (.150, .115, .100)))
    d = smin(d, ell(Q, (.072, 1.355, .058), (.082, .060, .036)), .04)        # грудь
    d = smin(d, ell(Q, (.10, 1.30, -.062), (.075, .12, .040)), .04)          # спина
    d = smin(d, ell(Q, (.070, .905, -.058), (.080, .082, .066)), .03)        # ягодицы
    d = smin(d, cone(Q, (.02, 1.485, -.030), (.140, 1.432, -.020), .044, .046), .05)
    return d
def armskin(P):
    d = cone(P, SH, EL, .046, .034)
    d = smin(d, ell(P, arm(.050, .004, 0), (.080, .049, .053), RA), .03)
    d = smin(d, ell(P, arm(.155, -.006, .016), (.080, .034, .034), RA), .025)
    d = smin(d, ell(P, arm(.130, .006, -.018), (.090, .034, .032), RA), .025)
    d2 = cone(P, EL, WR, .0330, .0220)
    d2 = smin(d2, ell(P, arm(.355, .002, .006), (.090, .0355, .0350), RA), .03)
    d2 = smin(d2, ell(P, arm(.285, .008, -.018), (.028, .026, .024), RA), .02)
    d2 = smin(d2, ell(P, arm(.535, 0, 0), (.035, .0185, .029), RA), .02)
    return smin(d, d2, .02)
FING = [(.030, .070, .0088, 5), (.0100, .079, .0092, 1), (-.0105, .073, .0088, -3.5), (-.0295, .057, .0078, -9)]
def hand(P):
    q = (P-WR)@RA; s, u, v = q[..., 0], q[..., 1], q[..., 2]
    w = .027+.0135*sstep(.0, .07, s)
    bx = np.stack([np.abs(s-.046)-.040, np.abs(u)-.0045, np.abs(v)-(w-.011)], -1)
    palm = length(np.maximum(bx, 0))+np.minimum(bx.max(-1), 0)-.0105
    palm = smin(palm, ell(q, (.036, -.007, .022), (.032, .012, .016)), .012)
    palm = smin(palm, ell(q, (.040, -.007, -.022), (.034, .010, .013)), .012)
    d = smin(palm, ell(q, (.0, 0, 0), (.030, .0180, .0275)), .02)
    for v0, L, r, an in FING:
        a = np.radians(an); dr = V(np.cos(a), 0, np.sin(a))
        b = V(.084, 0, v0); m = b+dr*(L*.52); e = b+dr*L
        f = np.minimum(cone(q, b, m, r*1.06, r), cone(q, m, e, r, r*.84))
        d = smin(d, f, .007)
    t = smin(cone(q, (.020, -.004, .024), (.053, -.008, .050), .0135, .0108),
             cone(q, (.053, -.008, .050), (.083, -.009, .062), .0108, .0086), .006)
    return smin(d, t, .012)
def legskin(P):
    d = cone(P, HIP, KN, .080, .050)
    d = smin(d, ell(P, (.108, .72, .028), (.058, .16, .050)), .04)
    d = smin(d, ell(P, (.100, .73, -.030), (.056, .16, .046)), .04)
    d = smin(d, ell(P, (.118, .508, .030), (.032, .036, .030)), .03)
    s = cone(P, KN, AN, .046, .031)
    s = smin(s, ell(P, (.112, .375, -.028), (.032, .105, .040)), .03)
    s = smin(s, ell(P, (.140, .365, -.024), (.030, .100, .038)), .03)
    s = smin(s, ell(P, (.126, .32, .018), (.022, .15, .022)), .03)
    d = smin(d, s, .03)
    sock = P[..., 1]
    return d-.0045*(1-sstep(.196, .202, sock))
def head(P):
    Q = sx(P); q = Q-V(0, EY, 0)
    d = ell(q, (0, .034, -.014), (.0745, .088, .097))
    d = smin(d, ell(q, (0, -.022, .022), (.0610, .086, .0665)), .035)
    d = smin(d, ell(q, (0, -.070, .030), (.0455, .036, .050)), .025)
    d = smin(d, cone(q, (.0505, -.050, -.002), (.019, -.095, .060), .0140, .0150), .028)
    d = smin(d, ell(q, (0, -.098, .068), (.022, .015, .016)), .016)             # подбородок
    d = smin(d, ell(q, (.041, -.026, .053), (.023, .017, .021)), .030)          # скулы
    d = smin(d, ell(q, (.034, -.055, .044), (.022, .026, .026)), .030)          # щёки
    d = smin(d, cone(q, (.010, .021, .079), (.046, .020, .060), .0115, .0090), .016)  # брови
    d = smax(d, -ell(q, (.0315, -.002, .0985), (.0205, .0120, .0160)), .016)    # глазницы
    d = smin(d, ell(q, (.0315, -.001, .0690), (.0175, .0150, .0150)), .006)     # глазное яблоко под веком
    n = cone(q, (0, .012, .0815), (0, -.034, .0985), .0070, .0092)              # нос
    n = smin(n, sphere(q, (0, -.0360, .1000), .0100), .008)
    n = smin(n, ell(q, (.0112, -.0408, .0890), (.0076, .0066, .0100)), .007)
    d = smin(d, n, .010)
    d = smax(d, -ell(q, (.0056, -.0480, .0940), (.0036, .0030, .0052)), .004)   # ноздри
    d = smin(d, ell(q, (0, -.0690, .0740), (.030, .017, .0160)), .014)          # область рта
    m = smin(cone(q, (.0055, -.0655, .0880), (.0215, -.0695, .0780), .0046, .0026),
             cone(q, (0, -.0665, .0880), (.0055, -.0655, .0880), .0044, .0046), .004)
    l = cone(q, (0, -.0755, .0865), (.0175, -.0725, .0790), .0060, .0030)
    d = smin(d, smin(m, l, .0015), .005)
    d = smax(d, -cone(q, (0, -.0705, .0945), (.0235, -.0705, .0820), .0012, .0010), .003)
    # уши
    th = np.radians(18); Re = np.array([[np.cos(th), 0, np.sin(th)], [0, 1, 0], [-np.sin(th), 0, np.cos(th)]])
    e = ell(q, (.0765, -.013, -.012), (.0070, .0285, .0175), Re)
    e = smax(e, -ell(q, (.0850, -.011, -.007), (.0072, .0180, .0095), Re), .006)
    d = smin(d, e, .008)
    # шея
    nk = cone(Q, (0, 1.450, -.030), (0, 1.610, -.010), .0545, .0500)
    nk = smin(nk, cone(Q, (.020, 1.470, .030), (.050, 1.630, -.020), .0120, .0130), .025)
    nk = smin(nk, ell(Q, (0, 1.545, .033), (.010, .015, .012)), .016)
    nk = smin(nk, cone(Q, (.02, 1.485, -.030), (.140, 1.432, -.020), .044, .046), .05)
    nk = smin(nk, ell(Q, (0, 1.30, -.005), (.142, .19, .100)), .05)
    return smin(d, nk, .020)
def hair(P):
    Q = sx(P); q = Q-V(0, EY, 0); x, y, z = q[..., 0], q[..., 1], q[..., 2]
    px, pz = P[..., 0], P[..., 2]
    top = ell(q, (0, .036, -.016), (.0805, .0935, .1030))
    lock = .0035*np.sin(px*150+np.sin(pz*60)*1.6)*np.sin(pz*70+px*40+1)+.0022*np.sin(px*300+pz*90)
    vol = .014*sstep(.055, .11, y)*sstep(-.09, .06, z)          # объём спереди
    d = top-vol-lock*sstep(.05, .09, y)
    d = smin(d, ell(q, (0, .104, .052), (.052, .022, .034))-lock*.8, .018)
    line = .066-.040*sstep(.02, -.03, z)-.055*sstep(-.035, -.075, z)   # линия роста волос
    line = line+.006*np.cos(px*60)*(z > .03)
    return smax(d, (line-y)*.75, .007)
def shirt(P):
    Q = sx(P); y = P[..., 1]
    b = neckbase(Q, torso(P))-.010
    b = smin(b, ell(Q, (0, 1.05, .004), (.136, .22, .102)), .05)
    b = smin(b, ell(Q, (0, 1.23, .012), (.128, .19, .100)), .05)
    b = smin(b, ell(Q, (0, .955, -.006), (.182, .150, .139)), .05)
    sl = cone(Q, SH, SH+ad*.19, .0560, .0600)
    sl = smin(sl, ell(Q, arm(.050, .004, 0), (.086, .056, .060), RA), .03)
    sl = smax(sl, ((Q-SH)@ad)-.166, .012)
    d = smin(b, sl, .035)
    fold = .0016*np.sin(y*75+Q[..., 0]*30)*sstep(1.28, 1.05, y)
    d = d+fold
    d = smax(d, .912-y, .022)
    return smax(d, -neckcut(Q), .003)
def neckcut(Q):   # наклонный круглый вырез
    h = smin(np.sqrt(Q[..., 0]**2+(Q[..., 2]-.002)**2)-.0745, 1.532-Q[..., 1], .02)
    return np.maximum(h, 1.395-Q[..., 1])
def neckbase(Q, d): return smin(d, cone(Q, (0, 1.450, -.030), (0, 1.610, -.010), .0545, .0500), .05)
def trim(P):
    # кант: трубка вдоль линии выреза и края рукава
    Q = sx(P); b = neckbase(Q, torso(P))-.010
    sl = cone(Q, SH, SH+ad*.19, .0560, .0600)
    sl = smin(sl, ell(Q, arm(.050, .004, 0), (.086, .056, .060), RA), .03); b2 = smin(b, sl, .035)
    a = np.sqrt((b2*1.)**2+neckcut(Q)**2)-.0074
    c = np.sqrt(((Q-SH)@ad-.160)**2*.35+(sl+.001)**2)-.0052
    c = np.where(Q[..., 0] > .16, c, 1.)
    return np.minimum(a, c)
def shorts(P):
    Q = sx(P); y = P[..., 1]
    d = smin(ell(Q, (0, .965, -.002), (.152, .120, .108)), ell(Q, (.072, .905, -.058), (.088, .090, .074)), .04)
    dk = (KN-HIP)/np.linalg.norm(KN-HIP)
    l = cone(Q, HIP, HIP+dk*.36, .091, .090)
    l = smin(l, ell(Q, (.106, .74, .008), (.084, .17, .088)), .03)
    l = smax(l, ((Q-HIP)@dk)-.308, .022)
    d = smin(d, l, .030)
    d = d+.0016*np.sin(Q[..., 0]*110+y*20)*sstep(.86, .70, y)
    return smax(d, y-1.035, .01)
def foot2d(q):
    x, z = q[..., 0], q[..., 2]
    c = lambda cx, cz, r: np.sqrt((x-cx)**2+(z-cz)**2)-r
    return U(.07, c(0, -.032, .036), c(.004, .030, .032), c(.004, .098, .0455), c(-.004, .142, .036))
def shoe(P):
    q = P-V(AN[0], 0, AN[2]); x, y, z = q[..., 0], q[..., 1], q[..., 2]
    f = foot2d(q)
    hs = .030+.006*sstep(.02, -.05, z)+.010*sstep(.13, .19, z)
    sole = smax(f-.006, np.abs(y-.014)-.5*hs, .008)
    sole = smax(sole, -(y-.0), .004)
    up = U(.045, ell(q, (0, .052, -.028), (.0385, .050, .044)), ell(q, (0, .058, .030), (.036, .042, .060)),
           ell(q, (.002, .036, .098), (.046, .032, .062)), ell(q, (-.003, .032, .135), (.037, .028, .045)))
    col = cone(q, (0, .060, -.006), (0, .112, -.008), .046, .044)
    up = smin(up, smax(col, y-.108, .006), .03)
    up = smax(up, f-.001, .012)
    return smin(sole, smax(up, -(y-.01), .004), .004)

# ---------- Веса костей ----------
B = {n: i for i, n in enumerate(['pelvis', 'spine', 'chest', 'neck', 'head', 'clav', 'shH', 'ua', 'uaT', 'elH', 'fa', 'faT',
     'hand', 'f1', 'f2', 'th', 'hipH', 'thigh', 'knH', 'shin', 'foot', 'toe'])}
NL = 17            # сдвиг индекса для правой стороны
NB = 5+2*NL
def half(W, tot, u, a, h, b, off):
    """родитель a -> полукость h -> ребёнок b"""
    W[:, a] += tot*np.maximum(0, 1-2*u); W[:, h+off] += tot*(1-np.abs(2*u-1)); return tot*np.maximum(0, 2*u-1)
def arm_chain(W, p, w, off):
    s = (p-SH)@ad; v = p[:, 2]-SH[2]
    L1, L2 = .285, .255
    e = sstep(-.052, .052, s-L1)
    up = w*np.maximum(0, 1-2*e); W[:, B['elH']+off] += w*(1-np.abs(2*e-1)); lo = w*np.maximum(0, 2*e-1)
    t = np.clip((s-.06)/.19, 0, 1); W[:, B['ua']+off] += up*(1-t); W[:, B['uaT']+off] += up*t
    h = sstep(-.022, .018, s-L1-L2)
    f = lo*(1-h); t = np.clip((s-L1-.05)/(L2-.07), 0, 1)
    W[:, B['fa']+off] += f*(1-t); W[:, B['faT']+off] += f*t
    hw = lo*h; s2 = s-L1-L2; u = (p-SH)@au
    q = np.stack([s2, u, v], 1)
    dth = np.minimum(cone(q, (.026, -.004, .030), (.053, -.008, .050), .012, .0108), cone(q, (.053, -.008, .050), (.083, -.009, .062), .0108, .0086))
    dpf = np.minimum(cone(q, (.0, 0, 0), (.07, 0, -.01), .02, .026), cone(q, (.07, 0, .016), (.155, 0, .030), .012, .008))
    tw = sstep(-.006, .008, dpf-dth)*sstep(.018, .036, s2); W[:, B['th']+off] += hw*tw; hw = hw*(1-tw)
    a = sstep(.074, .100, s2); b = sstep(.108, .132, s2)
    W[:, B['hand']+off] += hw*(1-a); W[:, B['f1']+off] += hw*a*(1-b); W[:, B['f2']+off] += hw*a*b
def leg_chain(W, p, w, off):
    y = p[:, 1]
    e = sstep(.060, -.060, y-KN[1])
    W[:, B['thigh']+off] += w*np.maximum(0, 1-2*e); W[:, B['knH']+off] += w*(1-np.abs(2*e-1)); lo = w*np.maximum(0, 2*e-1)
    a = sstep(.135, .082, y); W[:, B['shin']+off] += lo*(1-a); f = lo*a
    t = sstep(.068, .112, p[:, 2]-AN[2]); W[:, B['foot']+off] += f*(1-t); W[:, B['toe']+off] += f*t
def weights(P, kind):
    W = np.zeros((len(P), NB)); y = P[:, 1]
    if kind in ('arm', 'hand'): arm_chain(W, P, np.ones(len(P)), 0); return W
    if kind in ('leg', 'shoe'): leg_chain(W, P, np.ones(len(P)), 0); return W
    if kind in ('head', 'hair'):
        h = sstep(1.535, 1.615, y+.45*(P[:, 2]-.02)*(-1)*(y < 1.62)); n = sstep(1.455, 1.53, y)
        if kind == 'hair': h = np.ones(len(P))
        W[:, 4] = h; W[:, 3] = (1-h)*n; W[:, 2] = (1-h)*(1-n); return W
    rest = np.ones(len(P)); T = np.zeros_like(W)
    for off, sg in ((0, 1), (NL, -1)):
        Q = P*V(sg, 1, 1); right = Q[:, 0] > -.03
        if kind in ('shirt', 'trim'):
            dA = cone(Q, SH+ad*.0, SH+ad*.2, .056, .056)
            Qx = Q
            dT = U(.05, ell(Qx, (0, 1.30, -.005), (.150, .19, .104)), cone(Qx, (.02, 1.49, -.030), (.128, 1.445, -.020), .046, .046))
            s_ = (Q-SH)@ad; un = sstep(.0, .05, -((Q-SH)@au))*(1-sstep(.06, .125, s_))     # подмышка держится за корпус
            u = 1/(1+np.exp(-(dT-dA-.030*un)/.010))*right
            full = np.maximum(0, 2*u-1); hh = (1-np.abs(2*u-1))*(u > 0)
            W[:, B['shH']+off] += hh; arm_chain(W, Q, full, off); rest -= hh+full
            c = sstep(.03, .14, Q[:, 0])*sstep(1.25, 1.41, y); T[:, B['clav']+off] += c
        else:
            dL = cone(Q, HIP+V(0, -.04, 0), KN, .088, .070)
            dP = ell(Q, (0, .985, -.005), (.155, .10, .110))
            u = 1/(1+np.exp(-(dP-dL)/.016))*sstep(-.012, .03, Q[:, 0])
            full = np.maximum(0, 2*u-1); hh = (1-np.abs(2*u-1))*(u > 0)
            W[:, B['hipH']+off] += hh; leg_chain(W, Q, full, off); rest -= hh+full
    rest = np.maximum(rest, 0)
    s1 = sstep(.975, 1.09, y); s2 = sstep(1.11, 1.27, y)
    T2 = T.sum(1); base = np.maximum(0, 1-T2)
    T[:, 0] += base*(1-s1); T[:, 1] += base*s1*(1-s2); T[:, 2] += base*s1*s2
    return W+T*rest[:, None]

# ---------- Сетка ----------
def mesh(f, lo, hi, h):
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi-lo)/h).astype(int)+1
    ax = [lo[i]+np.arange(n[i])*h for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
    d = f(G)
    v, t, _, _ = marching_cubes(d, 0.0)
    v = v*h+lo
    for _ in range(2):        # прижать вершины к поверхности
        g = grad(f, v); v = v-f(v)[:, None]*g*.9
    n = grad(f, v)
    c = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]])
    if (c*n[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    return v, n, t
def grad(f, v, e=.0012):
    g = np.stack([f(v+V(*(e*(np.arange(3) == i))))-f(v-V(*(e*(np.arange(3) == i)))) for i in range(3)], 1)
    return g/np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
def body(P):
    d = np.minimum(np.minimum(head(P), hair(P)+.004), np.minimum(shirt(P), shorts(P)))
    Q = sx(P)
    for f in (armskin, hand, legskin, shoe): d = np.minimum(d, f(Q))
    return d
def occl(v, n):
    a = np.zeros(len(v)); w = 1.
    for h in (.006, .014, .028, .05): a += w*np.clip(h-body(v+n*h), 0, h)/h; w *= .8
    return np.clip(1-a*.42, 0, 1)
def cull(v, n, t, keep):
    k = keep(v); t = t[k[t].any(1)]; used = np.unique(t); m = -np.ones(len(v), int); m[used] = np.arange(len(used))
    return v[used], n[used], m[t]
def smooth(W, t, it):
    from scipy.sparse import coo_matrix, diags
    n = len(W); e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A.data[:] = 1
    D = diags(1/np.maximum(np.asarray(A.sum(1)).ravel(), 1))
    for _ in range(it): W = .5*W+.5*(D@(A@W))
    return W
JOBS = [  # имя, материал, SDF, границы, шаг, сглаживание весов, что оставить, зеркалить
  ('head', 0, head, (-.14, 1.44, -.14), (.14, 1.80, .13), .0047, 2, lambda v: (v[:, 1] > 1.452) & (np.abs(v[:, 0]) < .115), 0),
  ('hair', 1, hair, (-.10, 1.58, -.14), (.10, 1.83, .12), .0050, 0, None, 0),
  ('shirt', 2, shirt, (-.42, .90, -.18), (.42, 1.56, .18), .0110, 6, None, 0),
  ('trim', 6, trim, (-.34, 1.24, -.16), (.34, 1.56, .16), .0042, 2, None, 0),
  ('shorts', 3, shorts, (-.26, .58, -.18), (.26, 1.06, .16), .0115, 7, None, 0),
  ('arm', 0, armskin, (.15, .98, -.10), (.58, 1.50, .09), .0085, 1, lambda v: (((v-SH)@ad) > .10) & (((v-SH)@ad) < .527), 1),
  ('hand', 0, lambda P: smin(hand(P), armskin(P), .012), (.47, .84, -.07), (.68, 1.06, .08), .0031, 1, lambda v: ((v-SH)@ad) > .521, 1),
  ('leg', 4, legskin, (.02, .07, -.12), (.24, .80, .12), .0095, 2, lambda v: (v[:, 1] > .085) & (v[:, 1] < .74), 1),
  ('shoe', 5, shoe, (.07, -.01, -.11), (.21, .13, .20), .0058, 1, None, 1),
]
def main():
    pos, nor, idx, bi, bw, mat, aos = [], [], [], [], [], [], []; mirror = []; base = 0
    for name, m, f, lo, hi, h, it, keep, mir in JOBS:
        v, n, t = mesh(f, lo, hi, h)
        if keep: v, n, t = cull(v, n, t, keep)
        W = weights(v, name); W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
        if it: W = smooth(W, t, it)
        o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True)
        wq = np.round(w*255).astype(int); wq[:, 0] += 255-wq.sum(1)
        pos.append(v); nor.append(n); bi.append(o); bw.append(wq); mat.append(np.full(len(v), m)); aos.append(np.round(occl(v, n)*255)); idx.append(t+base)
        mirror.append((name, m, base, len(v), int(sum(len(i) for i in idx[:-1])), len(t), mir)); base += len(v)
        print(name, len(v), 'верш.', len(t), 'треуг.', file=sys.stderr)
    P = np.concatenate(pos); lo, hi = P.min(0), P.max(0)
    q = np.round((P-lo)/(hi-lo)*65535).astype('<u2'); N = np.round(np.concatenate(nor)*127).astype('i1')
    n = len(P); I = np.concatenate(idx).astype('<u2'); assert base < 65536
    buf = b''.join(a.tobytes() for a in [q, I, N, np.concatenate(bi).astype('u1'), np.concatenate(bw).astype('u1'), np.concatenate(mat).astype('u1'), np.concatenate(aos).astype('u1')])
    meta = dict(n=n, t=len(I), lo=lo.round(6).tolist(), hi=hi.round(6).tolist(), parts=mirror, bones=NB, side=NL,
                piv={k: v.round(5).tolist() for k, v in PIV.items()}, ad=ad.round(6).tolist(), au=au.round(6).tolist(), eye=EY)
    out = os.path.join(os.path.dirname(__file__), '..', 'web', 'model.js')
    open(out, 'w').write('// Создано tools/build_model.py\nwindow.MODEL='+json.dumps(meta, separators=(',', ':'))+';\nwindow.MODEL.data="'+base64.b64encode(buf).decode()+'";\n')
    print('итого', n, 'верш.', len(I), 'треуг.', round(os.path.getsize(out)/1e6, 2), 'МБ', file=sys.stderr)
if __name__ == '__main__': main()
