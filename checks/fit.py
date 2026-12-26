"""Regression limits for this particular mesh, not physiological norms."""
import os, sys, math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'video'))
from surface import scan
os.environ['ATLAS_FIT']='1'
limits={('갈비뼈','어깨뼈'):4.2,('빗장뼈','어깨뼈'):1.0}
count=0
for path in sorted((Path(__file__).resolve().parents[1]/'video/config').glob('*.json')):
    groups={}
    for clip,a,b,i,angle,hit,gap,*xyz in scan(path):
        if hit or not all(map(math.isfinite,[angle,gap,*xyz])) or gap>limits.get((a,b),2):
            raise ValueError((clip,a,b,i,hit,gap,xyz))
        groups.setdefault((a,b),{})[i]=gap
        count+=1
    for pair,values in groups.items():
        if set(values)!=set(range(61)): raise ValueError((clip,pair))
        print(clip,*pair,round(max(values.values()),3),'mm')
if count!=793: raise ValueError(count)
