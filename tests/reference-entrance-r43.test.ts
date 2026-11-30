import test from 'node:test';import assert from 'node:assert/strict';
import {restrictionMaskMap,placementError,decodePlan,moveSelection,paintTerrain,paintTerrainRect,type Placed,type Plan} from '../src/lib/map-model.ts';
import {walkableGrid,analyzeFarmAccess} from '../src/lib/farm-access.ts';
const base={...restrictionMaskMap('5200a',80,65),id:'local-starplan-0'};
const item=(itemId:string,x:number,y:number):Placed=>({id:itemId,itemId,x,y,rotation:0});
test('known entrances reserve a buildable tile or an existing walkable path in either placement order',()=>{for(const [id,dx,dy] of [['game-coop',1,3],['game-barn',1,4],['game-shed',3,3]] as const){const o=item(id,10,10),door=item('chest',10+dx,10+dy),path=item('wood-path',10+dx,10+dy);assert.equal(placementError(base,[],o),null);assert.match(placementError(base,[o],door)!,/entrance/);assert.match(placementError(base,[door],o)!,/entrance/);assert.equal(placementError(base,[path],o),null);assert.equal(placementError(base,[o],path),null);const p:Plan={schema:2,map:base,season:'spring',objects:[o,door]};assert.deepEqual(decodePlan(p),p);const d=analyzeFarmAccess(p,{x:0,y:0}).buildings[0];assert.equal(d.approach,'entrance approach');assert.equal(d.distance,null);}});
test('non-buildable door tiles need a path and inaccessible footprints fail new placement',()=>{const i=13*80+11,r=base.restrictions!,build=r.build.slice(0,i)+'N'+r.build.slice(i+1),map={...base,restrictions:{...r,build}};const o=item('game-coop',10,10);assert.match(placementError(map,[],o)!,/entrance/);assert.equal(placementError(map,[item('wood-path',11,13)],o),null);const k=10*80+10,access=r.access.slice(0,k)+'N'+r.access.slice(k+1);assert.match(placementError({...base,restrictions:{...r,access}},[],o)!,/accessible/);});
test('mailbox is solid in reference walking diagnostics',()=>{const p:Plan={schema:2,map:base,season:'spring',objects:[item('game-farmhouse',10,10)]};assert.equal(walkableGrid(p)[14*80+19],0);});

import {pasteObjects} from '../src/lib/map-batch.ts';
import {builtinFarmMap} from '../src/lib/builtin-farm-preview.ts';
test('moving and pasting coop and entrance path is independent of object order',()=>{
 const map=builtinFarmMap('local-starplan-0'),coop=item('game-coop',10,30),path=item('wood-path',11,33);
 const dest={x:32,y:8};
 for(const objects of [[coop,path],[path,coop]]){const plan:Plan={schema:2,map,season:'spring',objects};const moved=moveSelection(plan,new Set(objects.map(o=>o.id)),dest.x,dest.y);
 assert.equal(moved.objects.find(o=>o.itemId==='game-coop')?.x,32);assert.equal(moved.objects.find(o=>o.itemId==='wood-path')?.y,11);
 const pasted=pasteObjects({...plan,objects:[]},objects.map(o=>({...o,x:o.x-10,y:o.y-30})),dest);assert.equal(pasted.objects.length,2);
 assert.doesNotThrow(()=>paintTerrainRect(moved,{x:0,y:0,w:1,h:1},'soil'));
 assert.throws(()=>paintTerrain(moved,{x:33,y:11},'water'),/invalidate|Remove the object/);
 assert.throws(()=>moveSelection(moved,new Set([path.id]),10,30),/entrance/);
 }
});
