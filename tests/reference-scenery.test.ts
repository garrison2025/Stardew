import assert from 'node:assert/strict';
import test from 'node:test';
import {BUILTIN_FARMS,builtinFarmMap,builtinFarmPlan} from '../src/lib/builtin-farm-preview.ts';
import {paintTerrain,paintTerrainRect} from '../src/lib/map-model.ts';
import {referenceScenery} from '../src/lib/reference-scenery.ts';

test('illustrated terrain preserves every farm rule and only decorates blocked tiles',()=>{
 for(const farm of BUILTIN_FARMS){
  const original=builtinFarmMap(farm.id);
  const applied=referenceScenery(original);
  assert.notEqual(applied.tiles,original.tiles);
  assert.equal(applied.restrictions,original.restrictions);
  assert.equal(referenceScenery(original),applied);
  const rules=original.restrictions!;
  applied.tiles.forEach((tile,i)=>{
   const blocked=['forest','cliff','water'].includes(tile);
   assert.equal(blocked,rules.access[i]==='N');
   assert.equal(original.tiles[i],rules.till[i]==='T'?'soil':'grass');
  });
  const water=applied.tiles.filter(tile=>tile==='water').length;
  if(farm.id==='local-starplan-0')assert.equal(water,142);
  else if(['local-starplan-1','local-starplan-6'].includes(farm.id))assert.ok(water>1000);
  else assert.equal(water,0);
 }
});

test('private edits on a reference map take precedence over illustration',()=>{
 const base=builtinFarmPlan('local-starplan-0','spring');
 const addedWater=paintTerrain(base,{x:38,y:28},'water');
 const addedPath=paintTerrainRect(addedWater,{x:38,y:29,w:2,h:1},'road');
 const illustrated=referenceScenery(addedPath.map);
 assert.equal(illustrated.tiles[28*80+38],'water');
 assert.equal(illustrated.tiles[29*80+38],'road');
 assert.equal(illustrated.tiles[29*80+39],'road');
 assert.equal(illustrated.restrictions,base.map.restrictions);
});

test('beach illustration distinguishes sandy ground while leaving tillable soil intact',()=>{
 const beach=builtinFarmMap('local-starplan-6');
 const tiles=referenceScenery(beach).tiles;
 const rules=beach.restrictions!;
 assert.ok(tiles.filter(tile=>tile==='road').length>100);
 tiles.forEach((tile,index)=>{
  if(tile==='road'){
   assert.equal(rules.access[index],'C');
   assert.notEqual(rules.till[index],'T');
  }
  if(rules.access[index]==='C'&&rules.till[index]==='T')assert.equal(tile,'soil');
 });
});
