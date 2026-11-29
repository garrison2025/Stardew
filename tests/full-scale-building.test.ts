import test from 'node:test';
import assert from 'node:assert/strict';
import {dimensions,visualDimensions,ITEMS,footprint,placementError,blankLocalMap,catalogItemAvailable,preferredBrush,type Placed} from '../src/lib/map-model.ts';
const o=(itemId:string,x=10,y=10,rotation:0|1=0):Placed=>({id:itemId,itemId,x,y,rotation});
test('real buildings keep ground dimensions and render full height from one base',()=>{
 const expected=[['game-farmhouse',9,5,2],['game-greenhouse',7,6,1],['game-barn',7,4,2],['game-coop',6,3,2],['game-shed',7,3,2],['game-silo',3,3,3]] as const;
 for(const [id,w,h,overhang] of expected){
 const p=o(id);assert.deepEqual(dimensions(p),{w,h});assert.deepEqual(visualDimensions(p),{w,h:h+overhang,overhang});assert.equal(footprint(p).length,w*h);
 assert.equal(placementError(blankLocalMap(40,40),[p],o('seedling',p.x,p.y-1)),null);
 }
 for(const i of ITEMS){const p=o(i.id),base=dimensions(p),visual=visualDimensions(p);assert.equal(visual.w,base.w);assert.equal(visual.h-visual.overhang,base.h);assert.ok(visual.overhang>=0);if(i.category!=='Buildings')assert.equal(visual.overhang,0)}
});
test('hide miniature buildings unless explicitly enabled, including practice landscapes',()=>{
 for(const terrain of [true,false]){
 for(const [id,full] of [['cottage','game-farmhouse'],['barn','game-barn'],['coop','game-coop'],['shed','game-shed'],['greenhouse','game-greenhouse'],['pond','game-fish-pond']]){
 assert.equal(catalogItemAvailable(id,terrain,false),false);assert.equal(catalogItemAvailable(full,terrain,false),true);assert.equal(catalogItemAvailable(id,terrain,true),true);assert.equal(preferredBrush(id,terrain,false),full);assert.equal(preferredBrush(id,terrain,true),id);
 }
 }
 assert.equal(catalogItemAvailable('seedling',true,false),true);assert.equal(catalogItemAvailable('seedling',false,false),false);assert.equal(preferredBrush('wide-sprinkler',false,false),'iridium-sprinkler');
});
test('previously saved practice footprints and rotation remain compatible',()=>{
 assert.deepEqual(dimensions(o('cottage',0,0)),{w:4,h:3});assert.deepEqual(dimensions(o('cottage',0,0,1)),{w:3,h:4});assert.deepEqual(visualDimensions(o('cottage',0,0,1)),{w:3,h:5,overhang:1});
});
