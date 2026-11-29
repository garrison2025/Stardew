import type {RestrictionLayer} from './data-layers';
import {dimensions,itemById,irrigation,type FarmMap,type Season,type Plan,type Placed} from './map-model';
import {TILE,rect,sprite,drawTerrainArt,type TerrainPalette} from './pixel-art';
import {OUTDOOR,OUTDOOR_TILES,drawPackTile} from './art-packs';
import {referenceScenery} from './reference-scenery';
import {objectVisualBounds,useSceneOriginalArt,pixelAlignedSpriteRect} from './scene-object-scale';
import {drawIllustratedReference} from './illustrated-reference.ts';
export {TILE,drawLighting} from './pixel-art';
export type {Light} from './pixel-art';
const sceneryPalettes: Record<Season, TerrainPalette> = {
 spring: {grass:['#4a943e','#69b34e','#92ca66'],leaf:['#244a31','#3a7138','#579a43','#84ba55','#c4da7e'],soil:'#e1ad57',water:'#3a8caa',bank:'#bd8a49',road:'#ddbd83',cliff:'#95703b',detail:'#477e37'},
 summer: {grass:['#609143','#78aa4c','#99c25f'],leaf:['#1c4937','#326b3d','#509148','#80b550','#c0d56c'],soil:'#dfb66b',water:'#327f9e',bank:'#c29956',road:'#e4c58b',cliff:'#91754d',detail:'#4a8037'},
 autumn: {grass:['#b8a14c','#c6ac5c','#d5bc72'],leaf:['#70432c','#9e542d','#c47a36','#e2a64e','#f3d47c'],soil:'#d2a367',water:'#4e8fa6',bank:'#bf9359',road:'#e0bb83',cliff:'#93714d',detail:'#8c7334'},
 winter: {grass:['#bfd1d0','#c8dbd9','#d1dfd9'],leaf:['#284c50','#3d6868','#688487','#9ab4b1','#dfe9df'],soil:'#adb9ba',water:'#6496a4',bank:'#a9b8b3',road:'#c3cacc',cliff:'#697a7e',detail:'#829f9c'},
};

export function drawTerrain(c: CanvasRenderingContext2D, map: FarmMap, season: Season) {
 const painted = referenceScenery(map);
 if(painted===map){drawTerrainArt(c,map,season);return;}
 const palette=sceneryPalettes[season];
 const coastal=map.id==='local-starplan-6'&&season!=='winter';
 drawIllustratedReference(c,painted,season,coastal?{
  ...palette,road:'#e5c78f',soil:'#a56e48',water:'#378f97',bank:'#efdba2',
 }:palette);
}
export function drawItem(c:CanvasRenderingContext2D,o:Placed,season:Season,selected=false,atlas:HTMLImageElement|null=null){
 const image=sprite(o,season);if(!image)return;const d=dimensions(o),v=objectVisualBounds(o),x=o.x*TILE,y=o.y*TILE,w=d.w*TILE,h=d.h*TILE;c.save();c.imageSmoothingEnabled=false;const item=itemById.get(o.itemId);
 if(item?.category==='Buildings'&&d.w>1&&d.h>1){
  rect(c,x+3,y+h-5,w-3,5,'#20242235');
  rect(c,x+w-3,y+7,3,h-10,'#20242222');
 }
 const tile=OUTDOOR_TILES[o.itemId];if(useSceneOriginalArt(o.itemId)||!atlas||!tile||(o.itemId==='flowerbed'&&(season==='autumn'||season==='winter'))||!drawPackTile(c,atlas,OUTDOOR,tile,x,y,w,h)){
  const raw={x:x+v.offsetX*TILE,y:y+v.offsetY*TILE,w:v.w*TILE,h:v.h*TILE};
  const dst=useSceneOriginalArt(o.itemId)?pixelAlignedSpriteRect(raw.x,raw.y,raw.w,raw.h,c.getTransform()):raw;
  c.drawImage(image,dst.x,dst.y,dst.w,dst.h);
 }
 if(selected){c.strokeStyle='#fff2a1';c.lineWidth=1.5;c.strokeRect(x+.75,y+.75,w-1.5,h-1.5)}c.restore();
}
export function drawObjects(c:CanvasRenderingContext2D,plan:Plan,selected:Set<string>,showWater:boolean,showGrid:boolean,ghost:Placed|null,valid:boolean,atlas:HTMLImageElement|null=null,protectedTiles:ReadonlySet<string>|null=null,junimoTiles?:ReadonlySet<string>,garden?:{beeTiles:ReadonlySet<string>;treeTiles:ReadonlySet<string>;conflictTiles:ReadonlySet<string>}|null){
 // Crop the visual scene at map edges; sprite overhang never changes collision.
 c.save();c.beginPath();c.rect(0,0,plan.map.w*TILE,plan.map.h*TILE);c.clip();
 // Surfaces first, then depth-sorted objects; overlays above sprites so coverage remains legible.
 const sorted=[...plan.objects].sort((a,b)=>(a.y+dimensions(a).h)-(b.y+dimensions(b).h));
 for(const o of sorted)if(itemById.get(o.itemId)?.art==='path')drawItem(c,o,plan.season,false,atlas);
 for(const o of sorted)if(itemById.get(o.itemId)?.art!=='path')drawItem(c,o,plan.season,false,atlas);
 if(showWater)for(const k of irrigation(plan)){const [x,y]=k.split(',').map(Number);rect(c,x*TILE,y*TILE,TILE,TILE,'#61c9e94a');rect(c,x*TILE,y*TILE,TILE,1,'#b5f0ee80')}
 if(protectedTiles)for(const key of protectedTiles){const [x,y]=key.split(',').map(Number);rect(c,x*TILE,y*TILE,TILE,TILE,'#efbb4640');rect(c,x*TILE,y*TILE,1,TILE,'#f6d68190')}
 if(junimoTiles)for(const key of junimoTiles){const [x,y]=key.split(',').map(Number);rect(c,x*TILE,y*TILE,TILE,TILE,'#ad87ed38');rect(c,x*TILE,y*TILE,TILE,1,'#e3c6ff70')}
 if(garden){for(const [tiles,color] of [[garden.beeTiles,'#e9b74845'],[garden.treeTiles,'#7bd67b55'],[garden.conflictTiles,'#e66c6caa']] as const)for(const k of tiles){const [x,y]=k.split(',').map(Number);rect(c,x*TILE,y*TILE,TILE,TILE,color)}}
 if(showGrid){c.strokeStyle='#324a3544';c.lineWidth=.4;c.beginPath();for(let x=0;x<=plan.map.w;x++){c.moveTo(x*TILE,0);c.lineTo(x*TILE,plan.map.h*TILE)}for(let y=0;y<=plan.map.h;y++){c.moveTo(0,y*TILE);c.lineTo(plan.map.w*TILE,y*TILE)}c.stroke()}
 for(const o of sorted)if(selected.has(o.id)){const d=dimensions(o);c.strokeStyle='#fff2a1';c.lineWidth=1.5;c.strokeRect(o.x*TILE+.75,o.y*TILE+.75,d.w*TILE-1.5,d.h*TILE-1.5)}
 if(ghost){const d=dimensions(ghost);if(valid){c.save();c.globalAlpha=.65;drawItem(c,ghost,plan.season,false,atlas);c.restore()}rect(c,ghost.x*TILE,ghost.y*TILE,d.w*TILE,d.h*TILE,valid?'#cbe98d45':'#d9545480');c.strokeStyle=valid?'#f1ffd1':'#ffb5a8';c.lineWidth=1;c.strokeRect(ghost.x*TILE+.5,ghost.y*TILE+.5,d.w*TILE-1,d.h*TILE-1)}
 c.restore();
}

export function drawRestrictionLayer(c:CanvasRenderingContext2D,map:FarmMap,layer:RestrictionLayer){
 if(!map.restrictions)return;
 const mask=map.restrictions[layer],colors:Record<string,string>={C:'#69ad7650',B:'#69ad7650',T:'#69ad7650',D:'#a880c980',O:'#e6a34d99',N:'#41495199',W:'#527ebcaa'};
 c.save();for(let i=0;i<mask.length;i++){c.fillStyle=colors[mask[i]];c.fillRect(i%map.w*TILE,Math.floor(i/map.w)*TILE,TILE,TILE)}c.restore();
}
