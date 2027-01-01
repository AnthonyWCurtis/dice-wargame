'use strict';
const R=DiceRules,Armies=DiceArmies,Icons=DiceIcons,$=id=>document.getElementById(id),map=$('map'),board=$('board'),isCPU=document.body.dataset.mode==='cpu',isVersus=document.body.dataset.mode==='versus',V=window.DiceVersus,key=isVersus?'dice-battlefield-c5-versus-v1':isCPU?'dice-battlefield-c5-cpu-v1':'dice-battlefield-c5-guided-v1';
let requestNew=new URLSearchParams(location.search).has('new');let hasSave=false,s=R.create(), selected=null,mode='move',facing=0, rollDraft={};let zoom=1,pan={x:0,y:0},w=0,h=0,fit=1,gesture=null,pointers=new Map();
const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];let pv=isVersus?V.create('A',freshSeed()):null,vsTimer=null;if(pv)s=pv.game;
let cpuSeed=12345,cpuRng=cpuSeed,cpuSteps=0,cpuEvents=[],cpuRunning=false,cpuTimer=null,cpuSpeed=600,cpuVisual=null;
try{const record=JSON.parse(localStorage.getItem(key)),saved=(isCPU||isVersus)?record?.game:record;if(Armies.validGame(saved)){s=saved;hasSave=true;if(isVersus){if(!['A','B'].includes(record.human)||!Array.isArray(record.events)||!Number.isInteger(record.rng))throw Error('Invalid versus save');pv=record}else if(isCPU){cpuSeed=record.seed>>>0;cpuRng=record.rng>>>0;cpuSteps=record.steps||0;cpuEvents=Array.isArray(record.events)?record.events:[];cpuVisual=record.visual||null}}}catch{hasSave=false;if(isVersus){pv=V.create('A',freshSeed());s=pv.game}}
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(id,t,cls='')=>'<button id="'+id+'" class="'+cls+'">'+t+'</button>';
const profile=u=>R.profiles[u.die];const chosen=()=>s.units.find(u=>u.id===selected);
const alive=t=>s.units.filter(u=>R.side(u)===t).reduce((n,u)=>n+u.hp,0);
function save(){try{localStorage.setItem(key,JSON.stringify(isVersus?pv:isCPU?{game:s,seed:cpuSeed,rng:cpuRng,steps:cpuSteps,events:cpuEvents,visual:cpuVisual}:s));$('saved').textContent='Saved on this device';hasSave=true}catch{$('saved').textContent='Local save unavailable'}}
function hint(t){$('hint').textContent=t}
function commit(fn){try{s=fn();rollDraft={};if(s.active)selected=s.active;else if(s.phase==='battle')selected=null;save();render()}catch(e){hint(e.message)}}
function select(id){if(isCPU||(isVersus&&V.role(pv)==='cpu')){selected=id;render();return}if(s.pending)return;const u=R.unit(s,id);if(s.active&&id!==s.active){const a=R.legalActions(s).find(a=>a.type===mode&&a.target===id);if(a&&mode!=='charge')perform(a);else hint('Finish the active unit or select a highlighted target.');return}selected=id;facing=u.f;render()}
function render(){ $('scoreA').textContent=alive('A');$('scoreB').textContent=alive('B');$('maxA').textContent=s.starting.A;$('maxB').textContent=s.starting.B;$('round').textContent=s.round?'R'+s.round:'';$('turn').textContent=s.phase==='finished'?'Winner: '+s.winner:s.phase==='battle'?'Round '+s.round+' · '+s.turn+' · '+(s.active?s.active+' · '+s.ap+' AP':'select unit'):s.phase==='deployment'?'Deployment · '+s.turn:'Setup / initiative';
$('roster').innerHTML=s.units.map(u=>'<button class="unit '+(R.side(u)==='A'?'blue':'red')+(selected===u.id?' selected':'')+(s.active===u.id?' active-unit':'')+(s.done.includes(u.id)||!u.hp?' done':'')+'" data-id="'+u.id+'">'+Icons.badge(u.die)+'<span><strong>'+u.id+'</strong> · '+profile(u).name+'<small>'+(!u.hp?'Destroyed':s.done.includes(u.id)?'Activated':R.placed(u)?'X'+u.x+' Y'+u.y:'Undeployed')+'</small></span><b>'+u.hp+'</b></button>').join('');
let html=''; const u=chosen(), a=R.legalActions(s);
if(isCPU){renderCPU();draw();return}
if(isVersus&&renderVersusSpecial()){draw();return}
if(s.phase==='deployment-roll'||s.phase==='initiative-roll'){
 html='<h2>'+(s.phase==='deployment-roll'?'Deployment roll':'Round '+s.round+' initiative')+'</h2><p>Roll one D6 for each army. Reroll ties.</p>'+btn('digitalOff','Roll both D6','primary')+'<div class="row"><label>Blue D6<input id="offA" type="number" inputmode="numeric" min="1" max="6"></label><label>Red D6<input id="offB" type="number" inputmode="numeric" min="1" max="6"></label></div>'+btn('physicalOff','Enter physical rolls')+(s.log.length?'<p>'+esc(s.log.at(-1))+'</p>':'');
}else if(s.phase==='deployment-choice'){html='<h2>'+s.winner+' won deployment</h2><p>Choose that army’s deployment zone; opponent places first.</p><div class="buttons">'+btn('north','North')+btn('south','South')+'</div>'}
else if(s.phase==='initiative-choice'){html='<h2>'+s.winner+' won initiative</h2><p>Choose which army activates first.</p><div class="buttons">'+btn('first','Go first')+btn('second','Go second')+'</div>'}
else if(s.phase==='deployment'){html='<h2>Deploy '+s.turn+'</h2><p>Select an undeployed '+s.turn+' unit, choose facing and tap a legal square.</p>';if(u&&R.side(u)===s.turn&&!R.placed(u)){html+='<strong>'+u.id+' · '+profile(u).name+'</strong><div class="buttons">'+['North','East','South','West'].map((t,i)=>'<button data-face="'+i+'" class="'+(facing===i?'active':'')+'">'+t+'</button>').join('')+'</div>'}}
else if(s.phase==='finished'){html='<h2>Battle complete</h2><p class="status">'+(s.winner==='draw'?'Draw':isVersus?(s.winner===pv.human?'You win!':'CPU wins'):s.winner+' wins')+' · Blue '+alive('A')+'/'+s.starting.A+', Red '+alive('B')+'/'+s.starting.B+'</p>'}
else if(s.pending){const p=s.pending;html='<h2>'+p.attacker+' → '+p.target+'</h2><p>'+p.type+' · D'+p.quantity+' generation · D'+p.attack+' attack vs D'+p.defence+' defence</p>';
 if(p.count===null){html+='<p>Attack quantity is capped at '+p.cap+' strength.</p>'+btn('digCount','Roll D'+p.quantity,'primary')+'<label>Physical D'+p.quantity+'<input id="countInput" type="number" inputmode="numeric" min="1" max="'+p.quantity+'"></label>'+btn('physCount','Confirm quantity')}
 else {html+='<p>'+p.rolled+' rolled → '+p.count+' opposed attacks. Defender wins ties.</p><div class="buttons">'+btn('rollAttack','Roll attack D'+p.attack)+btn('rollDefence','Roll defence D'+p.defence)+'</div><label>Attack rolls (space-separated)<input id="attackInput" inputmode="text" placeholder="'+p.count+' dice"></label><label>Defence rolls (space-separated)<input id="defenceInput" inputmode="text" placeholder="'+p.count+' dice"></label>'+btn('resolve','Resolve damage','primary')+'<p>Digital rolls fill the fields; physical rolls may be entered instead.</p>'}
}else if(s.active){const v=R.unit(s,s.active),p=profile(v);html='<h2>'+v.id+' · '+p.name+'</h2><p class="status">'+s.ap+' AP · '+v.hp+'/'+v.die+' strength</p><p>Move '+p.move+' BL · Melee D'+p.melee+' · Defence D'+p.defence+(p.range?' · Shoot '+p.range+' BL':'')+'</p><div class="buttons">'+['move','charge','shoot','fight','disengage','pivot'].map(t=>'<button data-mode="'+t+'" class="'+(mode===t?'active':'')+'" '+(!a.some(q=>q.type===t)&&t!=='shoot'?'disabled':'')+'>'+t[0].toUpperCase()+t.slice(1)+'</button>').join('')+'</div>';if(mode==='pivot')html+='<div class="buttons">'+['North','East','South','West'].map((t,i)=>'<button data-pivot="'+i+'" '+(!a.some(q=>q.type==='pivot'&&q.f===i)?'disabled':'')+'>'+t+'</button>').join('')+'</div>';if(['shoot','fight','charge'].includes(mode))html+=a.filter(q=>q.type===mode).map(q=>'<button data-target="'+q.target+'">'+q.target+(q.x?' · X'+q.x+' Y'+q.y:'')+'</button>').join('')||'<p>No legal targets.</p>';html+=btn('end','End activation');
}else{html='<h2>Activate '+s.turn+'</h2><p>Choose a living, unactivated unit from your army.</p>';if(u){html+='<strong>'+u.id+' · '+profile(u).name+'</strong><p>Strength '+u.hp+'/'+u.die+'</p>';if(R.canActivate(s,u))html+=btn('activate','Activate '+u.id,'primary')}}
if(isVersus&&pv.events.length)html+='<p class="status">'+esc(pv.events.at(-1))+'</p>';
$('panel').innerHTML=html;hint(s.pending?'Resolve the pending combat before continuing':s.active?'Choose an action, then tap a highlighted square or target.':s.phase==='deployment'?'Choose unit and place in highlighted zone.':'Choose the next action in the controls.');draw()}
function bind(id,fn){const b=$(id);if(b)b.onclick=fn}
// Delegation keeps controls working after each state transition.
$('panel').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const id=b.id;const winner=s.winner;if(isCPU){cpuControl(id);return}if(isVersus){vsControl(b);return}
 if(b.dataset.face!==undefined){facing=+b.dataset.face;render();return}
 if(b.dataset.mode){mode=b.dataset.mode;render();return}
 if(b.dataset.pivot!==undefined){commit(()=>R.action(s,{type:'pivot',f:+b.dataset.pivot}));return}
 if(b.dataset.target){const a=R.legalActions(s).find(a=>a.type===mode&&a.target===b.dataset.target);if(a)commit(()=>R.action(s,a));return}
 const actions={digitalOff:()=>commit(()=>R.rollOff(s,R.roll(6),R.roll(6))),physicalOff:()=>commit(()=>R.rollOff(s,+$('offA').value,+$('offB').value)),north:()=>commit(()=>R.chooseZone(s,winner)),south:()=>commit(()=>R.chooseZone(s,winner==='A'?'B':'A')),first:()=>commit(()=>R.chooseFirst(s,winner)),second:()=>commit(()=>R.chooseFirst(s,winner==='A'?'B':'A')),activate:()=>{mode='move';commit(()=>R.activate(s,selected))},end:()=>commit(()=>R.end(s)),digCount:()=>commit(()=>R.count(s,R.roll(s.pending.quantity))),physCount:()=>commit(()=>R.count(s,+$('countInput').value)),rollAttack:()=>{$('attackInput').value=Array.from({length:s.pending.count},()=>R.roll(s.pending.attack)).join(' ');b.disabled=true},rollDefence:()=>{$('defenceInput').value=Array.from({length:s.pending.count},()=>R.roll(s.pending.defence)).join(' ');b.disabled=true},resolve:()=>{const parse=v=>v.trim()?v.trim().split(/[\s,]+/).map(Number):[];commit(()=>R.resolve(s,parse($('attackInput').value),parse($('defenceInput').value)))}};
 actions[id]?.()};
$('roster').onclick=e=>{const b=e.target.closest('[data-id]');if(b)select(b.dataset.id)};
function geometry(){const z=fit*zoom;return {z,x:(w-1200*z)/2+pan.x,y:(h-800*z)/2+pan.y}}
function draw(){if(!w||!h)return;const {z,x,y}=geometry();map.setAttribute('viewBox','0 0 '+w+' '+h);let out='<defs><pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#a5b99c" stroke-opacity=".5" stroke-width="1"/></pattern></defs><g transform="translate('+x+' '+y+') scale('+z+')"><rect width="1200" height="800" fill="#485943"/><rect width="1200" height="160" fill="'+(s.north==='A'?'#304d70':'#73443e')+'"/><rect y="640" width="1200" height="160" fill="'+(s.north==='A'?'#73443e':'#304d70')+'"/><rect width="1200" height="800" fill="url(#g)"/>';
 const rect=(x,y,col,op=.65)=>'<rect x="'+((x-1)*40+1)+'" y="'+((y-1)*40+1)+'" width="38" height="38" fill="'+col+'" opacity="'+op+'" pointer-events="none"/>';
 let u=chosen();const acts=R.legalActions(s);
 if(s.phase==='deployment'&&u&&!R.placed(u)&&R.side(u)===s.turn){for(let x=1;x<=30;x++)for(let y=1;y<=20;y++)if((s.turn===s.north?y<=4:y>=17)&&!R.live(s).some(v=>v.x===x&&v.y===y))out+=rect(x,y,'#85d9a3',.42)}
 if(s.active&&!s.pending){u=R.unit(s,s.active);if(mode==='shoot'&&profile(u).range&&!s.shot&&!R.contacts(s,u).length){const f=[[0,-1],[1,0],[0,1],[-1,0]][u.f];for(let x=1;x<=30;x++)for(let y=1;y<=20;y++){let dx=x-u.x,dy=y-u.y;if((dx||dy)&&dx*f[0]+dy*f[1]>=Math.abs(dx*f[1]-dy*f[0])&&R.edgeRange(u,{x,y})<=profile(u).range)out+=rect(x,y,'#efb665',.29)}}
 for(const a of acts.filter(q=>q.type===mode)){const v=a.target&&R.unit(s,a.target);if(a.x)out+=rect(a.x,a.y,mode==='charge'?'#f68074':'#7dd7a0');if(v)out+=rect(v.x,v.y,'#ffcf72',.9)}}
 if((isCPU&&cpuVisual)||(isVersus&&pv.visual)){const vis=isVersus?pv.visual:cpuVisual,a=vis.from,b=vis.to;if(a&&b&&(a.x!==b.x||a.y!==b.y))out+='<line x1="'+((a.x-.5)*40)+'" y1="'+((a.y-.5)*40)+'" x2="'+((b.x-.5)*40)+'" y2="'+((b.y-.5)*40)+'" stroke="#ffdf8d" stroke-width="5" stroke-dasharray="10 5" opacity=".9" pointer-events="none"/>';if(b)out+='<circle cx="'+((b.x-.5)*40)+'" cy="'+((b.y-.5)*40)+'" r="24" fill="none" stroke="#ffdf8d" stroke-width="3" pointer-events="none"/>'}
 for(let x=1;x<=30;x++)out+='<text x="'+((x-.5)*40)+'" y="-6" text-anchor="middle" fill="#c1d1c4" font-size="15">'+x+'</text>';
 for(let y=1;y<=20;y++)out+='<text x="-6" y="'+((y-.5)*40+5)+'" text-anchor="end" fill="#c1d1c4" font-size="15">'+y+'</text>';
 for(const v of R.live(s).filter(R.placed)){const active=s.active===v.id,sel=selected===v.id;const target=acts.some(a=>a.type===mode&&a.target===v.id);out+='<g data-id="'+v.id+'" transform="translate('+((v.x-.5)*40)+' '+((v.y-.5)*40)+')"><rect x="-18" y="-18" width="36" height="36" rx="4" fill="'+Icons.color(v.die)+'" stroke="'+(target?'#ffdb62':active?'#7ee3ac':sel?'#fff3af':R.side(v)==='A'?'#74b9ff':'#ff8e7d')+'" stroke-width="'+(target||active||sel?3:2.5)+'" opacity="'+(s.done.includes(v.id)?.65:1)+'"/><path transform="rotate('+v.f*90+')" d="M-9 -12L0 -20L9 -12Z" fill="'+(R.side(v)==='A'?'#74b9ff':'#ff8e7d')+'" pointer-events="none"/>'+Icons.token(v.die)+'<text x="8" y="-5" fill="white" font-size="9" font-weight="bold" text-anchor="middle" pointer-events="none">'+v.id+'</text><text y="14" fill="white" font-size="18" font-weight="bold" text-anchor="middle" pointer-events="none">'+v.hp+'</text></g>'}
 map.innerHTML=out+'</g>'}
function local(e){const r=board.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
function cell(p){const o=geometry();return {x:Math.floor((p.x-o.x)/o.z/40)+1,y:Math.floor((p.y-o.y)/o.z/40)+1}}
function mapTap(p,id){if(isCPU||(isVersus&&!['human-deploy','human-activate','human-action'].includes(V.role(pv)))){if(id)select(id);return}const c=cell(p);if(s.phase==='deployment'&&chosen()&&!R.placed(chosen())&&!id){deploySelected(c);return}
 if(s.active){const a=R.legalActions(s).find(a=>a.type===mode&&(id&&a.target===id&&mode!=='charge'||a.x===c.x&&a.y===c.y));if(a){perform(a);return}}
 if(id)select(id);else hint('Choose a highlighted legal destination.')}
function zoomAt(next,p){const old=geometry(),wx=(p.x-old.x)/old.z,wy=(p.y-old.y)/old.z;zoom=Math.max(.8,Math.min(5,next));const z=fit*zoom;pan={x:p.x-(w-1200*z)/2-wx*z,y:p.y-(h-800*z)/2-wy*z};draw()}
board.onpointerdown=e=>{e.preventDefault();board.setPointerCapture(e.pointerId);const p=local(e);pointers.set(e.pointerId,p);if(pointers.size===2){const [a,b]=[...pointers.values()];gesture={pinch:true,d:Math.hypot(a.x-b.x,a.y-b.y),zoom,mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};return}if(pointers.size===1)gesture={id:e.target.closest('[data-id]')?.dataset.id,start:p,pan:{...pan},moved:false,pointer:e.pointerId}};
board.onpointermove=e=>{if(!pointers.has(e.pointerId))return;const p=local(e);pointers.set(e.pointerId,p);if(gesture?.pinch&&pointers.size===2){const [a,b]=[...pointers.values()],mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};pan.x+=mid.x-gesture.mid.x;pan.y+=mid.y-gesture.mid.y;zoomAt(gesture.zoom*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,gesture.d),mid);gesture.mid=mid;return}if(!gesture||gesture.pinch||gesture.pointer!==e.pointerId)return;const dx=p.x-gesture.start.x,dy=p.y-gesture.start.y;if(Math.hypot(dx,dy)>5)gesture.moved=true;if(gesture.moved&&!gesture.id){pan={x:gesture.pan.x+dx,y:gesture.pan.y+dy};draw()}};
function finish(e,cancel){const p=local(e);pointers.delete(e.pointerId);if(!gesture)return;if(gesture.pinch){if(!pointers.size)gesture=null;return}const g=gesture;gesture=null;if(cancel)return;if(g.moved&&g.id===s.active&&['move','charge','disengage'].includes(mode))mapTap(p,null);else if(!g.moved)mapTap(p,g.id)}
board.onpointerup=e=>finish(e,false);board.onpointercancel=e=>finish(e,true);board.addEventListener('wheel',e=>{e.preventDefault();zoomAt(zoom*Math.exp(-e.deltaY*.002),local(e))},{passive:false});
bind('minus',()=>zoomAt(zoom/1.3,{x:w/2,y:h/2}));bind('plus',()=>zoomAt(zoom*1.3,{x:w/2,y:h/2}));bind('fit',()=>{zoom=1;pan={x:0,y:0};draw()});
new ResizeObserver(()=>{w=board.clientWidth;h=board.clientHeight;fit=Math.max(.05,Math.min((w-36)/1200,(h-36)/800));draw()}).observe(board);
bind('reset',()=>openSetup());
bind('logBtn',()=>{if(isVersus)clearTimeout(vsTimer);if(isCPU){cpuStop();render()}$('logText').textContent=(isVersus?pv.events:isCPU?cpuEvents:s.log).join('\n')||'No actions yet.';$('logDialog').showModal()});
bind('freeDice',()=>{if(isVersus)clearTimeout(vsTimer);$('diceDialog').showModal()});bind('freeRoll',()=>{const n=+$('diceQty').value;if(!Number.isInteger(n)||n<1||n>20){$('freeResult').textContent='Choose 1–20 dice';return}$('freeResult').textContent=Array.from({length:n},()=>R.roll(+$('diceSides').value)).join(' · ')});
bind('concede',()=>{if(s.phase==='finished')return;if(isVersus){if(confirm('Concede your army and end this battle?'))vsUpdate(V.concede(pv));return}const t=prompt('Which army concedes? Enter A or B');if(t==='A'||t==='B')if(confirm(t+' concedes the battle?'))commit(()=>R.concede(s,t))});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{$(b.dataset.close).close();if(isVersus)vsSchedule()});
bind('agree',()=>{try{localStorage.setItem('dice-grid-preview-accepted','1')}catch{}$('notice').close();if(!hasSave||requestNew)openSetup();else if(isVersus)vsSchedule()});$('notice').addEventListener('cancel',e=>e.preventDefault());
try{if(!localStorage.getItem('dice-grid-preview-accepted'))$('notice').showModal()}catch{$('notice').showModal()}
function perform(a){if(isVersus)vsHuman({type:'action',action:a});else commit(()=>R.action(s,a))}
function deploySelected(c){if(isVersus)vsHuman({type:'deploy',id:selected,x:c.x,y:c.y,f:facing});else commit(()=>R.deploy(s,selected,c.x,c.y,facing))}
function vsUpdate(next){pv=next;s=pv.game;if(s.active)selected=s.active;else if(s.phase==='battle')selected=null;if(V.role(pv)==='cpu'&&s.active&&!s.pending){const c=DiceCPU.chooseAction(s);mode=c?.a.type||'move'}save();render();vsSchedule()}
function vsHuman(command){try{vsUpdate(V.human(pv,command))}catch(e){hint(e.message)}}
function vsSchedule(){clearTimeout(vsTimer);vsTimer=null;if(!isVersus||pv.paused||V.role(pv)!=='cpu'||document.querySelector('dialog[open]'))return;vsTimer=setTimeout(()=>{try{vsUpdate(V.cpuStep(pv))}catch(e){pv.paused=true;save();render();hint('CPU stopped: '+e.message)}},350)}
function renderVersusSpecial(){
 const r=V.role(pv),latest=esc(pv.events.at(-1)||'Choose your army.');
 $('turn').textContent+=' · You '+pv.human;
 let html='';
 if(r==='cpu'){html='<h2>CPU turn</h2><p class="status">'+(pv.paused?'Paused':'Thinking…')+'</p><p>'+latest+'</p>'+btn('vsPause',pv.paused?'Resume CPU':'Pause CPU')+'<p>The CPU uses the same C5 engine. You retain your own defence rolls.</p>'}
 else if(r==='human-rolloff'){html='<h2>'+(s.phase==='deployment-roll'?'Deployment roll':'Round '+s.round+' initiative')+'</h2>';
 if(s.phase==='deployment-roll'&&!s.log.length)html+='<p>Choose your army:</p><div class="buttons">'+btn('humanA','Blue A',pv.human==='A'?'active':'')+btn('humanB','Red B',pv.human==='B'?'active':'')+'</div>';
 html+='<p>You roll D6; the CPU rolls its own D6 automatically. Reroll ties.</p>'+btn('vsRollOff','Roll your D6','primary')+'<label>Physical D6<input id="vsRoll" type="number" inputmode="numeric" min="1" max="6"></label>'+btn('vsEnterOff','Submit your roll')+'<p>'+latest+'</p>'}
 else if(r==='human-count'){const q=s.pending;html='<h2>'+q.attacker+' → '+q.target+'</h2><p>Roll D'+q.quantity+' for quantity, capped at '+q.cap+' remaining strength.</p>'+btn('vsCount','Roll your D'+q.quantity,'primary')+'<label>Physical D'+q.quantity+'<input id="vsCountInput" type="number" inputmode="numeric" min="1" max="'+q.quantity+'"></label>'+btn('vsEnterCount','Submit quantity')}
 else if(r==='human-attack'||r==='human-defence'){const q=s.pending,d=pv.draft,attack=r==='human-attack',die=attack?q.attack:q.defence;html='<h2>'+q.attacker+' → '+q.target+'</h2><p>'+q.count+' opposed attacks · ties defend</p><p class="status">CPU '+d.cpuSide+' D'+d.cpuDie+': '+d.cpuRolls.join(' · ')+'</p><p>Roll your '+(attack?'attack':'defence')+' dice.</p>'+btn('vsOpposed','Roll '+q.count+' × D'+die,'primary')+'<label>Physical rolls (space-separated)<input id="vsOpposedInput" inputmode="text" placeholder="'+q.count+' × D'+die+'"></label>'+btn('vsEnterOpposed','Resolve damage')}
 if(!html)return false;
 $('panel').innerHTML=html;hint(pv.events.at(-1)||'Choose your army.');return true;
}
function vsControl(b){
 const id=b.id,r=V.role(pv);
 if(id==='vsPause'&&r==='cpu'){pv.paused=!pv.paused;save();render();vsSchedule();return}
 if(id==='humanA'||id==='humanB'){try{vsUpdate(V.chooseHuman(pv,id==='humanA'?'A':'B'))}catch(e){hint(e.message)}return}
 if(b.dataset.face!==undefined&&r==='human-deploy'){facing=+b.dataset.face;render();return}
 if(b.dataset.mode&&r==='human-action'){mode=b.dataset.mode;render();return}
 if(b.dataset.pivot!==undefined&&r==='human-action'){perform({type:'pivot',f:+b.dataset.pivot});return}
 if(b.dataset.target&&r==='human-action'){const a=R.legalActions(s).find(a=>a.type===mode&&a.target===b.dataset.target);if(a)perform(a);return}
 const win=s.winner,parse=v=>v.trim()?v.trim().split(/[\s,]+/).map(Number):[];
 const commands={vsRollOff:()=>({type:'rolloff',digital:true}),vsEnterOff:()=>({type:'rolloff',roll:+$('vsRoll').value}),north:()=>({type:'zone',north:win}),south:()=>({type:'zone',north:win==='A'?'B':'A'}),first:()=>({type:'first',first:win}),second:()=>({type:'first',first:win==='A'?'B':'A'}),activate:()=>{mode='move';return{type:'activate',id:selected}},end:()=>({type:'end'}),vsCount:()=>({type:'count',digital:true}),vsEnterCount:()=>({type:'count',roll:+$('vsCountInput').value}),vsOpposed:()=>({type:'opposed',digital:true}),vsEnterOpposed:()=>({type:'opposed',rolls:parse($('vsOpposedInput').value)})};
 if(commands[id])vsHuman(commands[id]());
}
function renderCPU(){
 const finished=s.phase==='finished',u=chosen(),latest=cpuEvents.at(-1)||'Ready to deploy both armies.';
 $('panel').innerHTML='<h2>CPU vs CPU</h2><p class="status" id="cpuStatus">'+(finished?(s.winner==='draw'?'Draw':s.winner+' wins'):cpuRunning?'Playing':'Paused')+' · Step <span id="cpuSteps">'+cpuSteps+'</span></p><div class="buttons">'+btn('cpuPlay',cpuRunning?'Pause':'Play','primary')+btn('cpuStep','Step')+'</div><label>Playback speed<select id="cpuSpeed"><option value="600">1× Normal</option><option value="150">4× Fast</option><option value="30">20× Faster</option><option value="0">Fast-forward</option></select></label><p id="cpuDecision">'+esc(latest)+'</p><p>Round '+s.round+' / 6 · '+esc(s.phase.replaceAll('-',' '))+'</p>'+(s.active?'<p>'+s.active+' · '+s.ap+' AP remaining</p>':'')+(s.pending?'<p>'+s.pending.attacker+' vs '+s.pending.target+' · D'+s.pending.quantity+' attacks · D'+s.pending.attack+' vs D'+s.pending.defence+'</p>':'')+(u?'<p>Selected '+u.id+' · '+profile(u).name+' · '+u.hp+'/'+u.die+' strength</p>':'')+'<label>Battle seed<input id="cpuSeed" type="number" min="0" max="4294967295" value="'+cpuSeed+'" '+(cpuRunning?'disabled':'')+'></label>'+btn('cpuNew','Replay these armies')+'<p>Grid approximation · same C5 engine as guided mode.</p>';
 $('cpuPlay').disabled=finished;$('cpuStep').disabled=finished||cpuRunning;$('cpuNew').disabled=cpuRunning;
 $('cpuSpeed').value=String(cpuSpeed);$('cpuSpeed').onchange=e=>{cpuSpeed=+e.target.value;if(cpuRunning){clearTimeout(cpuTimer);cpuSchedule()}};
 hint(latest);
}
function cpuStop(){cpuRunning=false;clearTimeout(cpuTimer);cpuTimer=null}
function cpuReset(seed){cpuStop();cpuSeed=seed>>>0;cpuRng=cpuSeed;cpuSteps=0;cpuEvents=[];cpuVisual=null;selected=null;s=R.create(Armies.fromGame(s,'A'),Armies.fromGame(s,'B'));save();render()}
function cpuApply(batch=1){
 if(!isCPU||s.phase==='finished')return;
 try{for(let i=0;i<batch&&s.phase!=='finished';i++){
 if(cpuSteps>=2000)throw Error('CPU step limit reached');
 const before=s,next=DiceCPU.step(s,cpuRng);s=next.state;cpuRng=next.rngState;cpuSteps++;cpuEvents.push(next.decision);
 if(next.action){const a=next.action,u=R.unit(before,before.active);mode=a.type;const target=a.target?R.unit(before,a.target):null;cpuVisual={from:{x:u.x,y:u.y},to:a.x?{x:a.x,y:a.y}:target?{x:target.x,y:target.y}:{x:u.x,y:u.y}}}
 if(next.kind==='activate'){cpuVisual=null;const choice=DiceCPU.chooseAction(s);mode=choice?.a.type||'move'}
 if(next.kind==='deploy'||next.kind==='zone'||next.kind==='initiative')cpuVisual=null;
 if(s.active)selected=s.active;
 }
 if(s.phase==='finished')cpuStop();save();render();
 }catch(e){cpuStop();save();render();hint('CPU stopped: '+e.message)}
}
function cpuSchedule(){if(!cpuRunning||s.phase==='finished')return;cpuTimer=setTimeout(()=>{cpuApply(cpuSpeed===0?8:1);cpuSchedule()},cpuSpeed)}
function cpuStart(){if(s.phase==='finished')return;cpuRunning=true;render();cpuSchedule()}
function cpuControl(id){if(id==='cpuPlay'){if(cpuRunning){cpuStop();render()}else cpuStart()}else if(id==='cpuStep'&&!cpuRunning)cpuApply();else if(id==='cpuNew'&&!cpuRunning){const seed=Number($('cpuSeed').value);if(!Number.isInteger(seed)||seed<0||seed>4294967295||$('cpuSeed').value===''){hint('Enter a seed from 0 to 4294967295');return}if(cpuSteps===0||confirm('Replace this CPU battle with the selected seed?'))cpuReset(seed)}}
if(isCPU)window.addEventListener('pagehide',cpuStop);if(isVersus){window.addEventListener('pagehide',()=>clearTimeout(vsTimer));document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',vsSchedule))}
let resumeCPU=false;
const armySetup=DiceArmySetup.connect({mode:isCPU?'cpu':isVersus?'versus':'guided',onStart:config=>{
 selected=null;mode='move';
 if(isVersus){vsUpdate(V.create(config.human,freshSeed(),config.A,config.B))}
 else if(isCPU){cpuStop();cpuSeed=freshSeed();cpuRng=cpuSeed;cpuSteps=0;cpuEvents=[];cpuVisual=null;s=R.create(config.A,config.B);save();render()}
 else{s=R.create(config.A,config.B);save();render()}
},onClose:started=>{if(!started){if(isCPU&&resumeCPU)cpuStart();if(isVersus)vsSchedule()}resumeCPU=false}});
function openSetup(){if(armySetup.isOpen())return;if(requestNew){requestNew=false;history.replaceState(null,'',location.pathname)}resumeCPU=cpuRunning;if(isCPU)cpuStop();if(isVersus)clearTimeout(vsTimer);armySetup.open({game:s,human:pv?.human||'A',first:!hasSave})}
render();if((!hasSave||requestNew)&&!$('notice').open)openSetup();else if(isVersus)vsSchedule();if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
