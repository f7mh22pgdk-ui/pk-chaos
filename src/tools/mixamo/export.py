"""Mixamo DAE -> 게임용 압축 데이터 (JSON + base64)."""
import sys, json, base64, numpy as np
sys.path.insert(0, '/tmp/mx')
import dae

KEEP = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
        'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
        'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
        'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
        'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase']
KEEP = ['mixamorig_' + k for k in KEEP]

def remap(name, parents):
    while name not in KEEP: name = parents[name]
    return name

def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()

def export_model(path):
    root, scale = dae.load(path)
    sk = dae.skeleton(root)
    parents = {n: p for n, p, _ in sk}
    rest = {n: m for n, _, m in sk}
    bones = [dict(name=n.replace('mixamorig_', ''), parent=KEEP.index(parents[n]) if parents[n] else -1, rest=rest[n].flatten().tolist()) for n in KEEP]
    ms = dae.meshes(root)
    groups = []
    inv_bind = {}
    for m in ms:
        p = m['prim']; sem = p['sem']; srcs = m['srcs']; skin = m['skin']
        P = srcs[sem['P'][0]].reshape(-1, 3); N = srcs[sem['N'][0]].reshape(-1, 3); T = srcs[sem['T'][0]].reshape(-1, 2)
        idx = p['idx']
        key = np.stack([idx[:, sem['P'][1]], idx[:, sem['N'][1]], idx[:, sem['T'][1]]], 1)
        # 값 기준으로 중복 제거 (코너마다 노멀 인덱스가 따로라서)
        vals = np.c_[np.round(P[key[:, 0]] * 50), np.round(N[key[:, 1]] * 40), np.round(T[key[:, 2]] * 4000)]
        _, first, inv = np.unique(vals, axis=0, return_index=True, return_inverse=True)
        uniq = key[first]; inv = inv.reshape(-1)
        tris = inv[p['tris']]
        bsm = skin['bsm']
        pos = (np.c_[P[uniq[:, 0]], np.ones(len(uniq))] @ bsm.T)[:, :3]
        nor = N[uniq[:, 1]] @ bsm[:3, :3].T; nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-9
        uv = T[uniq[:, 2]].copy(); uv[:, 1] = 1 - uv[:, 1]
        for jn, ib in zip(skin['names'], skin['ib']): inv_bind.setdefault(jn, ib)
        J = np.zeros((len(uniq), 4), np.uint8); W = np.zeros((len(uniq), 4), np.uint8)
        for vi, pi in enumerate(uniq[:, 0]):
            acc = {}
            for jn, w in skin['per'][pi]:
                k = KEEP.index(remap(jn, parents)); acc[k] = acc.get(k, 0) + w
            top = sorted(acc.items(), key=lambda x: -x[1])[:4]
            s = sum(w for _, w in top) or 1
            ws = [int(round(w / s * 255)) for _, w in top]
            ws[0] += 255 - sum(ws)
            for a, (k, _) in enumerate(top): J[vi, a] = k; W[vi, a] = ws[a]
        mat = 'hair' if 'Hair' in (p['material'] or '') else 'body'
        nmx = m['name']
        part = 1 if 'Shirt' in nmx else 2 if 'Shorts' in nmx else 3 if 'Sneaker' in nmx or 'Shoe' in nmx else 4 if 'Hair' in nmx else 5 if 'Eye' in nmx else 0
        groups.append(dict(name=nmx, mat=mat, pos=pos, nor=nor, uv=uv, J=J, W=W, tris=tris, part=np.full(len(pos), part, np.uint8)))
    # 같은 재질끼리 합침
    out = {}
    for mat in ('body', 'hair'):
        gs = [g for g in groups if g['mat'] == mat]
        if not gs: continue
        off = 0; P = []; N = []; U = []; J = []; W = []; I = []; PT = []
        for g in gs:
            P.append(g['pos']); PT.append(g['part']); N.append(g['nor']); U.append(g['uv']); J.append(g['J']); W.append(g['W']); I.append(g['tris'] + off); off += len(g['pos'])
        P = np.concatenate(P); N = np.concatenate(N); U = np.concatenate(U); J = np.concatenate(J); W = np.concatenate(W); I = np.concatenate(I)
        out[mat] = dict(n=len(P), i=len(I),
                        P=b64(np.round(P * 100).astype(np.int16)),            # cm*100 → 정수
                        N=b64(np.round(N * 127).astype(np.int8)),
                        U=b64(np.round(np.clip(U, -1, 2) * 16000).astype(np.int16)),
                        J=b64(J), W=b64(W), K=b64(np.concatenate(PT)),
                        I=b64(I.astype(np.uint16 if off < 65536 else np.uint32)), i32=off >= 65536)
    ib = [inv_bind[n].flatten().tolist() for n in KEEP]
    return dict(scale=scale, bones=bones, invBind=ib, mesh=out)

def mat2quat(m):
    R = m[:3, :3].copy()
    for a in range(3): R[:, a] /= np.linalg.norm(R[:, a])
    t = np.trace(R)
    if t > 0:
        s = np.sqrt(t + 1) * 2; w = 0.25 * s; x = (R[2, 1] - R[1, 2]) / s; y = (R[0, 2] - R[2, 0]) / s; z = (R[1, 0] - R[0, 1]) / s
    elif R[0, 0] > R[1, 1] and R[0, 0] > R[2, 2]:
        s = np.sqrt(1 + R[0, 0] - R[1, 1] - R[2, 2]) * 2; w = (R[2, 1] - R[1, 2]) / s; x = 0.25 * s; y = (R[0, 1] + R[1, 0]) / s; z = (R[0, 2] + R[2, 0]) / s
    elif R[1, 1] > R[2, 2]:
        s = np.sqrt(1 + R[1, 1] - R[0, 0] - R[2, 2]) * 2; w = (R[0, 2] - R[2, 0]) / s; x = (R[0, 1] + R[1, 0]) / s; y = 0.25 * s; z = (R[1, 2] + R[2, 1]) / s
    else:
        s = np.sqrt(1 + R[2, 2] - R[0, 0] - R[1, 1]) * 2; w = (R[1, 0] - R[0, 1]) / s; x = (R[0, 2] + R[2, 0]) / s; y = (R[1, 2] + R[2, 1]) / s; z = 0.25 * s
    q = np.array([x, y, z, w]); return q / np.linalg.norm(q)

def export_clip(path, fps=30):
    root, scale = dae.load(path)
    an = dae.animations(root)
    sk = {n: m for n, _, m in dae.skeleton(root)}
    t_end = max(v[0][-1] for v in an.values())
    nf = int(round(t_end * fps)) + 1
    Q = np.zeros((nf, len(KEEP), 4), np.float32); hips = np.zeros((nf, 3), np.float32)
    for bi, n in enumerate(KEEP):
        if n in an:
            t, M = an[n]
        else:
            t, M = np.array([0.0]), sk[n][None]
        for f in range(nf):
            tt = f / fps; k = int(np.clip(np.searchsorted(t, tt) , 0, len(t) - 1))
            m = M[k]
            Q[f, bi] = mat2quat(m)
            if bi == 0: hips[f] = m[:3, 3]
    # 쿼터니언 연속성 (부호 뒤집힘 방지)
    for f in range(1, nf):
        d = (Q[f] * Q[f - 1]).sum(-1) < 0; Q[f][d] *= -1
    return dict(fps=fps, n=nf, q=b64(np.round(Q * 32767).astype(np.int16)), hips=b64(np.round(hips * 10).astype(np.int16)))

if __name__ == '__main__':
    m = export_model('/tmp/mx/bryce/Ch42_nonPBR.dae')
    from PIL import Image; import io
    b = io.BytesIO(); Image.open('/tmp/mx/bryce/textures/Ch42_1001_Diffuse.png').convert('RGB').resize((2048,2048), Image.LANCZOS).save(b,'WEBP',quality=82,method=6)
    m['texBody'] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    b = io.BytesIO(); Image.open('/tmp/mx/bryce/textures/Ch42_1002_Diffuse.png').convert('RGBA').resize((1024,1024), Image.LANCZOS).save(b,'WEBP',quality=80,method=6)
    m['texHair'] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    json.dump(m, open('/tmp/mx/model_bryce.json', 'w'))
    print({k: (v['n'], v['i']) for k, v in m['mesh'].items()}, len(json.dumps(m)) // 1024, 'KB')

    exec(open('/tmp/mx/spread.py').read())   # 펼치기 자세 계산 (모델 다시 만들 때도 유지)
