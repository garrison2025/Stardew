import test from 'node:test';
import assert from 'node:assert/strict';
import {validateManifest,registerAdapter,getAdapter,observedValue,type DataManifest,type SourceRecord,type GameRulesAdapter,type Feature,type ProgressEntry} from '../src/lib/contracts.ts';
import {geodeTargetRows,planGeodeTargets} from '../src/lib/geode-targets.ts';
import {GEODE_TYPES} from '../src/lib/geode-prediction.ts';
import {referenceFishRoute,matchesFishReference} from '../src/lib/fish-conditions.ts';
import {fairReferenceCandidate} from '../src/lib/fair-samples.ts';
import {decodeReferenceBinding,REFERENCE_PACK_ID} from '../src/lib/reference-pack.ts';
import {decodeBackup} from '../src/lib/workspace-backup.ts';

test('manifest rejects unsupported versions, hashes, metadata and nonapproved sources',()=>{
 const manifest:DataManifest={schemaVersion:1,gameVersion:'0.0.1',platform:'synthetic-test',rulesVersion:'test',dataHash:'a'.repeat(64),fixtureHash:'b'.repeat(64),features:['planner'],sourceIds:['test']};
 const source:SourceRecord={id:'test',url:'https://example.org/',retrievedAt:'2026-11-29',rights:'approved',evidence:'synthetic unit fixture only'};
 assert.deepEqual(validateManifest(manifest,[source]),[]);
 for(const invalid of [{schemaVersion:2},{gameVersion:'0.0'},{dataHash:'bad'},{fixtureHash:'bad'},{platform:''},{rulesVersion:''},{features:[]},{sourceIds:[]},{features:['planner','planner']}]){
  assert.ok(validateManifest({...manifest,...invalid} as DataManifest,[source]).length>0);
 }
 assert.ok(validateManifest(manifest,[]).length);
 for(const bad of [{rights:'pending'},{rights:'rejected'},{evidence:''},{url:''},{retrievedAt:''}])assert.ok(validateManifest(manifest,[{...source,...bad} as SourceRecord]).length);
 const unsupported=()=>({status:'unsupported' as const,reason:'test'});
 const adapter:GameRulesAdapter={version:manifest,features:new Set<Feature>(['planner']),parseSave:async()=>unsupported(),progress:unsupported,predict:unsupported,calculateCrop:unsupported,scoreFair:unsupported};
 assert.throws(()=>registerAdapter(adapter,manifest,[]));
 assert.throws(()=>registerAdapter({...adapter,version:{...manifest,platform:'wrong'}},manifest,[source]));
 assert.throws(()=>registerAdapter({...adapter,features:new Set<Feature>(['skills'])},manifest,[source]));
 registerAdapter(adapter,manifest,[source]);
 assert.equal(getAdapter(manifest,'planner').status,'supported');
 assert.equal(getAdapter(manifest,'skills').status,'unsupported');
 assert.equal(getAdapter({...manifest,platform:'other'},'planner').status,'unsupported');
 const entry:ProgressEntry={entityId:'test',scope:'farm',scopeId:'test',observed:{status:'unknown',reason:'synthetic'},rulesVersion:'test'};
 assert.equal(observedValue(entry).status,'unknown');
 assert.deepEqual(observedValue({...entry,override:{status:'known',value:false,source:'manual',at:'2026-11-29'}}),{status:'known',value:false,source:'manual',at:'2026-11-29'});
});
test('geode target planner rejects invalid stock and counts unique known targets',()=>{
 const input={gameId:'123456789',playerId:'987654321',opened:0,mineLevel:120,legacy:false,qiBeans:false};
 const stock=Object.fromEntries(GEODE_TYPES.map(t=>[t,0])) as Record<(typeof GEODE_TYPES)[number],number>;
 const rows=geodeTargetRows(input,20),target=rows[0].museumId!;
 assert.throws(()=>geodeTargetRows(input,20,['not-a-museum-item']));
 assert.throws(()=>geodeTargetRows(input,20,undefined,'not-a-museum-item'));
 assert.deepEqual(geodeTargetRows(input,20,[]),[]);
 assert.ok(geodeTargetRows(input,20,[target]).every(r=>r.museumId===target));
 for(const invalid of [-1,101,1.5,NaN])assert.throws(()=>planGeodeTargets(input,20,{...stock,Geode:invalid},[]));
 assert.throws(()=>planGeodeTargets(input,20,stock,['not-a-museum-item']));
 const result=planGeodeTargets(input,20,stock,[target,target]);
 assert.equal(result.matched,0);assert.deepEqual(result.unmatched,[target]);assert.equal(result.steps.length,0);
});
test('fish reference respects weather, method and exclusive end time',()=>{
 const fish=(hint?:string)=>({hint} as Parameters<typeof referenceFishRoute>[0]);
 const filter={location:'River',weather:'rain',time:12*60,includeUnknown:false,method:'other'};
 assert.equal(matchesFishReference(fish('River rain noon–midnight'),filter),true);
 assert.equal(matchesFishReference(fish('River rain noon–midnight'),{...filter,time:24*60}),false);
 assert.equal(matchesFishReference(fish('River rain 6pm–2am'),{...filter,time:25*60}),true);
 assert.equal(matchesFishReference(fish('Ocean rain anytime'),filter),false);
 assert.equal(matchesFishReference(fish('River sunny anytime'),filter),false);
 assert.equal(matchesFishReference(fish('River anytime'),{...filter,includeUnknown:true}),true);
 assert.equal(matchesFishReference(fish('River rain crab pot'),filter),false);
 assert.equal(matchesFishReference(fish('River rain crab pot'),{...filter,method:'pot',includeUnknown:true}),true);
 assert.equal(matchesFishReference(fish('River rain anytime'),{...filter,method:'pot'}),false);
 assert.equal(matchesFishReference(fish(),{...filter,location:'',weather:'all',time:null}),true);
 assert.equal(matchesFishReference(fish('River rain'),filter),false);
 assert.equal(matchesFishReference(fish('River rain'),{...filter,includeUnknown:true}),true);
});
test('reference sample and workspace backup reject invalid input before restoration',()=>{
 assert.equal(fairReferenceCandidate(0).price,125);assert.throws(()=>fairReferenceCandidate(-1));assert.throws(()=>fairReferenceCandidate(8));
 const backup=(records:unknown)=>({schema:1,createdAt:'2026-11-29T00:00:00Z',records});
 assert.throws(()=>decodeBackup(null));assert.throws(()=>decodeBackup([]));assert.throws(()=>decodeBackup({schema:2}));assert.throws(()=>decodeBackup({...backup({}),createdAt:'invalid'}));
 assert.throws(()=>decodeBackup(backup([])));assert.throws(()=>decodeBackup(backup(Object.fromEntries(Array.from({length:33},(_,i)=>['x'+i,{}])))));
 assert.throws(()=>decodeBackup(backup({unknown:{}})));
 assert.throws(()=>decodeBackup(backup({'skills-v1':{xp:[0],mastery:0}})));
 assert.throws(()=>decodeBackup(backup({'perfection-v1':{values:{unsupported:1},waivers:0}})));
 assert.throws(()=>decodeBackup(backup({'checklist:tracker':[{id:'a'}]})));
 assert.deepEqual(decodeBackup(backup({'skills-v1':{xp:[0,0,0,0,0],mastery:0}})).records['skills-v1'],{xp:[0,0,0,0,0],mastery:0});
});

test('reference pack migration accepts previous R34, R35, R36 and R37 bindings and preserves their identity',()=>{
 assert.equal(REFERENCE_PACK_ID,'ref-pc-1.6.15-20261212-r44');assert.equal(decodeReferenceBinding('ref-pc-1.6.15-20261130-r43'),'ref-pc-1.6.15-20261130-r43');
 assert.equal(decodeReferenceBinding('ref-pc-1.6.15-20261130-r42'),'ref-pc-1.6.15-20261130-r42');
 assert.equal(decodeReferenceBinding('ref-pc-1.6.15-20261129-r37'),'ref-pc-1.6.15-20261129-r37');
 assert.equal(decodeReferenceBinding('ref-pc-1.6.15-20261129-r36'),'ref-pc-1.6.15-20261129-r36');
 assert.equal(decodeReferenceBinding('ref-pc-1.6.15-20261129-r35'),'ref-pc-1.6.15-20261129-r35');
 assert.equal(decodeReferenceBinding('ref-pc-1.6.15-20261128-r34'),'ref-pc-1.6.15-20261128-r34');
 assert.equal(decodeReferenceBinding(REFERENCE_PACK_ID),REFERENCE_PACK_ID);
 assert.equal(decodeReferenceBinding(undefined),undefined);
 assert.throws(()=>decodeReferenceBinding('unknown-pack'));
});
