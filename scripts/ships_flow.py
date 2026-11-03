import sys,json
from playwright.sync_api import sync_playwright
URL=sys.argv[1]; tag=sys.argv[2]; D='/workspace/cyberpek-neon/shots/'
COUNT="""(()=>{const s=__cp.scene,rs=new Set(__cp.racers.map(r=>r.mesh));let ships=0,loose=0,meshes=0;
s.traverse(o=>{if(o.isMesh)meshes++;}); for(const o of s.children){if(o.userData&&o.userData.flames){ships++; if(!rs.has(o)&&o!==(__cp.state==='menu'?__cp.preview:null))loose++;}}
return {state:__cp.state,ships,racers:__cp.racers.length,loose,meshes};})()"""
with sync_playwright() as p:
  for bn in ['chromium','webkit']:
    if bn=='chromium': b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']); c=b.new_context(viewport={'width':844,'height':390})
    else: b=p.webkit.launch(); c=b.new_context(**p.devices['iPhone 13 Pro landscape'])
    pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto(URL+'?ts=8&q=low'); pg.wait_for_timeout(2500); out=[]
    def step(n): out.append((n,pg.evaluate(COUNT))); pg.screenshot(path=f'{D}bug-{tag}-{bn}-{n}.png')
    step('1menu')
    pg.evaluate("__cp.auto=true;__cp.autoSkill=1;__cp.start()"); pg.wait_for_timeout(1500); step('2salida')
    pg.wait_for_function("__cp.state==='results'",timeout=300000); pg.wait_for_timeout(500); step('3resultados')
    pg.click('#again'); pg.wait_for_timeout(1500); step('4repetir')
    pg.evaluate("__cp.racers.forEach(r=>{r.finished=true;r.finishT=1})"); pg.click('#pause'); pg.click('#ext'); pg.wait_for_timeout(800); step('5menu')
    pg.click('#go'); pg.wait_for_timeout(1500); step('6carrera2')
    for n,s in out: print(tag,bn,n,json.dumps(s))
    print(tag,bn,'errores',errs[:2]); b.close()
