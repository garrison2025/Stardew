import assert from 'node:assert/strict';
import test from 'node:test';
import {BUILTIN_FARMS,builtinFarmMap} from '../src/lib/builtin-farm-preview.ts';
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
