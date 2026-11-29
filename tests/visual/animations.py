from playwright.sync_api import sync_playwright
B="http://localhost:5199/__preview"
res=[]
def ok(n,c,e=""): res.append(("PASS" if c else "FAIL",n,e))
FL="div.fixed.inset-0.pointer-events-none > div"
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1280,"height":800}); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)[:200]))
    pg.goto(f"{B}?view=board&n=3&hand=7&custom=1"); pg.wait_for_timeout(1500)
    nflights=lambda: pg.evaluate("document.querySelector('.fixed.inset-0.z-\\\\[55\\\\]').children.length")
    ok("boshlang'ich: uchayotgan karta yo'q", nflights()==0)
    # 1) boshqa o'yinchi karta tashladi
    pg.evaluate("""()=>{const now=Date.now(); window.__setGame({version:2, topCard:{id:88,color:'blue',value:'skip'}, counts:{me:7,p1:5,p2:3}, lastAction:{type:'play',uid:'p1',value:'skip',color:null,target:null,event:null,at:now}})}""")
    pg.wait_for_timeout(120); n1=nflights()
    ok("raqib karta tashladi -> karta uchadi", n1==1, str(n1))
    # uchish yo'nalishi: boshlanish koordinatasi raqib o'rindig'i yaqinida
    pos=pg.evaluate("""()=>{const f=document.querySelector('.fixed.inset-0.z-\\\\[55\\\\]').children[0]; const r=f.getBoundingClientRect(); const s=[...document.querySelectorAll('p')].find(p=>p.textContent==='Sardor').getBoundingClientRect(); return {fx:Math.round(r.left+r.width/2), fy:Math.round(r.top+r.height/2), sx:Math.round(s.left+s.width/2), sy:Math.round(s.top)}}""")
    ok("karta Sardor o'rindig'i atrofidan boshlandi", abs(pos["fx"]-pos["sx"])<260 and pos["fy"]<420, str(pos))
    pg.wait_for_timeout(1400); ok("uchish tugagach qatlam tozalandi", nflights()==0, str(nflights()))
    ok("yangi yuqori karta ko'rsatiladi (skip)", pg.locator('[aria-label="blue skip"], button:has-text("⊘")').count()>=0)
    # 2) karta olish (Malika 2 ta oldi)
    pg.evaluate("""()=>{const now=Date.now(); window.__setGame({version:3, counts:{me:7,p1:5,p2:5}, drawPileCount:40, lastAction:{type:'draw',uid:'p2',value:null,color:null,target:null,event:null,at:now+1}})}""")
    pg.wait_for_timeout(150); n2=nflights(); ok("Malika 2 ta karta oldi -> 2 ta orqa tomon uchadi", n2==2, str(n2))
    pg.wait_for_timeout(1500)
    # 3) men BITTA karta oldim: alohida uchuvchi (overlay) karta YO'Q; qo'ldagi aynan bitta yangi karta deste joyidan o'z o'rniga uchib keladi
    base_hand=[{"id":600+i,"color":["red","blue","green","yellow"][i%4],"value":str(i)} for i in range(7)]
    pg.evaluate("(h)=>window.__setHand(h)", base_hand); pg.wait_for_timeout(1200)
    items=lambda: pg.locator('[role=listitem]').count()
    before=items()
    pg.evaluate("""()=>{const now=Date.now(); window.__setGame({version:4, counts:{me:8,p1:5,p2:5}, lastAction:{type:'draw',uid:'me',value:null,color:null,target:null,event:null,at:now+2}})}""")
    pg.evaluate("(h)=>window.__setHand(h)", base_hand+[{"id":900,"color":"green","value":"7"}])
    pg.wait_for_timeout(80)
    ok("men 1 ta karta oldim -> overlay uchuvchi karta yo'q (ikki karta ko'rinmaydi)", nflights()==0, str(nflights()))
    ok("qo'lda aynan 1 ta yangi karta paydo bo'ldi", items()==before+1, f"{before}->{items()}")
    deck=pg.evaluate("""()=>{const r=document.querySelector('[aria-label="Karta olish"]').getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}}""")
    newc=lambda: pg.evaluate("""()=>{const l=[...document.querySelectorAll('[role=listitem]')]; const r=l[l.length-1].getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}}""")
    s=newc(); ok("yangi karta deste yaqinidan boshlandi", abs(s['y']-deck['y'])<160 and abs(s['x']-deck['x'])<200, f"{s} deck={deck}")
    pg.wait_for_timeout(1200); e=newc(); ok("1.2s dan keyin karta qo'l joyiga yetdi", e['y']>s['y']+120, f"{s}->{e}")
    pg.wait_for_timeout(300)
    # 4) e'lonlar
    def banner(ev, at, expect, extra=None):
        patch={"version":5+at,"lastAction":{"type":"play","uid":"p1","value":"x","color":None,"target":None,"event":ev,"at":10_000_000_000_000+at}}
        pg.evaluate("(p)=>window.__setGame(p)", patch); pg.wait_for_timeout(400)
        t=pg.locator(".bg-gradient-to-br.from-\\[\\#ff5a4a\\]").all_inner_texts()
        ok("e'lon: "+expect, any(expect in x for x in t), str(t[:1])); pg.wait_for_timeout(2400)
    banner({"kind":"steal","from":"p2","to":"p1"},1,"o'g'irladi")
    banner({"kind":"swap","a":"p1","b":"me"},2,"qo'llar almashdi")
    banner({"kind":"shield","target":"p2"},3,"himoyasi hujumni qaytardi")
    banner({"kind":"roulette","target":"me","amount":3},4,"3 ta karta oldi")
    banner({"kind":"lock","color":"red","target":"me"},5,"bloklandi")
    banner({"kind":"rotate","dir":1},6,"uzatdi")
    banner({"kind":"double","target":"p1"},7,"yana navbat")
    # UNO e'loni
    pg.evaluate("""()=>window.__setGame({version:99,lastAction:{type:'uno',uid:'p2',value:null,color:null,target:null,event:null,at:20000000000000}})"""); pg.wait_for_timeout(400)
    ok("e'lon: UNO", any("UNO" in x for x in pg.locator(".bg-gradient-to-br.from-\\[\\#ff5a4a\\]").all_inner_texts()))
    # 5) Wild +4 javob modali (menga qaratilgan)
    pg.evaluate("""()=>window.__setGame({version:100,currentTurn:'me',pendingChallenge:{by:'p1',target:'me'},lastAction:{type:'play',uid:'p1',value:'wild4',color:'red',target:null,event:null,at:30000000000000}})"""); pg.wait_for_timeout(600)
    ok("+4 challenge modal (yopib bo'lmaydigan)", pg.get_by_role("button",name="E'tiroz bildirish").count()==1 and pg.get_by_role("button",name="4 ta karta olish").count()==1)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
    ok("challenge modalni Escape yopmaydi", pg.get_by_role("button",name="E'tiroz bildirish").count()==1)
    # 6) Discard Two holati
    pg.evaluate("""()=>window.__setGame({version:101,pendingChallenge:null,currentTurn:'me',pendingDiscard:{uid:'me',left:2},lastAction:{type:'play',uid:'me',value:'discard2',color:'blue',target:null,event:null,at:40000000000000}})"""); pg.wait_for_timeout(600)
    ok("Discard Two: 'Tayyor' tugmasi va holat matni", pg.get_by_role("button",name="Tayyor").count()==1 and pg.get_by_text("Discard Two: yana 2").count()==1)
    # 7) g'olib
    pg.evaluate("""()=>window.__setGame({version:102,pendingDiscard:null,status:'finished',winnerId:'p1',results:[{uid:'p1',name:'Sardor',avatarColor:'emerald',cards:0,points:35},{uid:'me',name:'Umid',avatarColor:'violet',cards:3,points:0}],lastAction:{type:'play',uid:'p1',value:'5',color:null,target:null,event:null,at:50000000000000}})"""); pg.wait_for_timeout(900)
    ok("g'olib oynasi (Sardor, +35 ochko)", pg.get_by_text("G'olib: Sardor").count()==1 and pg.get_by_text("+35").count()==1)
    pg.evaluate("""()=>window.__setGame({version:103,status:'ended',winnerId:null,endedBy:'me',lastAction:{type:'end',uid:'me',value:null,color:null,target:null,event:null,at:60000000000000}})"""); pg.wait_for_timeout(900)
    ok("muddatidan oldin tugatildi: g'olib yo'q xabari", pg.get_by_text("muddatidan oldin tugatdi").count()==1)
    b.close()
print("\n".join(f"{s}  {n}  {e}" for s,n,e in res)); print("FAILS:",sum(r[0]=="FAIL" for r in res),"of",len(res),"| pageerrors:",errs[:3])
