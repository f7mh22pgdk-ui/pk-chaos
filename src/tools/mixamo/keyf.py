import sys, numpy as np
sys.path.insert(0,'/tmp/mx'); import dae
def glob(nm, fps=30):
    root,_=dae.load(f'/tmp/mx/anims/{nm}/.dae'); an=dae.animations(root); sk=dae.skeleton(root)
    T=max(v[0][-1] for v in an.values()); n=int(T*fps)+1; out=[]
    for f in range(n):
        t=f/fps; G={}
        for j,p,m in sk:
            if j in an: tt,M=an[j]; m=M[min(np.searchsorted(tt,t),len(tt)-1)]
            G[j]=(G[p]@m) if p else m
        out.append({k:v[:3,3].copy() for k,v in G.items()})
    return out
for nm in sys.argv[1].split(','):
    g=glob(nm); n=len(g)
    def P(j,f): return g[f]['mixamorig_'+j]
    if 'kick' in nm or 'chip' in nm or 'strike' in nm:
        for foot in ('RightToeBase','LeftToeBase'):
            v=[np.linalg.norm(P(foot,min(f+1,n-1))-P(foot,f))*30 for f in range(n)]
            f=int(np.argmax(v)); print(nm,foot,'peak speed frame',f,f/30,'speed cm/s',int(v[f]),'pos',np.round(P(foot,f)).tolist(),'hips0',np.round(P('Hips',0)).tolist(), 'hipsEnd',np.round(P('Hips',n-1)).tolist())
    else:
        hx=[P('Hips',f) for f in range(n)]
        hand=[max(abs(P('LeftHand',f)[0]),abs(P('RightHand',f)[0])) for f in range(n)]
        fx=int(np.argmax(hand)); fy=int(np.argmin([h[1] for h in hx]))
        print(nm,'n',n,'hips0',np.round(hx[0]).tolist(),'maxHandX f',fx,np.round(P('LeftHand',fx)).tolist(),np.round(P('RightHand',fx)).tolist(),'hips@',np.round(hx[fx]).tolist(),'lowest hips f',fy,np.round(hx[fy]).tolist(),'end',np.round(hx[-1]).tolist())
