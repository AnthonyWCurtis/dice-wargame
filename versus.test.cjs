const test=require('node:test'),assert=require('node:assert/strict'),R=require('./rules-engine.js'),C=require('./cpu-policy.js'),V=require('./versus-controller.js');
function deployed(human='A',first='A'){
 let p=V.create(human,77),s=R.chooseZone(R.rollOff(p.game,6,1),'B');
 while(s.phase==='deployment'){const u=s.units.find(u=>R.side(u)===s.turn&&!R.placed(u)),x=Number(u.id.slice(1))*3,y=s.turn==='A'?17:4;s=R.deploy(s,u.id,x,y,s.turn==='A'?0:2)}
 s=R.chooseFirst(R.rollOff(s,6,1),first);p.game=s;return p;
}
function shooter(human,attacker){const p=deployed(human,attacker[0]);const a=R.unit(p.game,'A1'),b=R.unit(p.game,'B1');Object.assign(a,{x:2,y:12});Object.assign(b,{x:2,y:4});p.game=R.activate(p.game,attacker);return p}
test('roll-offs: only your own physical roll accepted; CPU roll generated once; choose either army',()=>{let p=V.create('A',123);p=V.chooseHuman(p,'B');assert.equal(p.human,'B');assert.throws(()=>V.cpuStep(p));const old=JSON.stringify(p);assert.throws(()=>V.human(p,{type:'rolloff',roll:7}));assert.equal(JSON.stringify(p),old);p=V.human(p,{type:'rolloff',roll:6});assert.match(p.events.at(-1),/You roll 6; CPU rolls [1-6]/);assert.throws(()=>V.chooseHuman(p,'A'));});
test('CPU cannot act on human turn and human cannot activate or move CPU army',()=>{let p=deployed();assert.equal(V.role(p),'human-activate');assert.throws(()=>V.cpuStep(p));assert.throws(()=>V.human(p,{type:'activate',id:'B1'}));p=V.human(p,{type:'activate',id:'A1'});assert.equal(V.role(p),'human-action');p=V.human(p,{type:'end'});assert.equal(V.role(p),'cpu');assert.throws(()=>V.human(p,{type:'activate',id:'B1'}));assert.throws(()=>V.human(p,{type:'action',action:{type:'move',x:3,y:5}}));p=V.cpuStep(p);assert.equal(p.game.active[0],'B')});
test('human shooting: quantity from player, fixed CPU defence, invalid dice and reload do not reroll',()=>{let p=shooter('A','A1');p=V.human(p,{type:'action',action:{type:'shoot',target:'B1'}});assert.equal(V.role(p),'human-count');p=V.human(p,{type:'count',roll:4});assert.equal(V.role(p),'human-attack');assert.equal(p.draft.cpuSide,'defence');assert.equal(p.draft.cpuRolls.length,4);const saved=JSON.stringify(p);assert.throws(()=>V.human(p,{type:'opposed',rolls:[5,4,3,1]}));assert.equal(JSON.stringify(p),saved);const old=JSON.parse(saved),r=V.human(old,{type:'opposed',rolls:[4,4,3,1]});assert.equal(R.unit(r.game,'B1').hp,4-[4,4,3,1].filter((v,i)=>v>p.draft.cpuRolls[i]).length);assert.equal(r.draft,null);assert.equal(r.game.ap,1)});
test('CPU shooting: auto quantity/attack then human defence, no CPU resolving player dice',()=>{let p=shooter('A','B1');assert.equal(V.role(p),'cpu');p=V.cpuStep(p);assert.equal(p.game.pending.attacker,'B1');assert.equal(V.role(p),'cpu');p=V.cpuStep(p);assert.equal(V.role(p),'human-defence');const d=p.draft;assert.equal(d.cpuSide,'attack');assert.throws(()=>V.cpuStep(p));const r=V.human(p,{type:'opposed',rolls:Array(d.count).fill(4)});assert.equal(R.unit(r.game,'A1').hp,4);assert.equal(r.draft,null);assert(!r.game.pending)});
test('concession always concedes human side',()=>{const p=V.concede(V.create('B',2));assert.equal(p.game.winner,'A')});
function play(human,seed){let p=V.create(human,seed),steps=0;while(V.role(p)!=='finished'&&steps++<2000){const role=V.role(p),s=p.game;const before=R.live(s).reduce((n,u)=>n+u.hp,0);let c;if(role==='cpu')p=V.cpuStep(p);else{
 if(role==='human-rolloff')c={type:'rolloff',digital:true};
 if(role==='human-choice')c=s.phase==='deployment-choice'?{type:'zone',north:human==='A'?'B':'A'}:{type:'first',first:human};
 if(role==='human-deploy'){const u=s.units.find(u=>R.side(u)===human&&!R.placed(u));c={type:'deploy',id:u.id,x:Number(u.id.slice(1))*3,y:human===s.north?4:17,f:human===s.north?2:0}}
 if(role==='human-activate')c={type:'activate',id:R.live(s).find(u=>R.canActivate(s,u)).id};
 if(role==='human-action'){const a=C.chooseAction(s);c=a?{type:'action',action:a.a}:{type:'end'}}
 if(role==='human-count')c={type:'count',digital:true};
 if(role==='human-attack'||role==='human-defence')c={type:'opposed',digital:true};
 assert(c,role);p=V.human(p,c)}
 assert(R.live(p.game).reduce((n,u)=>n+u.hp,0)<=before);const live=R.live(p.game).filter(R.placed);assert.equal(new Set(live.map(u=>u.x+','+u.y)).size,live.length);assert(p.game.ap>=0&&p.game.ap<=2);assert(p.game.round<=6)
 }assert.equal(V.role(p),'finished');assert(steps<2000);return p}
test('twelve complete alternating Player vs CPU games, both army choices and digital dice',()=>{for(let i=0;i<12;i++)play(i%2?'A':'B',Math.imul(i+1,2654435761)>>>0)});
