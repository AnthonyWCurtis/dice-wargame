/* C5 experimental army composition, shared by builder and engine. Full-strength units only. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DiceArmies=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const types=Object.freeze([4,6,8,10,12,20]),maxBudget=96,minBudget=4;
const presets=Object.freeze({A:Object.freeze([4,4,6,6,8,10,10]),B:Object.freeze([4,4,4,4,4,4,12,12])});
const strength=a=>a.reduce((n,d)=>n+d,0), validBudget=n=>Number.isInteger(n)&&n>=minBudget&&n<=maxBudget&&n%2===0;
function validate(a,budget=maxBudget){const errors=[];if(!Array.isArray(a)||!a.length)return {ok:false,errors:['Add at least one unit'],strength:0,count:0,mainstay:0,vanguard:0,apex:0,legendary:0};if(a.some(d=>!types.includes(d)))return {ok:false,errors:['Unsupported dice type (war machines pending)'],strength:0,count:a.length,mainstay:0,vanguard:0,apex:0,legendary:0};
const total=strength(a),n=a.length,m=a.filter(d=>d===4||d===6).length,v=a.filter(d=>d===8||d===10).length,p=a.filter(d=>d===12||d===20).length,l=a.filter(d=>d===20).length;
if(!validBudget(budget))errors.push('Budget must be an even number from 4 to 96');else if(total>budget)errors.push('Strength exceeds '+budget);
if(2*m<n)errors.push('Mainstay must be at least 50%');if(2*v>n)errors.push('Vanguard may be at most 50%');if(4*p>n)errors.push('Apex may be at most 25%');if(l>1)errors.push('At most one D20');
return {ok:errors.length===0,errors,strength:total,count:n,mainstay:m,vanguard:v,apex:p,legendary:l}}
const cache=new Map();
function compositions(budget){if(cache.has(budget))return cache.get(budget);const valid=[];const counts=Array(types.length).fill(0);
function visit(i,left){if(i===types.length){if(left!==0)return;const a=types.flatMap((d,j)=>Array(counts[j]).fill(d));if(validate(a,budget).ok)valid.push(Object.freeze(a));return}const d=types[i],max=Math.min(Math.floor(left/d),d===20?1:Infinity);for(let n=0;n<=max;n++){counts[i]=n;visit(i+1,left-n*d)}}
visit(0,budget);cache.set(budget,valid);return valid}
function randomArmy(budget=48,rng=Math.random,exclude=null){if(!validBudget(budget))throw Error('Choose an even strength budget from 4 to 96');let options=compositions(budget);if(Array.isArray(exclude)&&options.length>1){const signature=[...exclude].sort((a,b)=>a-b).join(',');options=options.filter(a=>a.join(',')!==signature)}if(!options.length)throw Error('No legal army fits that strength');const n=Math.min(options.length-1,Math.max(0,Math.floor(rng()*options.length)));return [...options[n]]}
function roster(a,b){for(const army of [a,b]){const r=validate(army);if(!r.ok)throw Error(r.errors.join('; '))}
return a.map((die,i)=>({id:'A'+(i+1),die})).concat(b.map((die,i)=>({id:'B'+(i+1),die}))).map(u=>({...u,hp:u.die,x:null,y:null,f:u.id[0]==='A'?0:2}))}
function fromGame(s,side){return s.units.filter(u=>u.id[0]===side).map(u=>u.die)}
function validGame(s){if(!s||s.version!==1||!Array.isArray(s.units)||!s.starting)return false;try{const a=fromGame(s,'A'),b=fromGame(s,'B'),original=roster(a,b);return original.length===s.units.length&&s.starting.A===strength(a)&&s.starting.B===strength(b)&&original.every((u,i)=>{const v=s.units[i];return u.id===v.id&&u.die===v.die&&Number.isInteger(v.hp)&&v.hp>=0&&v.hp<=v.die&&Number.isInteger(v.f)&&v.f>=0&&v.f<4&&((v.x===null&&v.y===null)||(Number.isInteger(v.x)&&Number.isInteger(v.y)&&v.x>=1&&v.x<=30&&v.y>=1&&v.y<=20))})}catch{return false}}
return Object.freeze({types,presets,maxBudget,minBudget,strength,validBudget,validate,randomArmy,roster,fromGame,validGame});
});
