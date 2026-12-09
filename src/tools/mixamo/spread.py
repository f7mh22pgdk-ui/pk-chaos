import json, numpy as np, sys
sys.path.insert(0,'/tmp/mx'); from export import mat2quat
m=json.load(open('/tmp/mx/model_bryce.json')); m.pop('spreadQ',None)
B=m['bones']; names=[b['name'] for b in B]
R=[np.array(b['rest']).reshape(4,4) for b in B]
G=[None]*len(B)
for i,b in enumerate(B): G[i]=R[i] if b['parent']<0 else G[b['parent']]@R[i]
def rotZ(a):
    c,s=np.cos(a),np.sin(a); M=np.eye(4); M[0,0]=c;M[0,1]=-s;M[1,0]=s;M[1,1]=c; return M
def rotX(a):
    c,s=np.cos(a),np.sin(a); M=np.eye(4); M[1,1]=c;M[1,2]=-s;M[2,1]=s;M[2,2]=c; return M
def local_with(i, Rm):   # 모델 공간 회전 Rm 을 적용한 로컬 행렬
    P=G[B[i]['parent']]; Pr=P.copy(); Pr[:3,3]=0
    L=R[i]
    return np.linalg.inv(Pr)@Rm@Pr@L
out={}
for n in ['LeftShoulder','RightShoulder','LeftForeArm','RightForeArm','LeftHand','RightHand','LeftLeg','RightLeg','LeftFoot','RightFoot']:
    out[n]=mat2quat(R[names.index(n)]).tolist()
# 팔: T포즈에서 위로 38도 (별 모양), 살짝 앞으로
out['LeftArm']=mat2quat(local_with(names.index('LeftArm'), rotZ(np.radians(42))@rotX(np.radians(-8)))).tolist()
out['RightArm']=mat2quat(local_with(names.index('RightArm'), rotZ(np.radians(-42))@rotX(np.radians(-8)))).tolist()
# 다리: 옆으로 24도 벌림
out['LeftUpLeg']=mat2quat(local_with(names.index('LeftUpLeg'), rotZ(np.radians(30)))).tolist()
out['RightUpLeg']=mat2quat(local_with(names.index('RightUpLeg'), rotZ(np.radians(-30)))).tolist()
m['spreadQ']={k:[round(x,5) for x in v] for k,v in out.items()}
json.dump(m,open('/tmp/mx/model_bryce.json','w'))
print(list(m['spreadQ'].items())[:3])
