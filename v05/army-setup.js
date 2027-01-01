/* Touch-first army setup dialog, shared by all rules-driven modes. */
(function(root){'use strict';
const A=root.DiceArmies, Icons=root.DiceIcons, $=id=>document.getElementById(id),other=t=>t==='A'?'B':'A';
const names={4:'Light infantry',6:'Regular infantry',8:'Heavy infantry',10:'Cavalry',12:'Monster',20:'Legendary'};
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function connect({mode,onStart,onClose}){
 const dlg=document.createElement('dialog');dlg.id='armySetup';dlg.className='army-setup';
 dlg.innerHTML='<div class="setup-head"><h2>New battle · Army builder</h2><button id="setupCancel" aria-label="Close army builder">×</button></div><label>Strength limit per army<input id="setupBudget" type="number" inputmode="numeric" min="4" max="96" step="2" value="48"></label><div class="setup-summary" id="setupSummary"></div><div id="setupHumanWrap"><label>Your army<select id="setupHuman"><option value="A">Blue A</option><option value="B">Red B</option></select></label><label class="setup-check"><input id="setupAuto" type="checkbox"> Random CPU army matched to your strength</label></div><div class="buttons"><button id="setupA">Blue A</button><button id="setupB">Red B</button></div><div id="setupStats"></div><div id="setupRows" class="setup-rows"></div><div class="buttons"><button id="setupRandom">Random army</button><button id="setupClear">Clear army</button><button id="setupPresetA">Mixed preset</button><button id="setupPresetB">Monster preset</button></div><div class="buttons"><button id="setupRandomBoth">Random both</button><button id="setupPresetBoth">Original 48-strength armies</button></div><label>Saved armies<select id="setupSaved"></select></label><div class="buttons"><button id="setupLoad">Load saved</button><button id="setupSave">Save this army</button></div><label>Army name<input id="setupName" maxlength="40" placeholder="e.g. Cavalry force"></label><p class="setup-note">Mainstay ≥50%; Vanguard ≤50%; Apex ≤25%; max one D20. Full-strength units only. War machines unavailable until C5 melee is agreed.</p><p id="setupMessage" role="status"></p><button class="primary wide" id="setupStart">Start battle</button>';
 document.body.appendChild(dlg);if(mode==='library'){$('setupStart').textContent='Done';dlg.querySelector('h2').textContent='Army builder';}
 let armies={A:[],B:[]},prior={A:[],B:[]},budget=48,side='A',human='A',auto=false,started=false;
 let lists=[];try{const l=JSON.parse(localStorage.getItem('dice-battlefield-army-lists-v1'));if(Array.isArray(l))lists=l.filter(x=>typeof x.name==='string'&&A.validate(x.dice).ok).slice(0,100)}catch{}
 function automatic(){if(mode!=='versus'||!auto)return;const own=armies[human],r=A.validate(own,budget);if(r.ok)armies[other(human)]=A.randomArmy(r.strength,Math.random,prior[other(human)])}
 function updateSide(){const locked=mode==='versus'&&auto&&side!==human,r=A.validate(armies[side],budget);$('setupA').classList.toggle('active',side==='A');$('setupB').classList.toggle('active',side==='B');
 $('setupStats').innerHTML='<strong>'+r.strength+'/'+budget+' strength · '+r.count+' units</strong><p>Mainstay '+r.mainstay+' · Vanguard '+r.vanguard+' · Apex '+r.apex+'</p>'+(locked?'<p>CPU army is generated automatically.</p>':'')+'<p class="'+(r.ok?'setup-ok':'setup-error')+'">'+(r.ok?'Legal army':r.errors.map(esc).join(' · '))+'</p>';
 $('setupRows').innerHTML=A.types.map(d=>'<div class="setup-die"><div class="troop-label">'+Icons.badge(d)+'<span><strong>'+names[d]+'</strong><small>D'+d+'</small></span></div><button data-die="'+d+'" data-delta="-1" aria-label="Remove D'+d+'" '+(locked||!armies[side].includes(d)?'disabled':'')+'>−</button><b>'+armies[side].filter(v=>v===d).length+'</b><button data-die="'+d+'" data-delta="1" aria-label="Add D'+d+'" '+(locked||armies[side].length>=24?'disabled':'')+'>+</button></div>').join('');
 for(const id of ['setupRandom','setupClear','setupPresetA','setupPresetB','setupLoad','setupSave'])$(id).disabled=locked; $('setupSave').disabled=locked||!r.ok;$('setupLoad').disabled=locked||!lists.length;$('setupRandom').disabled=locked||!A.validBudget(budget);
 const a=A.validate(armies.A,budget),b=A.validate(armies.B,budget);$('setupSummary').innerHTML='<div class="blue">Blue A <strong>'+a.strength+'</strong> · '+a.count+' units'+(a.ok?' ✓':' · invalid')+'</div><div class="red">Red B <strong>'+b.strength+'</strong> · '+b.count+' units'+(b.ok?' ✓':' · invalid')+'</div>';
 $('setupStart').disabled=mode==='library'?false:!a.ok||!b.ok||(mode==='versus'&&auto&&a.strength!==b.strength);$('setupRandomBoth').disabled=!A.validBudget(budget);
 }
 function change(next){armies[side]=next.sort((a,b)=>a-b);automatic();$('setupMessage').textContent='';updateSide()}
 function showLists(){const selected=$('setupSaved').value;$('setupSaved').innerHTML='<option value="">Choose saved army</option>'+lists.map((l,i)=>'<option value="'+i+'">'+esc(l.name)+' · '+A.strength(l.dice)+' strength</option>').join('');if(selected!==''&&lists[+selected])$('setupSaved').value=selected}
 function random(t){armies[t]=A.randomArmy(budget,Math.random,armies[t]);}
 function open({game,human:who='A',first=false}={}){
 started=false;human=who;side=mode==='versus'?human:'A';auto=mode==='versus';
 prior={A:game?A.fromGame(game,'A'):[...A.presets.A],B:game?A.fromGame(game,'B'):[...A.presets.B]};
 let last=48;try{const n=+localStorage.getItem('dice-battlefield-army-budget-v1');if(A.validBudget(n))last=n}catch{}
 budget=Math.max(last,A.strength(prior.A),A.strength(prior.B));
 // Existing custom armies are preserved when opening after a battle; CPU opponents re-roll.
 armies={A:[...prior.A],B:[...prior.B]};if(mode==='cpu'){random('A');random('B')}else if(mode==='versus')automatic();
 $('setupBudget').value=budget;$('setupHumanWrap').hidden=mode!=='versus';$('setupHuman').value=human;$('setupAuto').checked=auto;$('setupName').value='';$('setupMessage').textContent='';showLists();updateSide();dlg.showModal();
 }
 $('setupA').onclick=()=>{side='A';updateSide()};$('setupB').onclick=()=>{side='B';updateSide()};
 $('setupHuman').onchange=e=>{human=e.target.value;side=human;automatic();updateSide()};$('setupAuto').onchange=e=>{auto=e.target.checked;automatic();updateSide()};
 $('setupBudget').oninput=e=>{budget=Number(e.target.value);automatic();updateSide()};
 $('setupRows').onclick=e=>{const b=e.target.closest('[data-die]');if(!b||b.disabled)return;const d=+b.dataset.die,arr=[...armies[side]];if(+b.dataset.delta>0)arr.push(d);else{const i=arr.indexOf(d);if(i>=0)arr.splice(i,1)}change(arr)};
 $('setupClear').onclick=()=>change([]);$('setupRandom').onclick=()=>{if(A.validBudget(budget))change(A.randomArmy(budget,Math.random,armies[side]))};
 $('setupPresetA').onclick=()=>change([...A.presets.A]);$('setupPresetB').onclick=()=>change([...A.presets.B]);
 $('setupRandomBoth').onclick=()=>{random('A');random('B');automatic();updateSide()};
 $('setupPresetBoth').onclick=()=>{budget=48;$('setupBudget').value=48;auto=false;$('setupAuto').checked=false;armies={A:[...A.presets.A],B:[...A.presets.B]};updateSide()};
 $('setupSave').onclick=()=>{if(!A.validate(armies[side],budget).ok)return;const name=$('setupName').value.trim();if(!name){$('setupMessage').textContent='Enter an army name first.';return}const index=lists.findIndex(l=>l.name.toLowerCase()===name.toLowerCase());if(index>=0&&!confirm('Replace the saved army named '+name+'?'))return;if(index<0&&lists.length>=100){$('setupMessage').textContent='Saved army limit reached.';return}const list={name,dice:[...armies[side]]};if(index>=0)lists[index]=list;else lists.push(list);try{localStorage.setItem('dice-battlefield-army-lists-v1',JSON.stringify(lists));$('setupMessage').textContent='Army saved on this device.'}catch{$('setupMessage').textContent='Could not persist saved army on this device.'}showLists();$('setupSaved').value=String(index>=0?index:lists.length-1);updateSide()};
 $('setupLoad').onclick=()=>{const val=$('setupSaved').value;if(val===''){$('setupMessage').textContent='Choose a saved army.';return}const l=lists[+val];if(l){$('setupName').value=l.name;change([...l.dice]);$('setupMessage').textContent='Loaded '+l.name}};
 $('setupCancel').onclick=()=>dlg.close();dlg.addEventListener('close',()=>onClose(started));
 $('setupStart').onclick=()=>{if(mode==='library'){dlg.close();return}const a=A.validate(armies.A,budget),b=A.validate(armies.B,budget);if(!a.ok||!b.ok||(mode==='versus'&&auto&&a.strength!==b.strength))return;started=true;try{localStorage.setItem('dice-battlefield-army-budget-v1',String(budget))}catch{}dlg.close();onStart({A:[...armies.A],B:[...armies.B],human,budget})};
 return Object.freeze({open,isOpen:()=>dlg.open});
}
root.DiceArmySetup=Object.freeze({connect});
})(window);
