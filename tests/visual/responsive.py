import sys, json
from playwright.sync_api import sync_playwright
BASE = "http://localhost:5199/__preview"
VPS = [(320,568),(360,640),(375,667),(390,844),(414,896),(768,1024),(1024,768),(1280,800),(1440,900)]
CASES = [("login","view=login"),("register","view=register"),("dash","view=dash"),("lobby","view=lobby&n=3&custom=1"),
         ("board2","view=board&n=2&hand=3"),("board3","view=board&n=3&hand=7&custom=1"),("board4","view=board&n=4&hand=10&custom=1"),("board4h15","view=board&n=4&hand=15"),
         ("paused","view=board&n=3&hand=7&state=paused"),("finished","view=board&n=3&hand=5&state=finished")]
IGNORE = ("Failed to load resource","firestore","Firestore","net::ERR","WebChannel","fonts.g","Could not reach","@firebase","auth/","INTERNAL ASSERTION","Missing or insufficient")
problems=[]; shots=[]
with sync_playwright() as p:
    b = p.chromium.launch()
    for (w,h) in VPS:
        ctx = b.new_context(viewport={"width":w,"height":h}, device_scale_factor=1, has_touch=(w<=500))
        for name,qs in CASES:
            pg = ctx.new_page(); errs=[]
            pg.on("pageerror", lambda e, errs=errs: errs.append("PAGEERROR "+str(e)[:200]))
            pg.on("console", lambda m, errs=errs: errs.append("CONSOLE "+m.text[:200]) if m.type=="error" and not any(s in m.text for s in IGNORE) else None)
            pg.goto(f"{BASE}?{qs}", wait_until="domcontentloaded"); pg.wait_for_timeout(1300)
            m = pg.evaluate("""() => { const d=document.documentElement; const vw=innerWidth;
              const over=[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect(); const cs=getComputedStyle(e); if(cs.position==='fixed'||r.width===0) return false; let a=e.parentElement; while(a&&a!==document.body){const o=getComputedStyle(a).overflowX; if(o==='hidden'||o==='auto'||o==='scroll'||o==='clip') return false; a=a.parentElement;} return r.right>vw+1||r.left<-1;}).slice(0,3).map(e=>e.tagName+'.'+(e.className||'').toString().slice(0,50));
              const cards=[...document.querySelectorAll('[role=listitem]')].filter(e=>e.closest('[aria-label="Sizning kartalaringiz"]')).map(e=>e.getBoundingClientRect());
              const cardOut=cards.filter(r=>r.left<-1||r.right>vw+1).length;
              return {sw:d.scrollWidth, vw, over, cardOut, nCards:cards.length}; }""")
            if m["sw"]>m["vw"]: problems.append((w,name,"H-SCROLL",m["sw"],m["vw"]))
            if m["over"]: problems.append((w,name,"OVERFLOW",m["over"]))
            if m["cardOut"]: problems.append((w,name,"CARDS-OUT",m["cardOut"],"of",m["nCards"]))
            if errs: problems.append((w,name,"ERRORS",errs[:2]))
            if (w,name) in [(320,"login"),(375,"dash"),(375,"board3"),(320,"board4h15"),(1440,"board4"),(1440,"dash"),(390,"register"),(768,"lobby"),(375,"paused"),(1280,"board3"),(360,"finished"),(390,"board4"),(414,"board2")]:
                pg.screenshot(path=f"/tmp/shots/{name}_{w}.png"); shots.append(f"{name}_{w}")
            pg.close()
        ctx.close()
    b.close()
print("PROBLEMS:", len(problems))
for x in problems: print(x)
print("SHOTS:", shots)
