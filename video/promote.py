"""Stage a verified replacement in the working tree. No commit or network access."""
from pathlib import Path
import argparse, hashlib, json, tempfile, shutil
from PIL import Image

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
INDEX=ROOT/'clip-info.js'
MEDIA=ROOT/'details/media'

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def inputs(config):
    paths=[HERE/name for name in ('render.py','check.py','surface.py','around.py','pose.js','shade.c')]
    paths.extend(ROOT/name for name in ('chain.js','engine.js',config['model']))
    return {str(p.relative_to(ROOT)):digest(p) for p in paths}

def require(ok, message):
    if not ok:
        raise ValueError(message)

def promote(folder, reason=None):
    manifest,=folder.glob('*-build.json')
    m=json.loads(manifest.read_text())
    key=m['clip']
    index=json.loads(INDEX.read_text().removeprefix('globalThis.CLIPS=').strip().removesuffix(';'))
    filename=key+'.mp4'
    require(filename in index and key==Path(key).name,'Unknown clip')
    require(m['state'] in ('passed','failed'),'Unchecked render')
    config=HERE/'config'/(key+'.json')
    cfg=json.loads(config.read_text())
    require(m['config']==digest(config) and m['inputs']==inputs(cfg),'Stale configuration or code')
    report=folder/(key+'-check.json')
    require(m['report']==digest(report),'Changed report')
    results=json.loads(report.read_text())
    checks=results['검사']
    require(checks and all(type(r['통과']) is bool for r in checks),'Missing checks')
    failed=[r['항목'] for r in checks if not r['통과']]
    require(bool(failed)==(m['state']=='failed'),'Inconsistent report')
    require(not (failed or m['fit']) or (reason and reason.strip()),'Review required. Supply --approve-reason')
    vals=[v['끝'] for k,v in results['값'].items() if ' 가닥' in k and k.endswith(' %')]
    rows=[]
    for label,g in zip(cfg['strands']['names'],cfg['strands']['order'],strict=True):
        group=[g] if isinstance(g,int) else g
        rows.append([label,round(sum(vals[x] for x in group)/len(group),1)])
    jpg=key+'.jpg'
    with tempfile.TemporaryDirectory(dir=INDEX.parent) as tmp:
        tmp=Path(tmp)
        shutil.copyfile(folder/filename,tmp/filename)
        require(digest(tmp/filename)==m['sha256'],'Changed video')
        poster=folder/(key+'-end.png')
        require(digest(poster)==m['poster'],'Changed poster')
        with Image.open(poster) as image:
            image.convert('RGB').save(tmp/jpg,quality=92)
        index[filename]=dict(rows=rows,sha256=m['sha256'],poster=digest(tmp/jpg),
            state='exception' if failed or m['fit'] else 'passed',fit=m['fit'],
            issue=('시험 모형 · ' if m['fit'] else '')+(reason or ''),failed=failed,report=m['report'])
        meta=tmp/INDEX.name
        meta.write_text('globalThis.CLIPS='+json.dumps(index,ensure_ascii=False,indent=2,allow_nan=False)+';\n')
        for f in (filename,jpg):
            (tmp/f).replace(MEDIA/f)
        meta.replace(INDEX)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--approve-reason',help='Public explanation of the exception and remaining limitations')
    args=parser.parse_args()
    promote(args.folder,args.approve_reason)
