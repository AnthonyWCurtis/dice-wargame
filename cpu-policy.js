/* C5 CPU policy: heuristic decisions only. DiceRules owns all game state transitions. */
(function(root,factory){const R=typeof module==='object'&&module.exports?require('./rules-engine.js'):root.DiceRules;const api=factory(R);if(typeof module==='object'&&module.exports)module.exports=api;else root.DiceCPU=api})(typeof globalThis!=='undefined'?globalThis:this,R=>{
'use strict';
const other=t=>t==='A'?'B':'A', facing=[[0,-1],[1,0],[0,1],[-1,0]], clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const enemies=(s,u)=>R.live(s).filter(v=>R.side(v)!==R.side(u)&&R.placed(v)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const profile=u=>R.profiles[u.die];
const front=(u,v)=>{const [fx,fy]=facing[u.f],dx=v.x-u.x,dy=v.y-u.y;return dx*fx+dy*fy>=Math.abs(dx*fy-dy*fx)};
function generator(seed){let state=seed>>>0;return {next:()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296),state:()=>state}}
function expected(p,hp){let successes=0;for(let a=1;a<=p.attack;a++)successes+=Math.min(a-1,p.defence);const probability=successes/(p.attack*p.defence);let mean=0;for(let n=1;n<=p.quantity;n++)mean+=Math.min(n,p.cap);return Math.min(hp,mean/p.quantity*probability)}
function attackScore(s,a){const p=R.action(s,a).pending,v=R.unit(s,a.target),damage=expected(p,v.hp);return damage*4+(damage>=v.hp*.65?2:0)+(s.done.includes(v.id)?0:.6)}
function best(items,score){let win=null,value=-Infinity;for(const item of items){const n=score(item);if(n>value){win=item;value=n}}return {item:win,score:value}}
function position(s,u){const ev=enemies(s,u),p=profile(u);if(!ev.length)return 0;
 const nearest=best(ev,v=>-dist(u,v)+(v.hp===1?.2:0)).item;
 if(p.range){
  // Ranged units value clear shots and distance from contact, but close if outside range.
  const shots=ev.filter(v=>R.shootable(s,u,v)).length;
  const nearestD=Math.min(...ev.map(v=>R.edgeRange(u,v)));
  return 3.5*Math.min(shots,2)-Math.max(0,nearestD-p.range)*1.2-Math.max(0,4-nearestD)*1.4+(front(u,nearest)?.4:0);
 }
 return -dist(u,nearest)*1.2+(front(u,nearest)?1.0:0);
}
function chooseAction(s){
 const u=R.unit(s,s.active),actions=R.legalActions(s),p=profile(u);if(!actions.length)return null;
 const old=position(s,u);
 const scored=[];
 for(const a of actions){
  if(a.type==='shoot'||a.type==='fight'){scored.push({a,score:attackScore(s,a)+2,why:a.type==='shoot'?'Take a clear shot':'Fight an engaged enemy'});continue}
  if(a.type==='charge'){
   const target=R.unit(s,a.target);
   // Ranged units prefer their shooting role; a charge must beat other options.
   let val=p.range?-2:2;
   if(s.ap===2){const after=R.action(s,a);const fights=R.legalActions(after).filter(q=>q.type==='fight');if(fights.length)val+=best(fights,q=>attackScore(after,q)).score*.85}
   else val+=target.hp<=u.hp?1:-1;
   scored.push({a,score:val,why:'Close into legal contact'});continue;
  }
  const after=R.action(s,a),v=R.unit(after,u.id);let val=position(after,v)-old;
  if(a.type==='disengage')val+=(p.range?3:-2);
  // If the first action unlocks a clear attack, reward it without inventing free AP.
  if(after.active===u.id&&after.ap>0&&!after.pending){const possible=R.legalActions(after).filter(q=>q.type==='shoot'||q.type==='fight');if(possible.length)val+=best(possible,q=>attackScore(after,q)).score*.65}
  if(a.type==='pivot')val-=.25;
  scored.push({a,score:val,why:a.type==='pivot'?'Turn towards an enemy':a.type==='disengage'?'Withdraw from contact':p.range?'Find range and a clear firing lane':'Advance towards enemy'});
 }
 const winner=best(scored,q=>q.score).item;return winner&&winner.score>.05?winner:null;
}
function deployment(s){
 const own=s.units.filter(v=>R.side(v)===s.turn),pending=own.filter(v=>!R.placed(v));
 const u=best(pending,v=>v.die).item,north=s.turn===s.north,y=north?4:17,f=north?2:0;
 const allies=own.filter(R.placed),foes=s.units.filter(v=>R.side(v)!==s.turn&&R.placed(v));
 const cells=[];for(let x=1;x<=30;x++)if(!allies.some(v=>v.x===x&&v.y===y))cells.push(x);
 const target=best(cells,x=>{
 const separation=allies.length?Math.min(...allies.map(v=>Math.abs(x-v.x))):8;
 const foe=foes.length?Math.min(...foes.map(v=>Math.abs(x-v.x))):Math.abs(x-15.5);
 return Math.min(separation,4)*2-Math.max(0,3-separation)*5-foe*.35-Math.abs(x-15.5)*.07;
 }).item;
 return {id:u.id,x:target,y,f};
}
function activationScore(s,u){
 const a=R.activate(s,u.id),acts=R.legalActions(a),hits=acts.filter(q=>q.type==='fight'||q.type==='shoot'),charges=acts.filter(q=>q.type==='charge');
 if(hits.length)return 20+best(hits,q=>attackScore(a,q)).score;
 if(charges.length&&!profile(u).range)return 12+u.hp*.2;
 const near=Math.min(...enemies(s,u).map(v=>dist(u,v)));
 return 5-near*.2+u.hp*.1;
}
function step(s,seed){
 if(s.phase==='finished')return {state:s,rngState:seed>>>0,decision:'Battle complete',kind:'finished'};
 const g=generator(seed),roll=d=>R.roll(d,g.next);let state,decision,kind,action=null;
 if(s.phase==='deployment-roll'||s.phase==='initiative-roll'){const a=roll(6),b=roll(6);state=R.rollOff(s,a,b);decision='Roll-off: A '+a+', B '+b+(a===b?' — tie, reroll':'');kind='roll-off'}
 else if(s.phase==='deployment-choice'){const north=g.next()<.5?'A':'B';state=R.chooseZone(s,north);decision=s.winner+' chooses '+(north===s.winner?'north':'south');kind='zone'}
 else if(s.phase==='deployment'){const d=deployment(s);state=R.deploy(s,d.id,d.x,d.y,d.f);decision=d.id+' deploys at X'+d.x+' Y'+d.y;kind='deploy'}
 else if(s.phase==='initiative-choice'){
  // Initiative strategy: attack first when contact or a clear firing opportunity exists.
  const first=R.live(s).some(u=>R.side(u)===s.winner&&(R.contacts(s,u).length||enemies(s,u).some(v=>R.shootable(s,u,v))))?s.winner:other(s.winner);
  state=R.chooseFirst(s,first);decision=s.winner+' chooses '+(first===s.winner?'first':'second')+' activation';kind='initiative'
 }else if(s.pending){
  const p=s.pending;
  if(p.count===null){const n=roll(p.quantity);state=R.count(s,n);decision=p.attacker+' rolls D'+p.quantity+': '+n+' → '+state.pending.count+' attacks';kind='count'}
  else{const attack=Array.from({length:p.count},()=>roll(p.attack)),defence=Array.from({length:p.count},()=>roll(p.defence));state=R.resolve(s,attack,defence);const damage=R.unit(s,p.target).hp-R.unit(state,p.target).hp;decision=p.attacker+' vs '+p.target+': ['+attack.join(', ')+'] / ['+defence.join(', ')+'] · '+damage+' damage';kind='combat'}
 }else if(!s.active){const eligible=R.live(s).filter(u=>R.canActivate(s,u));const u=best(eligible,u=>activationScore(s,u)).item;if(!u)throw Error('No eligible activation');state=R.activate(s,u.id);decision=u.id+' activates (prioritise available attacks)';kind='activate'}
 else{const choice=chooseAction(s);if(!choice){state=R.end(s);decision=s.active+' ends activation — no beneficial legal action';kind='end'}else{action=choice.a;state=R.action(s,action);decision=s.active+' '+action.type+(action.target?' '+action.target:'')+(action.x?' → X'+action.x+' Y'+action.y:'')+' · '+choice.why;kind=action.type}}
 return {state,rngState:g.state(),decision,kind,action};
}
function simulate(seed,maxSteps=2000,a,b){let state=R.create(a,b),rngState=seed>>>0,steps=0,events=[];while(state.phase!=='finished'&&steps<maxSteps){const n=step(state,rngState);state=n.state;rngState=n.rngState;steps++;events.push(n.decision)}if(state.phase!=='finished')throw Error('CPU battle exceeded step limit');return {state,rngState,steps,events}}
return Object.freeze({step,simulate,chooseAction,expected,generator});
});
