import sys, json
from playwright.sync_api import sync_playwright
URL='http://localhost:8799/cyberpek-neon/'
D='/workspace/cyberpek-neon/shots/'
cases=[(c.split(':')) for c in sys.argv[1:]]  # browser:diff:track:ship:pilot:autoskill
with sync_playwright() as p:
  for bname,diff,trk,ship,pil,ask,*cor in cases:
    if bname=='chromium': b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']); ctx=b.new_context(viewport={'width':420,'height':860})
    else: b=p.webkit.launch(); ctx=b.new_context(**p.devices['iPhone 13 Pro'])
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); mus=[]; pg.on('response',lambda r: '/music/' in r.url and mus.append((r.url.split('/')[-1],r.status)))
    pg.add_init_script(f"localStorage.setItem('cyberpek.save',JSON.stringify({{ship:'{ship}',pilot:'{pil}',track:'{trk}',callsign:'PEKA',diff:'{diff}'}}));localStorage.setItem('cyberpek.q','low')")
    pg.goto(URL+'?ts=8'); pg.wait_for_timeout(1000); pg.mouse.click(5,5); pg.wait_for_timeout(2500)
    tag=f'{bname}-{diff}-{trk}'
    pg.screenshot(path=f'{D}v02-{tag}-menu.png')
    pg.evaluate(f"window.__cp.auto=true;window.__cp.autoSkill={ask};window.__cp.autoCorner={cor[0] if cor else 1};window.__cp.leadSim={1 if len(cor)>1 else 0};window.__cp.start()")
    shot=False; top=0; samples=[]
    for i in range(400):
      pg.wait_for_timeout(1000)
      st=pg.evaluate("({s:__cp.state,v:Math.round(__cp.player.v/0.2),b:__cp.player.boosting,top:Math.round(__cp.player.topReached),lap:__cp.player.lap})")
      samples.append(st['v'])
      if not shot and st['b'] and st['lap']>=1: pg.screenshot(path=f'{D}v02-{tag}-turbo.png'); shot=True
      if st['s']=='results': break
    pg.wait_for_timeout(1500)
    pg.screenshot(path=f'{D}v02-{tag}-results.png')
    res=pg.evaluate("__cp.racers.map(r=>[r.name,r.spec.name,+r.finishT.toFixed(2),Math.round(r.topReached)]).sort((a,b)=>a[2]-b[2])")
    print(tag,ship,pil,'auto',ask,'top',st['top'],'max sample',max(samples),json.dumps(res),errs[:2],'music',mus,pg.evaluate('[__cp.music.ext,__cp.music.loaded,__cp.music.curName,__cp.music.ctx&&__cp.music.ctx.state]'),flush=True); b.close()
