/* Player-v-CPU authority and dice coordinator. All game transitions go through DiceRules. */
(function(root,factory){const common=typeof module==='object'&&module.exports;const api=factory(common?require('./rules-engine.js'):root.DiceRules,common?require('./cpu-policy.js'):root.DiceCPU);if(common)module.exports=api;else root.DiceVersus=api})(typeof globalThis!=='undefined'?globalThis:this,(R,C)=>{
'use strict';
const other=t=>t==='A'?'B':'A';
const check=(v,m)=>{if(!v)throw Error(m)};
const validDie=(v,d)=>Number.isInteger(v)&&v>=1&&v<=d;
const clone=p=>JSON.parse(JSON.stringify(p));
function create(human='A',seed=12345,a,b){check(['A','B'].includes(human),'Choose A or B');return {version:1,game:R.create(a,b),human,seed:seed>>>0,rng:seed>>>0,events:[],draft:null,steps:0,visual:null,paused:false}}
function role(p){const s=p.game;if(s.phase==='finished')return 'finished';if(['deployment-roll','initiative-roll'].includes(s.phase))return 'human-rolloff';if(['deployment-choice','initiative-choice'].includes(s.phase))return s.winner===p.human?'human-choice':'cpu';if(s.phase==='deployment')return s.turn===p.human?'human-deploy':'cpu';if(s.pending){const ownAttack=R.side(R.unit(s,s.pending.attacker))===p.human;if(s.pending.count===null)return ownAttack?'human-count':'cpu';return ownAttack?'human-attack':'human-defence'}return s.turn===p.human?(s.active?'human-action':'human-activate'):'cpu'}
function random(p,d,n=1){const g=C.generator(p.rng),a=Array.from({length:n},()=>R.roll(d,g.next));p.rng=g.state();return a}
function prepare(p){const q=p.game.pending;if(!q||q.count===null){p.draft=null;return p}if(p.draft)return p;const mine=R.side(R.unit(p.game,q.attacker))===p.human;const die=mine?q.defence:q.attack;p.draft={attacker:q.attacker,target:q.target,count:q.count,cpuSide:mine?'defence':'attack',cpuDie:die,cpuRolls:random(p,die,q.count)};return p}
function event(p,t){p.events.push(t);p.steps++;return p}
function chooseHuman(p,human){check(['A','B'].includes(human)&&p.game.phase==='deployment-roll'&&p.game.log.length===0,'Armies can only change before first roll');p=clone(p);p.human=human;return p}
function visual(s,a){if(!a||!s.active)return null;const u=R.unit(s,s.active),v=a.target?R.unit(s,a.target):null;return {from:{x:u.x,y:u.y},to:a.x?{x:a.x,y:a.y}:v?{x:v.x,y:v.y}:{x:u.x,y:u.y},type:a.type}}
function cpuStep(p){check(role(p)==='cpu','CPU must wait for the player');p=clone(p);const before=p.game,r=C.step(before,p.rng);p.game=r.state;p.rng=r.rngState;if(r.action)p.visual=visual(before,r.action);if(['activate','deploy','zone','initiative'].includes(r.kind))p.visual=null;event(p,'CPU · '+r.decision);return prepare(p)}
function human(p,c){
 const r=role(p);check(r.startsWith('human-'),'Wait for the CPU');
 p=clone(p);const s=p.game,t=c.type;
 if(t==='rolloff'){check(r==='human-rolloff','Not awaiting roll-off');const own=c.digital?random(p,6)[0]:c.roll;check(validDie(own,6),'Enter one D6 result');const cpu=random(p,6)[0];p.game=R.rollOff(s,p.human==='A'?own:cpu,p.human==='B'?own:cpu);event(p,'You roll '+own+'; CPU rolls '+cpu+(own===cpu?' — tie, reroll':''))}
 else if(t==='zone'){check(r==='human-choice'&&s.phase==='deployment-choice','Choose your deployment zone');p.game=R.chooseZone(s,c.north);event(p,'You choose '+(c.north===p.human?'north':'south'))}
 else if(t==='first'){check(r==='human-choice'&&s.phase==='initiative-choice','Not choosing initiative');p.game=R.chooseFirst(s,c.first);event(p,'You choose '+(c.first===p.human?'first':'second')+' activation')}
 else if(t==='deploy'){check(r==='human-deploy'&&R.side(R.unit(s,c.id))===p.human,'Deploy only your own army');p.game=R.deploy(s,c.id,c.x,c.y,c.f);event(p,'You deploy '+c.id+' at X'+c.x+' Y'+c.y);p.visual=null}
 else if(t==='activate'){check(r==='human-activate'&&R.side(R.unit(s,c.id))===p.human,'Activate only your own army');p.game=R.activate(s,c.id);event(p,'You activate '+c.id);p.visual=null}
 else if(t==='action'){check(r==='human-action','Not your action');p.game=R.action(s,c.action);p.visual=visual(s,c.action);event(p,'You · '+s.active+' '+c.action.type+(c.action.target?' '+c.action.target:'')+(c.action.x?' → X'+c.action.x+' Y'+c.action.y:''))}
 else if(t==='end'){check(r==='human-action','Not your activation');p.game=R.end(s);event(p,'You end '+s.active+' activation')}
 else if(t==='count'){check(r==='human-count','Not your attack quantity');const d=s.pending.quantity,n=c.digital?random(p,d)[0]:c.roll;check(validDie(n,d),'Enter a valid D'+d+' result');p.game=R.count(s,n);event(p,'You roll D'+d+': '+n+' → '+p.game.pending.count+' attacks')}
 else if(t==='opposed'){
  check(['human-attack','human-defence'].includes(r)&&p.draft,'Not awaiting opposed rolls');const q=s.pending,attack=r==='human-attack',d=attack?q.attack:q.defence;
  const rolls=c.digital?random(p,d,q.count):c.rolls;check(Array.isArray(rolls)&&rolls.length===q.count&&rolls.every(n=>validDie(n,d)),'Enter '+q.count+' valid D'+d+' rolls');
  const aa=attack?rolls:p.draft.cpuRolls,dd=attack?p.draft.cpuRolls:rolls;p.game=R.resolve(s,aa,dd);const damage=R.unit(s,q.target).hp-R.unit(p.game,q.target).hp;event(p,q.attacker+' vs '+q.target+': attack ['+aa+'] / defence ['+dd+'] · '+damage+' damage');p.draft=null;
 }else throw Error('Unknown player command');
 return prepare(p)
}
function concede(p){check(p.game.phase!=='finished','Battle finished');p=clone(p);p.game=R.concede(p.game,p.human);p.draft=null;return event(p,'You concede')}
return Object.freeze({create,role,chooseHuman,cpuStep,human,concede});
});
