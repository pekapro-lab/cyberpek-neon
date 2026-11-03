import sys
from playwright.sync_api import sync_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'
D='/workspace/cyberpek-neon/shots/'
with sync_playwright() as p:
  for bname in ['chromium','webkit']:
    for orient in ['land','port']:
      if bname=='chromium': b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']); ctx=b.new_context(viewport={'width':960,'height':540} if orient=='land' else {'width':420,'height':860})
      else: b=p.webkit.launch(); ctx=b.new_context(**p.devices['iPhone 13 Pro'] | ({'viewport':{'width':844,'height':390}} if orient=='land' else {}))
      pg=ctx.new_page(); errs=[]
      pg.on('console',lambda m: m.type=='error' and errs.append(m.text)); pg.on('pageerror',lambda e: errs.append(str(e)))
      pg.goto(URL); pg.wait_for_timeout(2500)
      pg.screenshot(path=f'{D}{bname}-{orient}-menu.png')
      pg.evaluate("window.__cp.auto=true;window.__cp.start()"); pg.wait_for_timeout(5000)
      pg.keyboard.down('Space'); pg.wait_for_timeout(1500)
      pg.screenshot(path=f'{D}{bname}-{orient}-race.png'); pg.keyboard.up('Space')
      st=pg.evaluate("({fps:__cp.fps,q:__cp.quality,d:__cp.player.d,v:__cp.player.v,lap:__cp.player.lap,ai:__cp.racers.map(r=>Math.round(r.d))})")
      print(bname,orient,st,errs[:3],flush=True); b.close()
