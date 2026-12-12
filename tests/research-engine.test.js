'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../js/research-engine');

test('all scenarios have bounded deterministic outputs over extreme input values',()=>{
 for(const species of Object.keys(E.species))for(const strategy of ['clone','proxy','conserve'])for(const n of [0,50,100]){
  const input={species,strategy,values:Object.fromEntries(E.controls.map(c=>[c.key,n]))},r=E.evaluate(input);
  assert.deepEqual(r,E.evaluate(input));assert.ok(r.scores.every(s=>Number.isInteger(s)&&s>=0&&s<=100));assert.equal(r.minimum,Math.min(...r.scores));
 }
});
test('no amount of planning invents a dinosaur genome',()=>{
 const r=E.evaluate({species:'dinosaur',values:Object.fromEntries(E.controls.map(c=>[c.key,100]))});
 assert.deepEqual(r.scores.slice(0,3),[0,0,0]);assert.ok(r.blockers.length);assert.equal(r.decision,'İlerleme gerekçesi yetersiz');
});
test('cloning without a preserved cell is blocked, but the hypothetical biobank avoids this specific block',()=>{
 const a=E.evaluate({species:'mammoth',strategy:'clone'}),b=E.evaluate({species:'biobank',strategy:'clone'});
 assert.equal(a.scores[1],0);assert.ok(a.blockers.some(s=>s.includes('hücre')));assert.ok(!b.blockers.some(s=>s.includes('hücre')));
});
test('best teaching scores still never assert successful de-extinction',()=>{
 for(const species of Object.keys(E.species)){
 const r=E.evaluate({species,values:Object.fromEntries(E.controls.map(c=>[c.key,100]))});
 assert.ok(['Ek kanıt gerekli','İlerleme gerekçesi yetersiz'].includes(r.decision));
 }
});
test('reference imputation fills unknowns without increasing observed evidence',()=>{
 const a=E.assemble({fill:false}),b=E.assemble({fill:true});
 assert.equal(a.filter(x=>x.kind==='observed').length,b.filter(x=>x.kind==='observed').length);
 assert.equal(a.filter(x=>x.kind==='unknown').length,b.filter(x=>x.kind==='inferred').length);
 assert.ok(a.some(x=>x.base==='?'));assert.ok(b.every(x=>x.base!=='?'));
});
test('consensus refuses ambiguous tied reads and marks supported conflicts',()=>{
 const a=E.assemble();assert.equal(a[5].kind,'observed');assert.equal(a[5].conflict,true);assert.equal(a[12].kind,'unknown');assert.equal(a[4].kind,'observed');
});
test('known contamination can create apparently observed bases with no clean coverage',()=>{
 const a=E.assemble({filter:true,minDepth:1}),b=E.assemble({filter:false,minDepth:1});
 assert.equal(a[15].kind,'unknown');assert.equal(b[15].kind,'observed');assert.equal(b[15].base,'G');
});
test('higher depth requirement does not manufacture evidence',()=>{
 const a=E.assemble({minDepth:1}),b=E.assemble({minDepth:3});assert.ok(b.filter(x=>x.kind==='observed').length<=a.filter(x=>x.kind==='observed').length);
});
test('sensitivity respects caps and does not mutate baseline input',()=>{
 const x=E.normalize({values:{coverage:100}}),copy=JSON.stringify(x);const s=E.sensitivity(x);
 assert.equal(JSON.stringify(x),copy);assert.equal(s.find(x=>x.key==='coverage').actualChange,0);assert.equal(s.find(x=>x.key==='coverage').delta,0);
});
test('increasing one positive input cannot reduce any readiness score',()=>{
 const a=E.normalize();for(const c of E.controls){const b=E.normalize(a);b.values[c.key]+=10;assert.ok(E.evaluate(b).scores.every((n,i)=>n>=E.evaluate(a).scores[i]));}
});
test('low welfare and habitat are explicit stop conditions',()=>{
 const r=E.evaluate({values:{welfare:0,habitat:0}});assert.equal(r.blockers.length,2);
});
test('population recurrence matches hand-computed first generation and retains less with smaller Ne',()=>{
 assert.equal(E.diversity(10)[1].retained,95);assert.equal(E.diversity(10)[0].retained,100);
 assert.ok(E.diversity(4)[20].retained<E.diversity(100)[20].retained);
 assert.ok(E.diversity(4).every((v,i,a)=>i===0||v.retained<a[i-1].retained));
});
test('corrupt and unsupported values are normalized',()=>{
 const x=E.normalize({species:'__proto__',strategy:'invent',values:{coverage:Infinity,habitat:-40,diversity:1000}});
 assert.equal(x.species,'mammoth');assert.equal(x.strategy,'proxy');assert.equal(x.values.coverage,0);assert.equal(x.values.habitat,0);assert.equal(x.values.diversity,100);
});
test('report includes reproducible inputs, limitations, notes and sources',()=>{
 const r=E.report({species:'dinosaur'},'Kanıt yokluğunu korudum.');
 assert.ok(r.includes('Kanıt yokluğunu korudum.'));assert.ok(r.includes('başarı yüzdesi'));assert.ok(r.includes('0.35'));assert.ok(r.includes('https://'));assert.ok(r.includes('doğrulanmış genom'));
});
