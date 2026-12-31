"""Optional real Chromium integration test; no source footage, audio or GPU required.

Unlike the JS geometry unit tests, exercises the actual engine and bundled fonts.
Missing Chromium is an explicit skip, not a successful pixel test.
"""
import base64,io,json,sys,tempfile,unittest
from pathlib import Path
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from common import launch,serve

class BrowserCardV9(unittest.TestCase):
    def test_actual_top_and_bottom(self):
        try:
            from playwright.sync_api import sync_playwright
        except ImportError:self.skipTest('Playwright not installed')
        with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
            try:browser=launch(pw,require_webgl=False)
            except RuntimeError as exc:self.skipTest(str(exc))
            try:
                p=Path(tmp);q=p/'q';q.mkdir()
                for n in (4,12):Image.new('RGB',(1080,1920),'#456b92').save(q/f'{n}.jpg')
                stale={'x':84,'y':238,'w':912,'h':516}
                def scene(at,placement,style,text):
                    return {'at':at,'bg':'dark','footage':'card','speakerShot':'locked','punch':False,'cardPlacement':placement,
                        'transition':{'type':'soft_dissolve'},'typographyStyle':style,'captionZone':stale,'captionZoneLock':True,
                        'lines':[{'t':f'{text}@{at}','emphasis':0,'typography':9,'group':0,'s':112}]}
                j={'typography':{'mode':'adaptive','version':9},'paletteMode':'auto_scene',
                   'auto':{'fps':4,'fpsFrac':'4','frames':16,'speech':16,'total':16,'segs':[[0,16,0]],'card':[0,60,1080,1150]},
                   'scenes':[scene(0,'bottom','cinematic','الصبر'),scene(2,'top','editorial','الفرج')]}
                (p/'project.json').write_text(json.dumps(j,ensure_ascii=False))
                g=browser.new_page(viewport={'width':1080,'height':1920});errors=[]
                g.on('pageerror',lambda e:errors.append(str(e)))
                try:g.goto(serve(str(p))+'/kit/film.html?profile=final&runtime=instinct')
                except Exception as exc:
                    if 'ERR_BLOCKED_BY_ADMINISTRATOR' in str(exc):self.skipTest('Host blocks local browser navigation; no pixel render verified')
                    raise
                g.wait_for_function('window.READY===1',timeout=30000)
                info=g.evaluate('window.INFO');report=g.evaluate('window.typographyPlan()')
                self.assertFalse(errors)
                for item,result,side,n in zip(info,report,['above','below'],[4,12]):
                    b=item['cardBounds'];z=item['captionZone'];self.assertEqual(result['zone'],z)
                    self.assertEqual(item['captionSide'],side)
                    self.assertNotEqual(z,stale)
                    expected=(238+b['y'])/2 if side=='above' else (b['y']+b['h']+1590)/2
                    for block in item['captionBlocks']:
                        self.assertAlmostEqual(block['y']+block['h']/2,expected,delta=2)
                        self.assertAlmostEqual(block['x']+block['w']/2,540,delta=2)
                        self.assertTrue(block['y']+block['h']<=b['y'] if side=='above' else block['y']>=b['y']+b['h'])
                    frame=g.evaluate('n=>window.frame(n)',n)
                    with Image.open(io.BytesIO(base64.b64decode(frame.split(',',1)[1]))) as im:self.assertEqual(im.size,(1080,1920))
                self.assertTrue(info[1]['cardTransitionCut'])
                self.assertTrue(g.evaluate("['Ruqaa','Naskh','Kufi'].every(f=>document.fonts.check('700 112px '+f,'الصبر'))"))
                self.assertFalse(errors)
            finally:browser.close()
if __name__=='__main__':unittest.main()
