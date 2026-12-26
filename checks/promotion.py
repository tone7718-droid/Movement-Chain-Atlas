"""Exercise the publication gate using synthetic data in an isolated directory."""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys,json
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'video'))
import promote as p
from PIL import Image
with TemporaryDirectory() as tmp:
    root=Path(tmp)
    p.MEDIA=root/'media'
    p.MEDIA.mkdir()
    p.INDEX=root/'clip-info.js'
    p.INDEX.write_text((p.ROOT/'clip-info.js').read_text())
    key='piriformis-hip-external-rotation'
    cfg=p.HERE/'config'/(key+'.json')
    f=root/(key+'.mp4')
    f.write_bytes(b'test')
    poster=root/(key+'-end.png')
    Image.new('RGB',(4,4)).save(poster)
    report=root/(key+'-check.json')
    report.write_text(json.dumps({'검사':[{'항목':'test','통과':False}],
        '값':{'piri 가닥1 %':{'끝':-1},'piri 가닥2 %':{'끝':2}}}))
    m=dict(clip=key,inputs=p.inputs(json.loads(cfg.read_text())),fit=True,
        config=p.digest(cfg),poster=p.digest(poster),report=p.digest(report),sha256=p.digest(f))
    def attempt(state,reason=None):
        (root/(key+'-build.json')).write_text(json.dumps(dict(m,state=state)))
        try:
            p.promote(root,reason)
        except ValueError as exc:
            return str(exc)
        return 'accepted'
    assert attempt('unchecked','test')=='Unchecked render'
    assert attempt('passed')=='Inconsistent report'
    assert attempt('failed').startswith('Review required')
    assert not list(p.MEDIA.iterdir())
    assert attempt('failed','test')=='accepted'
    assert (p.MEDIA/f.name).read_bytes()==b'test'
    f.write_bytes(b'changed')
    assert attempt('failed','test')=='Changed video'
    assert (p.MEDIA/f.name).read_bytes()==b'test'
    print('Promotion checks passed')
