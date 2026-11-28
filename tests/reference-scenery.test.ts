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
  assert.equal(water,farm.id==='local-starplan-0'?142:0);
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
