import sys, json, numpy as np
sys.path.insert(0,'/tmp/mx'); import export, dae
CLIPS = {
 'K_idle':('offensive idle',dict(loop=1,maxT=4.0)), 'K_jog':('jog forward',dict(loop=1)),
 'K_shot':('soccer penalty kick',dict(kick=1)), 'K_chip':('chip',dict(kick=1,contact=14)), 'K_curl':('strike foward jog',dict(kick=1)),
 'K_win':('victory',dict()), 'K_strafeL':('jog strafe left',dict(loop=1)), 'K_strafeR':('jog strafe right',dict(loop=1)), 'K_sad':('disappointed',dict()),
 'G_idle':('goalkeeper idle',dict(loop=1)), 'G_hold':('goalkeeper idle (2)',dict(loop=1)),
 'G_dive1':('goalkeeper diving save',dict()), 'G_dive2':('goalkeeper diving save (2)',dict()),
 'G_block1':('goalkeeper body block',dict()), 'G_block2':('goalkeeper body block (2)',dict()),
 'G_jump':('goalkeeper catch (4)',dict()), 'G_catch':('goalkeeper catch (2)',dict()),
 'G_step1':('goalkeeper sidestep',dict(loop=1)), 'G_step2':('goalkeeper sidestep (2)',dict(loop=1)),
}
exec(open('/tmp/mx/keyf.py').read().split('for nm in')[0])   # glob()
out = {}
for key,(nm,opt) in CLIPS.items():
    c = export.export_clip(f'/tmp/mx/anims/{nm}/.dae')
    g = glob(nm); n = len(g)
    if opt.get('maxT'):
        nf = int(opt['maxT']*30); c = export.export_clip(f'/tmp/mx/anims/{nm}/.dae'); 
    meta = dict(loop=opt.get('loop',0))
    if opt.get('kick'):
        toe = [g[f]['mixamorig_RightToeBase'] for f in range(n)]
        sp = [np.linalg.norm(toe[min(f+1,n-1)]-toe[f])*30 for f in range(n)]
        pk = int(np.argmax(sp))
        cand = [f for f in range(pk+1) if toe[f][1] < 22 and sp[f] > 600]
        cf = opt.get('contact', cand[-1] if cand else pk)
        hips = g[cf]['mixamorig_Hips']
        meta.update(contact=cf, foot=[float(toe[cf][0]-hips[0]), float(toe[cf][2]-hips[2])])
    hx = g[-1]['mixamorig_Hips'][0] - g[0]['mixamorig_Hips'][0]
    meta['dx'] = float(hx)
    hy = [g[f]['mixamorig_Hips'][1] for f in range(n)]
    hands = [max(g[f]['mixamorig_LeftHand'][1], g[f]['mixamorig_RightHand'][1]) for f in range(n)]
    meta['lowF'] = int(np.argmin(hy)); meta['handTopF'] = int(np.argmax(hands))
    meta['reachF'] = int(np.argmax([abs(g[f]['mixamorig_LeftHand'][0]-g[f]['mixamorig_Hips'][0])+abs(g[f]['mixamorig_RightHand'][0]-g[f]['mixamorig_Hips'][0]) for f in range(n)]))
    c.update(meta)
    if opt.get('maxT'):
        import base64
        q = np.frombuffer(base64.b64decode(c['q']), np.int16).reshape(c['n'],-1)[:nf]; h = np.frombuffer(base64.b64decode(c['hips']), np.int16).reshape(c['n'],3)[:nf]
        c['q'] = base64.b64encode(q.tobytes()).decode(); c['hips'] = base64.b64encode(h.tobytes()).decode(); c['n'] = nf
    out[key] = c
    print(key, c['n'], {k:v for k,v in meta.items()})
json.dump(out, open('/tmp/mx/clips.json','w'))
print(len(json.dumps(out))//1024, 'KB')
