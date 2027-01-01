/* Dice Battlefield C5 development engine. Pure state transitions; no DOM, timers or RNG dependencies. */
(function(root,factory){const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api;else root.DiceRules=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const D=[4,6,8,10,12,20], DIR=[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}];
const profiles=Object.freeze(Object.fromEntries([[4,'Light infantry',3,9,20],[6,'Regular infantry',2,0,12],[8,'Heavy infantry',2,0,10],[10,'Cavalry',4,0,8],[12,'Monster',3,0,8],[20,'Legendary',3,0,8]].map(([die,name,move,range,melee])=>[die,Object.freeze({die,name,move,range,melee,defence:die,shoot:range?die:0})])));
const clone=s=>JSON.parse(JSON.stringify(s)), other=s=>s==='A'?'B':'A', side=u=>u.id[0], live=s=>s.units.filter(u=>u.hp>0), placed=u=>Number.isInteger(u.x)&&Number.isInteger(u.y), onBoard=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=1&&x<=30&&y>=1&&y<=20;
const ensure=(v,m)=>{if(!v)throw Error(m)}, dieOK=(n,d)=>Number.isInteger(n)&&n>=1&&n<=d;
const units=()=>[4,4,6,6,8,10,10].map((die,i)=>({id:'A'+(i+1),die})).concat([4,4,4,4,4,4,12,12].map((die,i)=>({id:'B'+(i+1),die}))).map(u=>({...u,hp:u.die,x:null,y:null,f:side(u)==='A'?0:2}));
function create(){return {version:1,units:units(),phase:'deployment-roll',north:null,turn:null,round:0,active:null,ap:0,shot:false,charged:null,done:[],winner:null,log:[],pending:null,starting:{A:48,B:48}}}
const unit=(s,id)=>{const u=s.units.find(u=>u.id===id);ensure(u,'Unknown unit');return u};
const log=(s,t)=>{s.log.push(t);if(s.log.length>200)s.log.shift()};
const validSides=['A','B'];
function rollOff(s,a,b){ensure(['deployment-roll','initiative-roll'].includes(s.phase),'Not awaiting initiative');ensure(dieOK(a,6)&&dieOK(b,6),'Roll two D6');s=clone(s);log(s,'Roll-off A '+a+' / B '+b);if(a===b)return s;s.winner=a>b?'A':'B';s.phase=s.phase==='deployment-roll'?'deployment-choice':'initiative-choice';return s}
function chooseZone(s,north){ensure(s.phase==='deployment-choice'&&validSides.includes(north),'Choose a deployment zone');s=clone(s);s.north=north;s.turn=other(s.winner);s.winner=null;s.phase='deployment';for(const u of s.units)u.f=side(u)===north?2:0;log(s,north+' deploys north; '+s.turn+' places first');return s}
const adjacent=(u,v)=>Math.abs(u.x-v.x)+Math.abs(u.y-v.y)===1;
const foes=(s,u)=>live(s).filter(v=>side(v)!==side(u)&&placed(v)), contacts=(s,u)=>foes(s,u).filter(v=>adjacent(u,v));
const occupied=(s,u,x,y)=>live(s).some(v=>v.id!==u.id&&placed(v)&&v.x===x&&v.y===y);
function deploy(s,id,x,y,f){const u=unit(s,id);ensure(s.phase==='deployment'&&side(u)===s.turn&&!placed(u)&&onBoard(x,y)&&!occupied(s,u,x,y),'Invalid deployment');ensure(side(u)===s.north?y<=4:y>=17,'Outside deployment zone');ensure(Number.isInteger(f)&&f>=0&&f<4,'Choose cardinal facing');s=clone(s);Object.assign(unit(s,id),{x,y,f});log(s,id+' deployed '+x+','+y);if(s.units.every(placed)){s.phase='initiative-roll';s.round=1;s.turn=null}else{s.turn=s.units.some(v=>side(v)===other(s.turn)&&!placed(v))?other(s.turn):s.turn}return s}
function chooseFirst(s,first){ensure(s.phase==='initiative-choice'&&validSides.includes(first),'Choose first side');s=clone(s);s.turn=first;s.winner=null;s.phase='battle';log(s,'Round '+s.round+': '+first+' first');return s}
function canActivate(s,u){return s.phase==='battle'&&!s.active&&!s.pending&&u.hp>0&&side(u)===s.turn&&!s.done.includes(u.id)}
function activate(s,id){ensure(canActivate(s,unit(s,id)),'Unit cannot activate');s=clone(s);s.active=id;s.ap=2;s.shot=false;s.charged=null;log(s,id+' activated');return s}
function finishVictory(s,force=false){const a=live(s).filter(u=>side(u)==='A').reduce((n,u)=>n+u.hp,0),b=live(s).filter(u=>side(u)==='B').reduce((n,u)=>n+u.hp,0);if(!force&&a&&b)return false;const score=a*s.starting.B-b*s.starting.A;s.phase='finished';s.winner=score>0?'A':score<0?'B':'draw';s.active=null;s.turn=null;s.ap=0;s.pending=null;log(s,'Victory: '+s.winner);return true}
function end(s){ensure(s.phase==='battle'&&s.active&&!s.pending,'No activation to end');s=clone(s);s.done.push(s.active);s.active=null;s.ap=0;s.shot=false;s.charged=null;if(finishVictory(s))return s;const eligible=t=>live(s).some(u=>side(u)===t&&!s.done.includes(u.id));if(eligible(other(s.turn)))s.turn=other(s.turn);else if(!eligible(s.turn)){if(s.round===6)finishVictory(s,true);else{s.round++;s.phase='initiative-roll';s.turn=null;s.done=[]}}return s}
function concede(s,t){ensure(s.phase!=='finished'&&validSides.includes(t),'Invalid concession');s=clone(s);s.phase='finished';s.winner=other(t);s.turn=null;s.active=null;s.pending=null;s.ap=0;log(s,t+' conceded');return s}
const distance=(u,x,y)=>Math.hypot(x-u.x,y-u.y);
function arc(u,x,y){let dx=x-u.x,dy=y-u.y,{x:fx,y:fy}=DIR[u.f];return dx*fx+dy*fy>=Math.abs(dx*fy-dy*fx)}
// Stage 17 approximation: axis-aligned square bases; LOS uses closed square, swept path open square.
function intersects(u,x,y,v,half,closed){let lo=0,hi=1;for(const [p,d,c] of [[u.x,x-u.x,v.x],[u.y,y-u.y,v.y]]){if(d===0){if(closed?Math.abs(p-c)>half:Math.abs(p-c)>=half)return false}else{const a=(c-half-p)/d,b=(c+half-p)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))}}return closed?lo<=hi:lo<hi}
function clear(s,u,x,y){return onBoard(x,y)&&!occupied(s,u,x,y)&&!live(s).some(v=>v.id!==u.id&&placed(v)&&intersects(u,x,y,v,0.999,false))}
const edgeRange=(u,v)=>Math.hypot(Math.max(0,Math.abs(u.x-v.x)-1),Math.max(0,Math.abs(u.y-v.y)-1));
function shootable(s,u,v){return u.id!==v.id&&side(u)!==side(v)&&v.hp>0&&placed(v)&&profiles[u.die].range>0&&!contacts(s,u).length&&!contacts(s,v).length&&arc(u,v.x,v.y)&&edgeRange(u,v)<=profiles[u.die].range&&!live(s).some(w=>w.id!==u.id&&w.id!==v.id&&placed(w)&&intersects(u,v.x,v.y,w,.5,true))}
function legalActions(s){if(s.phase!=='battle'||!s.active||s.ap<1||s.pending)return [];const u=unit(s,s.active),p=profiles[u.die],enemies=foes(s,u),engaged=contacts(s,u),a=[];if(engaged.length){for(const v of engaged)a.push({type:'fight',target:v.id});for(let x=u.x-2;x<=u.x+2;x++)for(let y=u.y-2;y<=u.y+2;y++){if(distance(u,x,y)>p.move/2||!distance(u,x,y)||!clear(s,u,x,y)||enemies.some(v=>adjacent({x,y},v)))continue;if(engaged.every(v=>distance(v,x,y)>distance(v,u.x,u.y)))a.push({type:'disengage',x,y})}return a}
for(let f=0;f<4;f++)if(f!==u.f)a.push({type:'pivot',f});
for(let x=u.x-p.move;x<=u.x+p.move;x++)for(let y=u.y-p.move;y<=u.y+p.move;y++){const d=distance(u,x,y);if(!d||d>(arc(u,x,y)?p.move:p.move/2)||!clear(s,u,x,y)||enemies.some(v=>adjacent({x,y},v)))continue;a.push({type:'move',x,y})}
for(const v of enemies){const dir=DIR[u.f],x=v.x-dir.x,y=v.y-dir.y;if(distance(u,x,y)>0&&distance(u,x,y)<=p.move&&arc(u,x,y)&&arc(u,v.x,v.y)&&clear(s,u,x,y))a.push({type:'charge',x,y,target:v.id});if(!s.shot&&shootable(s,u,v))a.push({type:'shoot',target:v.id})}return a}
const same=(a,b)=>a.type===b.type&&a.x===b.x&&a.y===b.y&&a.f===b.f&&a.target===b.target;
const shift=(d,n)=>D[Math.max(0,Math.min(D.length-1,D.indexOf(d)+n))];
function combatSpec(s,a){const u=unit(s,s.active),v=unit(s,a.target),shoot=a.type==='shoot',p=profiles[u.die];let defence=profiles[v.die].defence;if(!shoot){const dx=u.x-v.x,dy=u.y-v.y;const f=DIR.findIndex(d=>d.x===dx&&d.y===dy);const rel=(f-v.f+4)%4;defence=shift(defence,rel===2?-2:rel===0?0:-1)}const quantity=shoot?p.shoot:p.melee;return {type:a.type,attacker:u.id,target:v.id,quantity,attack:shift(quantity,!shoot&&Boolean(s.charged)?1:0),defence,cap:u.hp}}
function spend(s,a){s.ap--;s.charged=a.type==='charge'?a.target:null;if(a.type==='shoot')s.shot=true;return s.ap===0?end(s):s}
function action(s,a){ensure(legalActions(s).some(b=>same(a,b)),'Illegal action');if(['shoot','fight'].includes(a.type)){s=clone(s);s.pending={...combatSpec(s,a),count:null};return s}s=clone(s);const u=unit(s,s.active);if(a.type==='pivot')u.f=a.f;else{u.x=a.x;u.y=a.y}log(s,u.id+' '+a.type+(a.x?' '+a.x+','+a.y:''));return spend(s,a)}
function count(s,n){ensure(s.pending&&s.pending.count===null&&dieOK(n,s.pending.quantity),'Invalid attack quantity roll');s=clone(s);s.pending.count=Math.min(n,s.pending.cap);s.pending.rolled=n;return s}
function resolve(s,attack,defence){const p=s.pending;ensure(p&&p.count!==null&&Array.isArray(attack)&&Array.isArray(defence)&&attack.length===p.count&&defence.length===p.count&&attack.every(n=>dieOK(n,p.attack))&&defence.every(n=>dieOK(n,p.defence)),'Invalid opposed dice');s=clone(s);const v=unit(s,p.target),damage=Math.min(v.hp,attack.filter((n,i)=>n>defence[i]).length);v.hp-=damage;s.pending=null;log(s,p.attacker+' '+p.type+' '+p.target+': '+p.rolled+'→'+p.count+' attacks ['+attack+'] vs ['+defence+']; '+damage+' damage');if(finishVictory(s))return s;return spend(s,{type:p.type})}
const roll=(d,rng=Math.random)=>1+Math.floor(rng()*d);
return Object.freeze({profiles,create,rollOff,chooseZone,deploy,chooseFirst,canActivate,activate,legalActions,action,count,resolve,end,concede,roll,edgeRange,contacts,shootable,placed,live,unit,side});
});
