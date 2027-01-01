"""Local headless browser smoke test for guided/manual tablet and mobile views."""
import os, subprocess, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from contextlib import contextmanager
ROOT=Path(__file__).parent
@contextmanager
def server():
    p=subprocess.Popen(['python','-m','http.server','8765','--bind','127.0.0.1'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(.4)
        yield 'http://127.0.0.1:8765'
    finally:
        p.terminate();p.wait()
with server() as url,sync_playwright() as pw:
    chromium=os.environ.get('CHROMIUM_PATH')
    b=pw.chromium.launch(**({'executable_path':chromium} if chromium else {}),args=['--no-sandbox'])
    for name,w,h in [('tablet-landscape',1280,800),('phone-portrait',390,844),('phone-landscape',844,390)]:
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
        page=ctx.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url+'/guided.html');page.locator('#agree').click()
        page.locator('#offA').fill('6');page.locator('#offB').fill('1');page.locator('#physicalOff').click();page.locator('#south').click()
        # Deployment: red first, deterministic adjacent lanes.
        for i in range(1,9):
            for side,y in [('B',4),('A',17)]:
                if side=='A' and i==8:continue
                page.locator('#roster [data-id="'+side+str(i)+'"]').click()
                # Transform board-space point to screen using SVG group CTM.
                p=page.locator('#map').evaluate('(svg, pt)=>{let p=svg.createSVGPoint();p.x=(pt.x-.5)*40;p.y=(pt.y-.5)*40;let a=p.matrixTransform(svg.querySelector("g").getScreenCTM());return {x:a.x,y:a.y}}',{'x':i*3,'y':y})
                page.touchscreen.tap(p['x'],p['y'])
        assert 'initiative' in page.locator('#panel h2').inner_text()
        page.locator('#offA').fill('6');page.locator('#offB').fill('1');page.locator('#physicalOff').click();page.locator('#first').click()
        page.locator('#roster [data-id="A1"]').click();page.locator('#activate').click()
        assert '2 AP' in page.locator('#panel .status').inner_text()
        p=page.locator('#map').evaluate('(svg)=>{let p=svg.createSVGPoint();p.x=100;p.y=540;let a=p.matrixTransform(svg.querySelector("g").getScreenCTM());return {x:a.x,y:a.y}}')
        page.touchscreen.tap(p['x'],p['y'])
        assert '1 AP' in page.locator('#panel .status').inner_text()
        page.locator('[data-mode="shoot"]').click();assert page.locator('[data-target="B1"]').count()==1
        page.locator('[data-target="B1"]').click();page.locator('#countInput').fill('4');page.locator('#physCount').click()
        page.locator('#attackInput').fill('4 4 3 1');page.locator('#defenceInput').fill('3 4 2 2');page.locator('#resolve').click()
        assert page.locator('#scoreB').inner_text()=='46'
        assert 'B' in page.locator('#turn').inner_text()
        page.locator('#freeDice').click();page.locator('#freeRoll').click();assert page.locator('#freeResult').inner_text();page.locator('[data-close="diceDialog"]').click()
        page.locator('#plus').click();page.locator('#fit').click()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.evaluate('navigator.serviceWorker.ready');page.wait_for_function('navigator.serviceWorker.controller !== null')
        ctx.set_offline(True);page.reload();assert page.locator('#scoreB').inner_text()=='46'
        page.locator('a[href="./index.html"]').first.click();assert page.locator('.brand').inner_text()=='Dice Battlefield'
        # CPU page is cached and can run without a network connection.
        page.goto(url+'/cpu.html')
        page.locator('#cpuSeed').fill('123');page.locator('#cpuNew').click()
        page.locator('#cpuStep').click();assert page.locator('#cpuSteps').inner_text()=='1'
        page.locator('#cpuPlay').click()
        page.wait_for_function('Number(document.querySelector("#cpuSteps").textContent)>=3')
        page.locator('#cpuPlay').click()
        paused=int(page.locator('#cpuSteps').inner_text());page.wait_for_timeout(850)
        assert int(page.locator('#cpuSteps').inner_text())==paused
        page.reload();assert int(page.locator('#cpuSteps').inner_text())==paused
        assert 'Paused' in page.locator('#cpuStatus').inner_text()
        page.locator('#cpuStep').click();assert int(page.locator('#cpuSteps').inner_text())==paused+1
        # Roster inspection cannot move units or advance the computer.
        saved=page.evaluate('localStorage.getItem("dice-battlefield-c5-cpu-v1")')
        page.locator('#roster [data-id="A1"]').click()
        assert page.evaluate('localStorage.getItem("dice-battlefield-c5-cpu-v1")')==saved
        if name=='tablet-landscape':
            page.locator('#cpuSpeed').select_option('0');page.locator('#cpuPlay').click()
            page.wait_for_function('document.querySelector("#cpuPlay").disabled && /wins|Draw/.test(document.querySelector("#cpuStatus").textContent)',timeout=30000)
            import json
            result=page.evaluate('JSON.parse(localStorage.getItem("dice-battlefield-c5-cpu-v1"))')
            expected=json.loads(subprocess.check_output(['node','-e','console.log(JSON.stringify(require("./cpu-policy.js").simulate(123)))'],cwd=ROOT,text=True))
            assert result['game']==expected['state'] and result['steps']==expected['steps']
            assert result['events']==expected['events']
            assert page.locator('#cpuStep').is_disabled()
        page.locator('#logBtn').click();assert page.locator('#logText').inner_text();page.locator('[data-close="logDialog"]').click()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.goto(url+'/guided.html');assert page.locator('#scoreB').inner_text()=='46'
        assert not errors,errors
        print(name,'PASS (guided, CPU, offline, save isolation)')
        ctx.close()
    b.close()
