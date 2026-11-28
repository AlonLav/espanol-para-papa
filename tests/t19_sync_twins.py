from helpers import *
import json, tempfile
fails=[]
def check(n,c,i=''):
    print(('PASS ' if c else 'FAIL ')+n, '' if c else i, flush=True)
    if not c: fails.append(n)
with sync_playwright() as p:
    A=Session(p); B=Session(p, width=390, height=844); pa=A.page; pb=B.page; A.open(); B.open()
    for pg,es,he in ((pa,'Buenas noches a todos','לילה טוב לכולם'),(pb,'Hasta luego amigos','להתראות חברים')):
        pg.evaluate("() => { S.profile.onboarded=true; save(true); }")
        pg.evaluate("([es,he]) => saveMine(es, he, 'התרגומים שלי')", [es,he])
        pg.evaluate("() => { const L=LESSONS[0]; makeHomework(L, []); S.hw[0].tasks[0].done = true; save(true); }")
    pb.evaluate("() => { S.hw[0].tasks[1].done = true; save(true); }")
    pa.evaluate("go('/sync')"); pa.wait_for_timeout(200)
    with pa.expect_download() as dl: pa.click('button:has-text("שלח ל")')
    fa=tempfile.mkdtemp()+'/a.json'; dl.value.save_as(fa)
    pb.evaluate("go('/sync')"); pb.wait_for_timeout(200); pb.set_input_files('input[type=file]', fa); pb.wait_for_timeout(300)
    r = pb.evaluate("() => ({c: S.custom.filter(c=>c.title==='התרגומים שלי').map(c=>c.items.length), hw: S.hw.filter(w=>w.lesson===LESSONS[0].id).map(w=>w.tasks.filter(t=>t.done).length)})")
    check('same-title topics joined (one topic, 2 phrases)', r['c']==[2], r)
    check('homework not duplicated, best kept', r['hw']==[2], r)
    pb.evaluate("go('/homework')"); pb.wait_for_timeout(200); pb.evaluate("go('/mine')"); pb.wait_for_timeout(200)
    check('no errors', not (A.errors+B.errors), A.errors+B.errors)
    A.close(); B.close()
print('FAILS:', fails)
