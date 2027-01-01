const test=require('node:test'),assert=require('node:assert/strict'),A=require('./army-list.js'),R=require('./rules-engine.js'),C=require('./cpu-policy.js'),V=require('./versus-controller.js');
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
test('original presets and composition boundaries',()=>{
 assert.deepEqual(R.create().starting,{A:48,B:48});
 assert.equal(R.create().units.length,15);
 for(const list of [[4],[4,8],[4,4,8,12],[4,6,8,20]])assert(A.validate(list).ok);
 for(const list of [[],[8],[4,12],[4,4,12,12],[4,4,4,4,4,4,20,20],[4,100]])assert(!A.validate(list).ok);
 assert(!A.validate([4,6],8).ok);assert(!A.validate([4],5).ok);
 assert.throws(()=>R.create([20],[4]),/Mainstay/);
});
test('random exact full-strength lists at every supported budget',()=>{
 const random=rng(1337);
 for(let n=4;n<=96;n+=2){for(let i=0;i<3;i++){const list=A.randomArmy(n,random);assert(A.validate(list,n).ok);assert.equal(A.strength(list),n)}}
 assert.throws(()=>A.randomArmy(47));assert.throws(()=>A.randomArmy(98));
});
test('random selection varies by composition and can exclude previous',()=>{
 const random=rng(8675309),seen=new Set();
 for(let i=0;i<100;i++){const list=A.randomArmy(48,random);seen.add(list.join(','));assert.notDeepEqual(A.randomArmy(48,random,list),list)}
 assert(seen.size>10);assert.deepEqual(A.randomArmy(4,random,[4]),[4]);
});
test('dynamic IDs, starting strengths, and valid saved rosters',()=>{
 const state=R.create([4,6],[4,4,4,4]);
 assert.deepEqual(state.starting,{A:10,B:16});assert.deepEqual(state.units.map(u=>u.id),['A1','A2','B1','B2','B3','B4']);
 assert(A.validGame(state));assert(A.validGame(R.create()));
 const saved=JSON.parse(JSON.stringify(state));saved.units[0].hp=1;assert(A.validGame(saved));saved.starting.A=48;assert(!A.validGame(saved));
 assert.deepEqual(A.fromGame(state,'B'),[4,4,4,4]);assert.deepEqual(V.create('B',7,[4],[6]).game.starting,{A:4,B:6});
});
test('custom armies complete CPU games under unchanged C5 engine',()=>{
 const random=rng(89);
 for(let n=12;n<=60;n+=8){const a=A.randomArmy(n,random),b=A.randomArmy(n+4,random);const result=C.simulate(n,2000,a,b);assert.equal(result.state.phase,'finished');assert(A.validGame(result.state));assert.deepEqual(result.state.starting,{A:n,B:n+4});assert(result.state.round<=6)}
});
