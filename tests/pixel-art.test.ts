import test from 'node:test';import assert from 'node:assert/strict';import {hash,cropShape,palettes,drawTerrainArt,drawLighting} from '../src/lib/pixel-art.ts';import {blankLocalMap} from '../src/lib/map-model.ts';
test('procedural art deterministic and seasonal palettes distinct',()=>{assert.equal(hash(4,8,1),hash(4,8,1));assert.notEqual(hash(4,8,1),hash(4,8,2));assert.equal(new Set(Object.values(palettes).map(p=>p.grass[0])).size,4);assert.equal(cropShape('crop-blueberry'),'berry');assert.equal(cropShape('crop-wheat'),'stalk');assert.equal(cropShape('crop-pumpkin'),'round')});
test('all terrain edge directions drawn without mutating layout',()=>{const map=blankLocalMap(8,8);map.tiles[3*8+3]='water';const before=JSON.stringify(map),calls:number[][]=[];const c={fillStyle:'',fillRect:(...a:number[])=>calls.push(a),save(){},restore(){}} as unknown as CanvasRenderingContext2D;drawTerrainArt(c,map,'spring');assert.equal(JSON.stringify(map),before);for(const edge of [[48,48,16,2],[48,62,16,2],[48,48,2,16],[62,48,2,16]])assert.ok(calls.some(a=>a.join(',')===edge.join(',')));const n=calls.length;drawLighting(c,map,'day');assert.equal(calls.length,n);drawLighting(c,map,'night');assert.equal(calls.length,n+1)});

test('terrain detail is deterministic across passes and distinct across seasons',()=>{
 const map=blankLocalMap(8,8);
 for(let y=0;y<8;y++)for(let x=0;x<8;x++)map.tiles[y*8+x]=(['grass','soil','water','road','forest','cliff'] as const)[(x+2*y)%6];
 const before=JSON.stringify(map);
 function paint(season:'spring'|'summer'|'autumn'|'winter'){
  const calls:unknown[][]=[];
  const recorder={fillStyle:'',fillRect(...args:number[]){calls.push([recorder.fillStyle,...args])},save(){},restore(){}};
  const c=recorder as unknown as CanvasRenderingContext2D;
  drawTerrainArt(c,map,season);
  return calls;
 }
 const spring=paint('spring');assert.deepEqual(paint('spring'),spring);
 assert.notDeepEqual(paint('summer'),spring);assert.notDeepEqual(paint('autumn'),spring);assert.notDeepEqual(paint('winter'),spring);
 assert.equal(JSON.stringify(map),before);
 assert.ok(spring.length<map.w*map.h*90,'decorative paint budget');
});


test('forest edge texture adds deterministic in-tile shading without altering legal terrain',()=>{
 const map=blankLocalMap(8,8);map.tiles[3*8+2]='forest';const before=JSON.stringify(map);
 const calls:{color:string;box:number[]}[]=[];const recorder={fillStyle:'',fillRect(...box:number[]){calls.push({color:recorder.fillStyle,box})},save(){},restore(){}};
 drawTerrainArt(recorder as unknown as CanvasRenderingContext2D,map,'spring');
 assert.ok(calls.some(({color,box})=>color==='#244a3226'&&box[0]===48&&box[1]===48&&box[2]===2&&box[3]===16));
 assert.equal(JSON.stringify(map),before);
});

test('illustrated spring includes flowering canopy pixels while seasons and terrain rules remain independent',()=>{
 const map=blankLocalMap(24,24);map.tiles.fill('forest');const snapshot=JSON.stringify(map);
 const colors=new Set<string>();const recorder={fillStyle:'',fillRect(){colors.add(recorder.fillStyle)}};
 const c=recorder as unknown as CanvasRenderingContext2D;const palette={...palettes.spring,leaf:[...palettes.spring.leaf]};
 drawTerrainArt(c,map,'spring',palette);assert.ok(colors.has('#efb9d0'));assert.ok(colors.has('#fff0da'));assert.equal(JSON.stringify(map),snapshot);
 colors.clear();drawTerrainArt(c,map,'summer',{...palettes.summer});assert.ok(!colors.has('#efb9d0'));assert.equal(JSON.stringify(map),snapshot);
});
