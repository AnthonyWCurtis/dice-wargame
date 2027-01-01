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
        page.goto(url+'/');assert page.locator('h1').inner_text()=='Dice Battlefield'
        assert page.locator('#continueGame').is_disabled()
        assert page.locator('#unitLegend .troop-icon svg path').count()==7
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('#armyBuilder').click();assert page.locator('#setupRows .troop-icon svg path').count()==6
        page.locator('#setupStart').click()
        page.locator('#reference').click();assert page.locator('#referenceUnits .troop-icon').count()==7;page.locator('#closeRules').click()
        page.locator('#newGame').click();page.get_by_role('link',name='Player vs Player',exact=False).click()
        page.locator('#agree').click()
        page.locator('#setupPresetBoth').click();page.locator('#setupStart').click()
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
        page.locator('a[href="./index.html"]').first.click();assert page.locator('h1').inner_text()=='Dice Battlefield'
        page.locator('#continueGame').click();page.get_by_role('link',name='Player vs Player',exact=False).click()
        assert page.locator('#scoreB').inner_text()=='46'
        page.goto(url+'/manual.html');assert page.locator('.brand').inner_text()=='Dice Battlefield'
        assert page.locator('#roster .troop-icon').count()==15
        # CPU page is cached and can run without a network connection.
        page.goto(url+'/cpu.html')
        page.locator('#setupPresetBoth').click();page.locator('#setupStart').click()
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
        # Player vs CPU: choose either army, physical deployment roll, alternating CPU placement.
        page.goto(url+'/versus.html')
        page.locator('#setupPresetBoth').click();page.locator('#setupStart').click()
        page.locator('#humanB').click();assert 'You B' in page.locator('#turn').inner_text()
        page.locator('#humanA').click();assert 'You A' in page.locator('#turn').inner_text()
        for _ in range(12):
            page.locator('#vsRoll').fill('6');page.locator('#vsEnterOff').click()
            if page.locator('#south').count():break
        page.locator('#south').click()
        for i in range(1,8):
            page.wait_for_function('document.querySelector("#panel h2")?.textContent==="Deploy A"')
            page.locator('#roster [data-id="A'+str(i)+'"]').click()
            p=page.locator('#map').evaluate('(svg, pt)=>{let p=svg.createSVGPoint();p.x=(pt.x-.5)*40;p.y=(pt.y-.5)*40;let a=p.matrixTransform(svg.querySelector("g").getScreenCTM());return {x:a.x,y:a.y}}',{'x':i*3,'y':17})
            page.touchscreen.tap(p['x'],p['y'])
        page.locator('#vsRoll').wait_for()
        for _ in range(12):
            page.locator('#vsRoll').fill('6');page.locator('#vsEnterOff').click()
            if page.locator('#first').count():break
        page.locator('#first').click()
        page.locator('#roster [data-id="A1"]').click();page.locator('#activate').click()
        p=page.locator('#map').evaluate('(svg)=>{let p=svg.createSVGPoint();p.x=100;p.y=540;let a=p.matrixTransform(svg.querySelector("g").getScreenCTM());return {x:a.x,y:a.y}}')
        page.touchscreen.tap(p['x'],p['y']);assert '1 AP' in page.locator('#panel .status').first.inner_text()
        page.locator('#end').click();page.wait_for_function('document.querySelector("#panel h2")?.textContent==="CPU turn"')
        page.wait_for_function('document.querySelector("#panel h2")?.textContent==="Activate A" || document.querySelector("#vsOpposedInput")',timeout=15000)
        # Isolated combat fixtures for both directions of opposed dice.
        import json
        fixture_js="""const R=require('./rules-engine.js'),V=require('./versus-controller.js');let p=V.create('A',77),s=R.chooseZone(R.rollOff(p.game,6,1),'B');while(s.phase==='deployment'){const u=s.units.find(u=>R.side(u)===s.turn&&!R.placed(u));s=R.deploy(s,u.id,Number(u.id.slice(1))*3,s.turn==='A'?17:4,s.turn==='A'?0:2)}const first=process.argv[1];s=R.chooseFirst(R.rollOff(s,6,1),first);Object.assign(R.unit(s,'A1'),{x:2,y:12});Object.assign(R.unit(s,'B1'),{x:2,y:4});p.game=R.activate(s,first+'1');console.log(JSON.stringify(p));"""
        def put_fixture(first):
            data=json.loads(subprocess.check_output(['node','-e',fixture_js,first],cwd=ROOT,text=True))
            page.evaluate('(data)=>localStorage.setItem("dice-battlefield-c5-versus-v1",JSON.stringify(data))',data)
            page.reload()
        put_fixture('A')
        page.locator('[data-mode="shoot"]').click();page.locator('[data-target="B1"]').click()
        page.locator('#vsCountInput').fill('4');page.locator('#vsEnterCount').click()
        draft=page.evaluate('JSON.parse(localStorage.getItem("dice-battlefield-c5-versus-v1")).draft')
        assert draft['cpuSide']=='defence' and len(draft['cpuRolls'])==4
        page.reload();assert page.evaluate('JSON.parse(localStorage.getItem("dice-battlefield-c5-versus-v1")).draft')==draft
        page.locator('#vsOpposedInput').fill('5 4 3 1');page.locator('#vsEnterOpposed').click()
        assert page.evaluate('JSON.parse(localStorage.getItem("dice-battlefield-c5-versus-v1")).draft')==draft
        page.locator('#vsOpposedInput').fill('4 4 3 1');page.locator('#vsEnterOpposed').click()
        assert int(page.locator('#scoreB').inner_text())==48-sum(a>d for a,d in zip([4,4,3,1],draft['cpuRolls']))
        put_fixture('B')
        page.locator('#vsOpposedInput').wait_for(timeout=15000)
        draft=page.evaluate('JSON.parse(localStorage.getItem("dice-battlefield-c5-versus-v1")).draft')
        assert draft['cpuSide']=='attack';page.locator('#vsOpposedInput').fill(' '.join(['4']*draft['count']));page.locator('#vsEnterOpposed').click()
        assert page.locator('#scoreA').inner_text()=='48'
        page.locator('#logBtn').click();assert page.locator('#logText').inner_text();page.locator('[data-close="logDialog"]').click()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.goto(url+'/guided.html');assert page.locator('#scoreB').inner_text()=='46'
        # Custom army builder, composition guard, saved list and dynamic offline state.
        page.locator('#reset').click()
        page.locator('#setupBudget').fill('24')
        page.locator('#setupA').click();page.locator('#setupClear').click()
        page.locator('[aria-label="Add D20"]').click()
        assert page.locator('#setupStart').is_disabled()
        assert 'Mainstay' in page.locator('#setupStats .setup-error').inner_text()
        page.locator('#setupRandom').click()
        assert '24/24 strength' in page.locator('#setupStats').inner_text()
        page.locator('#setupName').fill('Test army');page.locator('#setupSave').click()
        assert 'Army saved' in page.locator('#setupMessage').inner_text()
        page.locator('#setupClear').click();page.locator('#setupSaved').select_option('0');page.locator('#setupLoad').click()
        assert '24/24 strength' in page.locator('#setupStats').inner_text()
        page.locator('#setupRandomBoth').click();page.locator('#setupStart').click()
        assert page.locator('#maxA').inner_text()=='24' and page.locator('#maxB').inner_text()=='24'
        assert page.locator('#roster [data-id]').count()<=12
        page.reload();assert page.locator('#maxA').inner_text()=='24'
        assert not page.locator('#armySetup').evaluate('(d)=>d.open')
        # CPU-v-CPU new battle rerolls both compositions; original replay still works.
        page.goto(url+'/cpu.html');page.locator('#reset').click()
        page.locator('#setupBudget').fill('24');page.locator('#setupRandomBoth').click();page.locator('#setupStart').click()
        assert page.locator('#maxA').inner_text()=='24'
        page.locator('#reset').click();page.locator('#setupStart').click()
        assert page.locator('#maxB').inner_text()=='24'
        page.goto(url+'/versus.html');page.locator('#reset').click()
        page.locator('#setupHuman').select_option('A');page.locator('#setupBudget').fill('24')
        page.locator('#setupA').click();page.locator('#setupClear').click()
        page.locator('[aria-label="Add D4"]').click();page.locator('[aria-label="Add D6"]').click()
        assert page.locator('#setupStart').is_enabled()
        page.locator('#setupStart').click()
        assert page.locator('#maxA').inner_text()=='10' and page.locator('#maxB').inner_text()=='10'
        # New game opens setup without erasing a saved battle until Start is pressed.
        page.goto(url+'/');page.locator('#newGame').click();page.get_by_role('link',name='Player vs Player',exact=False).click()
        assert page.locator('#armySetup').evaluate('(d)=>d.open')
        page.locator('#setupCancel').click();assert page.locator('#maxA').inner_text()=='24'
        assert page.locator('#roster .troop-icon svg path').count()>0
        assert not errors,errors
        print(name,'PASS (guided, CPU, Player vs CPU, offline, save isolation)')
        ctx.close()
    b.close()
