"""Tiny numpy mesh kit used to model the home and the site without any downloaded assets.

A Kit collects quads/triangles per atlas. Material names carry the room: "teak@living".
"""
import numpy as np
import math
import bpy

rng = np.random.default_rng(5)
SCALE = {}          # material -> metres covered by one texture tile


def rotz(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])


def rotx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1., 0, 0], [0, c, -s], [0, s, c]])


def roty(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1., 0], [-s, 0, c]])


class Kit:
    def __init__(self):
        self.parts = {}
        self.room = "home"
        self.atlas = "furn"
        self.T = (np.eye(3), np.zeros(3))
        self.lights = []

    # ---- placement -------------------------------------------------
    def at(self, x=0, y=0, z=0, rz=0):
        self.T = (rotz(rz), np.array([x, y, z], float))
        return self

    def put(self, V, F, mat, N=None, uv=None, R=None, loc=(0, 0, 0), grain=None, atlas=None, keepuv=False):
        """V (n,3), F list of index tuples (all the same length per call)."""
        V = np.asarray(V, float)
        F = np.asarray(F, int)
        if N is None:
            # flat: split the vertices
            k = F.shape[1]
            V = V[F].reshape(-1, 3)
            if uv is not None:
                uv = np.asarray(uv)[F].reshape(-1, 2)
            F = np.arange(len(V)).reshape(-1, k)
            a = V[F[:, 1]] - V[F[:, 0]]
            b = V[F[:, -1]] - V[F[:, 0]]
            n = np.cross(a, b)
            n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
            N = np.repeat(n, k, 0)
        N = np.asarray(N, float)
        # uv is kept per face corner so that vertices can stay welded
        uv = self._box_uv(V, F, N, mat, grain) if uv is None else np.asarray(uv, float)[F].reshape(-1, 2)
        key = np.round(np.concatenate([V, N * .05], 1), 5)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        V, N, F = V[first], N[first], inv.reshape(-1)[F]
        ok = np.array([len(set(q)) >= 3 for q in F.tolist()]) if F.shape[1] == 4 else np.ones(len(F), bool)
        uv = uv.reshape(len(F), -1, 2)[ok]
        F = F[ok]
        if R is not None:
            V, N = V @ R.T, N @ R.T
        V = V + np.asarray(loc, float)
        R0, t = self.T
        V, N = V @ R0.T + t, N @ R0.T
        key = atlas or self.atlas
        name = mat if "@" in mat else f"{mat}@{self.room}"
        self.parts.setdefault(key, []).append((V, F, N, uv, name))

    def _box_uv(self, V, F, N, mat, grain):
        s = SCALE.get(mat.split("@")[0], 1.0)
        ext = V.max(0) - V.min(0)
        g = int(np.argmax(ext)) if grain is None else grain
        fn = np.abs(N[F].mean(1))
        ax = np.argmax(fn, 1)
        off = rng.random(2)
        out = np.zeros((F.size, 2))
        P = V[F]
        k = F.shape[1]
        for a in range(3):
            m = ax == a
            if not m.any():
                continue
            o = [i for i in range(3) if i != a]
            v_ax = g if g in o else o[1]
            u_ax = o[0] if o[1] == v_ax else o[1]
            uv = np.stack([P[m][:, :, u_ax], P[m][:, :, v_ax]], -1) / s + off
            out.reshape(-1, k, 2)[m] = uv
        return out

    # ---- solids ----------------------------------------------------
    def box(self, x0, y0, z0, x1, y1, z1, mat, skip="", grain=None, atlas=None, R=None, loc=(0, 0, 0)):
        V = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        Q = {"b": (0, 3, 2, 1), "t": (4, 5, 6, 7), "f": (0, 1, 5, 4), "k": (2, 3, 7, 6), "l": (3, 0, 4, 7), "r": (1, 2, 6, 5)}
        self.put(V, [q for n, q in Q.items() if n not in skip], mat, grain=grain, atlas=atlas, R=R, loc=loc)

    def rbox(self, w, d, h, mat, r=.02, seg=2, loc=(0, 0, 0), R=None, grain=None, atlas=None):
        """Rounded box centred in x,y with its base at z=0."""
        H = np.array([w, d, h]) / 2
        r = min(r, H.min() * .999)
        def axis(hh):
            t = np.linspace(0, math.pi / 2, seg + 1)
            lo = -(hh - r) - r * np.sin(t[::-1])
            c = np.concatenate([lo, -lo[::-1]])
            return c
        A = [axis(H[i]) for i in range(3)]
        Vs, Fs, Ns, b = [], [], [], 0
        for a in range(3):
            u, v = [(1, 2), (2, 0), (0, 1)][a]
            U, W = np.meshgrid(A[u], A[v], indexing="ij")
            nu, nv = U.shape
            for s in (-1, 1):
                P = np.zeros((nu * nv, 3))
                P[:, a], P[:, u], P[:, v] = s * H[a], U.ravel(), W.ravel()
                inner = np.clip(P, -(H - r), H - r)
                n = P - inner
                n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
                P = inner + n * r
                i = np.arange(nu * nv).reshape(nu, nv)
                q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
                if s < 0:
                    q = q[:, ::-1]
                Vs.append(P); Ns.append(n); Fs.append(q + b); b += len(P)
        V, N, F = np.concatenate(Vs), np.concatenate(Ns), np.concatenate(Fs)
        V[:, 2] += h / 2
        self.put(V, F, mat, N=N, R=R, loc=loc, grain=grain, atlas=atlas)

    def cushion(self, w, d, t, mat, loc=(0, 0, 0), R=None, n=12, puff=.42, pinch=.05, grain=None):
        """Soft pillow lying flat, centred; t = full thickness."""
        s = np.sin(np.linspace(-math.pi / 2, math.pi / 2, n + 1))
        U, W = np.meshgrid(s, s, indexing="ij")
        prof = ((1 - np.abs(U) ** 3) * (1 - np.abs(W) ** 3)) ** puff
        X = U * w / 2 * (1 - pinch * (1 - W ** 2))
        Y = W * d / 2 * (1 - pinch * (1 - U ** 2))
        wob = .04 * t * np.sin(U * 5 + rng.random() * 6) * np.cos(W * 4 + rng.random() * 6)
        Vs, Fs, Ns = [], [], []
        i = np.arange((n + 1) ** 2).reshape(n + 1, n + 1)
        q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
        for sg in (1, -1):
            Z = sg * (t / 2 * prof) + wob * prof
            P = np.stack([X, Y, Z], -1)
            gu, gv = np.gradient(P, axis=0), np.gradient(P, axis=1)
            N = np.cross(gu, gv) * sg
            N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12
            Vs.append(P.reshape(-1, 3)); Ns.append(N.reshape(-1, 3))
            Fs.append((q if sg > 0 else q[:, ::-1]) + (0 if sg > 0 else (n + 1) ** 2))
        self.put(np.concatenate(Vs), np.concatenate(Fs), mat, N=np.concatenate(Ns), R=R, loc=loc, grain=grain)

    def lathe(self, prof, mat, n=28, loc=(0, 0, 0), R=None, sx=1, sy=1, crease=38, a0=0, a1=2 * math.pi, atlas=None):
        """prof: list of (radius, z) from bottom to top, outward facing."""
        p = np.asarray(prof, float)
        seg = p[1:] - p[:-1]
        sn = np.stack([seg[:, 1], -seg[:, 0]], -1)
        sn /= np.linalg.norm(sn, axis=1, keepdims=True) + 1e-12
        th = np.linspace(a0, a1, n + 1)
        C, S = np.cos(th), np.sin(th)
        cr = math.cos(math.radians(crease))
        Vs, Ns, Fs, UV, b = [], [], [], [], 0
        s = SCALE.get(mat.split("@")[0], 1.0)
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(seg, axis=1))])
        rm = max(p[:, 0].max(), 1e-3)
        for k in range(len(seg)):
            n0 = sn[k] + sn[k - 1] if k > 0 and sn[k] @ sn[k - 1] > cr else sn[k]
            n1 = sn[k] + sn[k + 1] if k < len(seg) - 1 and sn[k] @ sn[k + 1] > cr else sn[k]
            for (r, z), nn, l in ((p[k], n0, L[k]), (p[k + 1], n1, L[k + 1])):
                nn = nn / np.linalg.norm(nn)
                Vs.append(np.stack([r * C * sx, r * S * sy, np.full_like(C, z)], -1))
                Ns.append(np.stack([nn[0] * C / sx, nn[0] * S / sy, np.full_like(C, nn[1])], -1))
                UV.append(np.stack([th * rm / s, np.full_like(C, l / s)], -1))
            i = np.arange(n)
            Fs.append(np.stack([b + i, b + i + 1, b + n + 1 + i + 1, b + n + 1 + i], -1))
            b += 2 * (n + 1)
        N = np.concatenate(Ns)
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
        self.put(np.concatenate(Vs), np.concatenate(Fs), mat, N=N, uv=np.concatenate(UV), R=R, loc=loc, atlas=atlas)

    def cyl(self, r, h, mat, r2=None, n=20, loc=(0, 0, 0), R=None, bev=0.0, atlas=None):
        r2 = r if r2 is None else r2
        if bev:
            p = [(0, 0), (r - bev, 0), (r, bev), (r2, h - bev), (r2 - bev, h), (0, h)]
        else:
            p = [(0, 0), (r, 0), (r2, h), (0, h)]
        self.lathe(p, mat, n=n, loc=loc, R=R, atlas=atlas)

    def sphere(self, r, mat, loc=(0, 0, 0), n=24, sz=1, atlas=None):
        t = np.linspace(-math.pi / 2, math.pi / 2, n // 2 + 1)
        self.lathe([(r * math.cos(a) if abs(a) < 1.57 else 0, r * sz * math.sin(a)) for a in t], mat, n=n, loc=loc, crease=80, atlas=atlas)

    def tube(self, path, r, mat, n=8, atlas=None, closed=False, loc=(0, 0, 0), R=None):
        P = np.asarray(path, float)
        T = np.gradient(P, axis=0)
        T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
        up = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0])
        Vs, Ns = [], []
        rr = np.broadcast_to(r, len(P))
        for p, t, q in zip(P, T, rr):
            a = np.cross(t, up); a /= np.linalg.norm(a) + 1e-12
            c = np.cross(a, t); up = c
            th = np.linspace(0, 2 * math.pi, n, endpoint=False)
            d = np.cos(th)[:, None] * a + np.sin(th)[:, None] * c
            Vs.append(p + d * q); Ns.append(d)
        m = len(P)
        F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]
        V, N = np.concatenate(Vs), np.concatenate(Ns)
        f = np.array(F)
        a = np.cross(V[f[0, 1]] - V[f[0, 0]], V[f[0, 3]] - V[f[0, 0]])
        if a @ N[f[0, 0]] < 0:
            f = f[:, ::-1]
        self.put(V, f, mat, N=N, atlas=atlas, loc=loc, R=R)

    def sheet(self, fn, nu, nv, mat, uvs=(1, 1), atlas=None, R=None, loc=(0, 0, 0), flip=False):
        """fn(U,V) -> (nu+1,nv+1,3); U, V in 0..1."""
        U, W = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing="ij")
        P = np.stack(np.broadcast_arrays(*fn(U, W)), -1).astype(float)
        N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))
        N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12
        i = np.arange((nu + 1) * (nv + 1)).reshape(nu + 1, nv + 1)
        q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
        if flip:
            q, N = q[:, ::-1], -N
        s = SCALE.get(mat.split("@")[0], 1.0)
        uv = np.stack([U * uvs[0] / s, W * uvs[1] / s], -1).reshape(-1, 2)
        self.put(P.reshape(-1, 3), q, mat, N=N.reshape(-1, 3), uv=uv, atlas=atlas, R=R, loc=loc)

    def quad(self, a, b, c, d, mat, uv=None, atlas=None):
        self.put([a, b, c, d], [(0, 1, 2, 3)], mat, uv=uv, atlas=atlas)

    # ---- to Blender -----------------------------------------------
    def build(self, atlas, materials):
        parts = self.parts[atlas]
        V, F, N, C, M, b = [], [], [], [], [], 0
        names = []
        for v, f, n, uv, m in parts:
            if m not in names:
                names.append(m)
            mi = names.index(m)
            V.append(v); N.append(n)
            for q, u in zip(f.tolist(), uv):
                j = [i for i in range(len(q)) if q[i] != q[i - 1]]       # collapse triangle fans
                F.append(tuple(q[i] + b for i in j)); M.append(mi); C.append(u[j])
            b += len(v)
        V, N, C = np.concatenate(V), np.concatenate(N), np.concatenate(C)
        me = bpy.data.meshes.new(atlas)
        me.from_pydata(V.tolist(), [], F)
        for m in names:
            me.materials.append(materials(m))
        me.polygons.foreach_set("material_index", M)
        me.polygons.foreach_set("use_smooth", [True] * len(F))
        l = me.uv_layers.new(name="UVMap")
        l.data.foreach_set("uv", C.ravel())
        me.normals_split_custom_set_from_vertices(N.tolist())
        me.update()
        ob = bpy.data.objects.new(atlas, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob
