import test from 'node:test';
import assert from 'node:assert/strict';
import {dimensions,footprint,type Placed} from '../src/lib/map-model.ts';
import {objectVisualBounds,fullScaleBrush,fullScaleCatalogAvailable,useSceneOriginalArt} from '../src/lib/scene-object-scale.ts';
const p=(itemId:string):Placed=>({id:itemId,itemId,x:20,y:20,rotation:0});
test('legacy miniature buildings are never offered for new placement, even with practice objects enabled',()=>{
 for(const [id,full] of [['cottage','game-farmhouse'],['barn','game-barn'],['coop','game-coop'],['shed','game-shed'],['greenhouse','game-greenhouse'],['pond','game-fish-pond']]){
 for(const practice of [true,false])for(const show of [true,false]){
 assert.equal(fullScaleBrush(id,practice,show),full);assert.equal(fullScaleCatalogAvailable(id,practice,show),false);assert.equal(fullScaleCatalogAvailable(full,practice,show),true);
 }
 }
 assert.deepEqual(dimensions(p('cottage')),{w:4,h:3});
});
test('scene objects use map-size silhouettes anchored to their existing ground footprint',()=>{
 for(const id of ['game-farmhouse','game-greenhouse','game-barn','oak','pine','observed-tree','machine-keg','bee-house','iridium-sprinkler','chest','scarecrow']){
 const o=p(id),d=dimensions(o),v=objectVisualBounds(o);
 assert.equal(v.offsetY+v.h,d.h);assert.equal(v.offsetX+v.w/2,d.w/2);assert.ok(v.h>d.h);assert.ok(v.w>=d.w);assert.equal(footprint(o).length,d.w*d.h);assert.equal(useSceneOriginalArt(id),true);
 }
 assert.deepEqual(objectVisualBounds(p('oak')),{w:2.25,h:2.75,offsetX:-.125,offsetY:-.75});
 assert.deepEqual(objectVisualBounds(p('stone-path')),{w:1,h:1,offsetX:0,offsetY:0});
 assert.deepEqual(objectVisualBounds(p('crop-parsnip')),{w:1,h:1,offsetX:0,offsetY:0});
});

test('readable single-tile sprinkler sprites remain anchored and occupy exactly one ground tile',()=>{
 for(const id of ['basic-sprinkler','quality-sprinkler','iridium-sprinkler','nozzle-iridium']){
 const o=p(id),v=objectVisualBounds(o);assert.equal(v.w,1.1);assert.equal(v.h,1.65);assert.ok(Math.abs(v.offsetY+v.h-1)<1e-10);assert.equal(footprint(o).length,1);
 }
});

test('representative additional buildings, trees and machinery have stable full-sized bounds',()=>{
 for(const id of ['game-coop','game-shed','game-silo','game-barn','pine','oak','machine-keg','machine-jar','machine-dehydrator','scarecrow','bee-house','quality-sprinkler']){
  const o=p(id),d=dimensions(o),v=objectVisualBounds(o);
  assert.ok(v.w>=d.w&&v.h>=d.h,id);assert.ok(Math.abs(v.offsetY+v.h-d.h)<1e-9,id);assert.equal(useSceneOriginalArt(id),true,id);
 }
});
