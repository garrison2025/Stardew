import test from 'node:test';
import assert from 'node:assert/strict';
import {pixelAlignedSpriteRect} from '../src/lib/scene-object-scale.ts';
test('matching buildings rasterize to the same device-pixel dimensions at fractional zoom',()=>{
 for(const a of [.18,.6836538461538462,1,1.3673076923076924,2,3.1]){
  const t={a,b:0,c:0,d:a,e:13.7,f:-9.4};
  const first=pixelAlignedSpriteRect(59*16,10*16,144,112,t);
  const second=pixelAlignedSpriteRect(20*16,30*16,144,112,t);
  for(const [x,y,w,h] of [[first.x,first.y,first.w,first.h],[second.x,second.y,second.w,second.h]]){
   for(const n of [x*a+t.e,y*a+t.f,w*a,h*a])assert.ok(Math.abs(n-Math.round(n))<1e-8);
  }
  assert.equal(first.w,second.w);assert.equal(first.h,second.h);
  assert.ok(Math.abs((first.x-59*16)*a)<=.50000001);assert.ok(Math.abs((first.y-10*16)*a)<=.50000001);
 }
});
test('native PNG transform preserves exact map geometry and unsupported transforms fall back',()=>{
 assert.deepEqual(pixelAlignedSpriteRect(944,160,144,112,{a:1,b:0,c:0,d:1,e:0,f:0}),{x:944,y:160,w:144,h:112});
 assert.deepEqual(pixelAlignedSpriteRect(944,160,144,112,{a:1,b:1,c:0,d:1,e:0,f:0}),{x:944,y:160,w:144,h:112});
});
