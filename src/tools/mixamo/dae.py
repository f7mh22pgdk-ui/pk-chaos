"""Mixamo Collada 파서: 스켈레톤 / 스킨 메쉬 / 애니메이션."""
import re, numpy as np, xml.etree.ElementTree as ET

NS = '{http://www.collada.org/2005/11/COLLADASchema}'
def q(tag): return NS + tag

def fa(el): return np.array(el.text.split(), dtype=np.float64) if el is not None and el.text else np.zeros(0)

def load(path):
    root = ET.parse(path).getroot()
    scale = float(root.find(q('asset')).find(q('unit')).get('meter'))
    return root, scale

def skeleton(root):
    """joint name -> (parent name, local rest matrix 4x4) in hierarchy order"""
    out = []
    vs = root.find(q('library_visual_scenes')).find(q('visual_scene'))
    def walk(node, parent):
        nm = node.get('sid') or node.get('name')
        if node.get('type') == 'JOINT':
            m = fa(node.find(q('matrix'))).reshape(4, 4)
            out.append((node.get('name'), parent, m))
            parent = node.get('name')
        for c in node.findall(q('node')): walk(c, parent)
    for n in vs.findall(q('node')): walk(n, None)
    return out

def animations(root):
    """joint -> (times[n], mats[n,4,4])"""
    res = {}
    la = root.find(q('library_animations'))
    if la is None: return res
    for an in la.iter(q('animation')):
        ch = an.find(q('channel'))
        if ch is None: continue
        tgt = ch.get('target').split('/')[0]
        srcs = {s.get('id'): s for s in an.findall(q('source'))}
        samp = an.find(q('sampler'))
        inp = {i.get('semantic'): i.get('source')[1:] for i in samp.findall(q('input'))}
        t = fa(srcs[inp['INPUT']].find(q('float_array')))
        m = fa(srcs[inp['OUTPUT']].find(q('float_array'))).reshape(-1, 4, 4)
        res[tgt] = (t, m)
    return res

def meshes(root):
    """list of dict(name, material, P, N, UV, joints(names), weights per-vertex list, bind_shape, inv_bind)"""
    geos = {}
    for g in root.find(q('library_geometries')).findall(q('geometry')):
        m = g.find(q('mesh'))
        srcs = {s.get('id'): fa(s.find(q('float_array'))) for s in m.findall(q('source'))}
        verts = m.find(q('vertices'))
        vpos = [i.get('source')[1:] for i in verts.findall(q('input')) if i.get('semantic') == 'POSITION'][0]
        prims = []
        for p in list(m.findall(q('polylist'))) + list(m.findall(q('triangles'))):
            inputs = p.findall(q('input'))
            stride = max(int(i.get('offset')) for i in inputs) + 1
            idx = np.array(p.find(q('p')).text.split(), dtype=np.int64).reshape(-1, stride)
            vc = p.find(q('vcount'))
            vcount = np.array(vc.text.split(), dtype=np.int64) if vc is not None else np.full(len(idx) // 3, 3)
            sem = {}
            for i in inputs:
                s = i.get('semantic'); off = int(i.get('offset'))
                if s == 'VERTEX': sem['P'] = (vpos, off)
                elif s == 'NORMAL': sem['N'] = (i.get('source')[1:], off)
                elif s == 'TEXCOORD' and 'T' not in sem: sem['T'] = (i.get('source')[1:], off)
            # 삼각형 분할 (fan)
            tris = []; k = 0
            for c in vcount:
                for j in range(1, c - 1): tris += [k, k + j, k + j + 1]
                k += c
            prims.append(dict(material=p.get('material'), idx=idx, tris=np.array(tris), sem=sem))
        geos[g.get('id')] = dict(name=g.get('name'), srcs=srcs, prims=prims)
    skins = {}
    lc = root.find(q('library_controllers'))
    for c in (lc.findall(q('controller')) if lc is not None else []):
        sk = c.find(q('skin'))
        srcs = {}
        for s in sk.findall(q('source')):
            na = s.find(q('Name_array'))
            srcs[s.get('id')] = na.text.split() if na is not None else fa(s.find(q('float_array')))
        bsm = fa(sk.find(q('bind_shape_matrix'))).reshape(4, 4)
        jn = sk.find(q('joints'))
        ji = {i.get('semantic'): i.get('source')[1:] for i in jn.findall(q('input'))}
        names = srcs[ji['JOINT']]; ib = srcs[ji['INV_BIND_MATRIX']].reshape(-1, 4, 4)
        vw = sk.find(q('vertex_weights'))
        wi = {i.get('semantic'): (i.get('source')[1:], int(i.get('offset'))) for i in vw.findall(q('input'))}
        W = srcs[wi['WEIGHT'][0]]
        vcount = np.array(vw.find(q('vcount')).text.split(), dtype=np.int64)
        v = np.array(vw.find(q('v')).text.split(), dtype=np.int64).reshape(-1, 2)
        per = []; k = 0
        for n in vcount:
            per.append([(names[v[k + a][0]], W[v[k + a][1]]) for a in range(n)]); k += n
        skins[sk.get('source')[1:]] = dict(bsm=bsm, names=names, ib=ib, per=per)
    # 장면에서 geometry ↔ controller ↔ material(이미지) 연결
    mats = {}
    lm = root.find(q('library_materials')); le = root.find(q('library_effects')); li = root.find(q('library_images'))
    imgs = {i.get('id'): i.find(q('init_from')).text for i in li.findall(q('image'))} if li is not None else {}
    eff_img = {}
    for e in le.findall(q('effect')):
        surf = {}
        for np_ in e.iter(q('newparam')):
            s = np_.find(q('surface'))
            if s is not None: surf[np_.get('sid')] = s.find(q('init_from')).text
        samp = {}
        for np_ in e.iter(q('newparam')):
            s = np_.find(q('sampler2D'))
            if s is not None: samp[np_.get('sid')] = surf.get(s.find(q('source')).text)
        dif = e.find('.//' + q('diffuse'))
        tex = dif.find(q('texture')) if dif is not None else None
        if tex is not None:
            im = samp.get(tex.get('texture'), tex.get('texture'))
            eff_img[e.get('id')] = imgs.get(im, im)
    for m in lm.findall(q('material')):
        mats[m.get('id')] = eff_img.get(m.find(q('instance_effect')).get('url')[1:])
    out = []
    for gid, g in geos.items():
        sk = skins.get(gid)
        for p in g['prims']:
            out.append(dict(name=g['name'], gid=gid, material=p['material'], prim=p, srcs=g['srcs'], skin=sk, mats=mats))
    return out
