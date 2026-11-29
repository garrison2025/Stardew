import test from 'node:test';import assert from 'node:assert/strict';import {drawIllustratedReference,REFERENCE_ART_STYLE} from '../src/lib/illustrated-reference.ts';import {palettes} from '../src/lib/pixel-art.ts';import {BUILTIN_FARMS,builtinFarmMap} from '../src/lib/builtin-farm-preview.ts';import {referenceScenery} from '../src/lib/reference-scenery.ts';
function paint(id:string,season:'spring'|'summer'|'autumn'|'winter'){
 const original=builtinFarmMap(id),map=referenceScenery(original),before=JSON.stringify(original),paintedBefore=JSON.stringify(map);
 const colors=new Set<string>();let calls=0,signature=2166136261;
 const ctx={fillStyle:'',fillRect(x:number,y:number,w:number,h:number){colors.add(ctx.fillStyle);calls++;signature=Math.imul(signature^(x*31+y*17+w*7+h),16777619);for(let j=0;j<ctx.fillStyle.length;j++)signature=Math.imul(signature^ctx.fillStyle.charCodeAt(j),16777619);}};
 drawIllustratedReference(ctx as unknown as CanvasRenderingContext2D,map,season,palettes[season]);
 assert.equal(JSON.stringify(original),before);assert.equal(JSON.stringify(map),paintedBefore);assert.ok(calls<map.w*map.h*200,'render call budget');
 return {calls,signature,colors};
}
test('all eight reference farms use independent deterministic illustrated terrain without changing masks',()=>{assert.equal(REFERENCE_ART_STYLE,'layered-pixel-v2');for(const farm of BUILTIN_FARMS){const one=paint(farm.id,'spring'),two=paint(farm.id,'spring');assert.equal(one.signature,two.signature);assert.ok(one.colors.size>30);assert.equal(one.calls,two.calls)}});
test('spring woodland blossom palette and seasonal renders are distinct',()=>{const one=paint('local-starplan-0','spring');assert.ok(one.colors.has('#efb9d7'));assert.ok(one.colors.has('#ffe9e3'));for(const season of ['summer','autumn','winter'] as const){const p=paint('local-starplan-0',season);assert.notEqual(p.signature,one.signature);assert.ok(!p.colors.has('#efb9d7'))}});
