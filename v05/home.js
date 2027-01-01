'use strict';
const $=id=>document.getElementById(id), A=DiceArmies,I=DiceIcons;
const modes=[
 {name:'Player vs CPU',file:'versus.html',key:'dice-battlefield-c5-versus-v1',detail:'Play against the computer'},
 {name:'Player vs Player',file:'guided.html',key:'dice-battlefield-c5-guided-v1',detail:'Two players, guided rules'},
 {name:'CPU vs CPU',file:'cpu.html',key:'dice-battlefield-c5-cpu-v1',detail:'Watch an automated battle'},
 {name:'Manual board',file:'manual.html',key:'dice-battlefield-c5-v1',detail:'Use your own dice and rules'}
];
function saved(m){try{const raw=JSON.parse(localStorage.getItem(m.key));if(m.file==='manual.html')return raw&&Array.isArray(raw.units)&&raw.units.length===15?raw:null;const g=raw?.game||raw;return A.validGame(g)?g:null}catch{return null}}
function label(g,m){if(m.file==='manual.html')return g.phase==='battle'?'Battle in progress':'Deployment';return g.phase==='finished'?'Battle complete':g.round?'Round '+g.round:'Setup / deployment'}
function update(){const count=modes.filter(m=>saved(m)).length;$('continueGame').disabled=!count;$('saveSummary').textContent=count?count+' saved '+(count===1?'game':'games')+' on this device':'No saved games on this device'}
function choose(fresh){$('modeTitle').textContent=fresh?'New game':'Continue game';$('modeOptions').replaceChildren();for(const m of modes){const g=saved(m);if(!fresh&&!g)continue;const link=document.createElement('a');link.className='mode-choice';link.href='./'+m.file+(fresh?'?new=1':'');const title=document.createElement('strong');title.textContent=m.name;const detail=document.createElement('small');detail.textContent=fresh?m.detail+(g?' · saved game exists':''):label(g,m);link.append(title,detail);$('modeOptions').append(link)}$('modeDialog').showModal()}
function legend(){return Object.entries(I.units).map(([d,u])=>'<div class="legend-row">'+I.badge(d)+'<div><b>'+u.name+'</b><small>'+ (d==='100'?'D% · pending':'D'+d)+'</small></div></div>').join('')}
$('unitLegend').innerHTML=legend();$('referenceUnits').innerHTML=legend();
$('newGame').onclick=()=>choose(true);$('continueGame').onclick=()=>choose(false);$('closeModes').onclick=()=>$('modeDialog').close();$('reference').onclick=()=>$('rulesDialog').showModal();$('closeRules').onclick=()=>$('rulesDialog').close();
const builder=DiceArmySetup.connect({mode:'library',onStart:()=>{},onClose:()=>update()});$('armyBuilder').onclick=()=>builder.open();
window.addEventListener('pageshow',update);update();if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
