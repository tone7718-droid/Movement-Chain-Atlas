"""Audit the meshes used by draw(), separately from the coarser source model."""
from pathlib import Path
import csv, json, subprocess, sys
import fcl
import numpy as np
from scipy.spatial.transform import Rotation
import render as R

def pairs(cfg):
    p={(j['a'],j['b']) for j in cfg.get('joints',[])}
    if cfg['model']=='model.json':
        p.update([(5,6),(1,6)])
    return sorted(p)

def mesh(v,f):
    b=fcl.BVHModel()
    b.beginModel(len(f),len(v))
    b.addSubModel(v,f)
    b.endModel()
    return fcl.CollisionObject(b)

def transform(o,frame):
    q=Rotation.from_quat(frame['q'])
    o.setTransform(fcl.Transform(q.as_matrix(),frame['o']-q.apply(frame['c'])))

def measure(a,b):
    req=fcl.CollisionRequest(num_max_contacts=1,enable_contact=True)
    result=fcl.CollisionResult()
    if fcl.collide(a,b,req,result):
        x=result.contacts[0].pos*1000
        return True,0.,x,x
    r=fcl.DistanceResult()
    gap=fcl.distance(a,b,fcl.DistanceRequest(enable_nearest_points=True),r)
    if gap<0 or not np.isfinite(gap): raise ValueError('Invalid distance')
    return False,gap*1000,*(np.asarray(r.nearest_points)*1000)

def scan(path):
    cfg=json.loads(path.read_text())
    raw=json.loads((Path(R.ROOT)/cfg['model']).read_text())
    poses=json.loads(subprocess.check_output(['node',R.HERE+'/pose.js',str(path)]))['frames']
    names={b['i']:b['name'] for b in cfg['bones']}
    models={}
    for i in {x for pair in pairs(cfg) for x in pair}:
        b=raw['bone'][i]
        models[i]=(mesh(*R.tess(*R.unpack(b['mesh']))),b['fr'])
    for n,pose in enumerate(poses):
        for ob,k in models.values(): transform(ob,pose['F'][k])
        for a,b in pairs(cfg):
            hit,gap,x,y=measure(models[a][0],models[b][0])
            yield [cfg['id'],names[a],names[b],n,pose['angle'],int(hit),gap,*x,*y]

if __name__=='__main__':
    with open(sys.argv[1],'w',encoding='utf-8-sig',newline='') as f:
        w=csv.writer(f)
        w.writerow('clip,bone_a,bone_b,pose,angle_deg,intersection,gap_mm,ax,ay,az,bx,by,bz'.split(','))
        for path in sorted(Path(R.HERE,'config').glob('*.json')):
            w.writerows(scan(path))
            f.flush()
