// Scene art geometry, in map tiles, independent of stored occupancy.
// Original artwork only. The scenery trees are about 29–38 by 35–45 native pixels;
// use matching tree silhouettes rather than inventory-sized atlas icons.
import {dimensions,visualDimensions,itemById,practiceBuilding,preferredBrush,catalogItemAvailable,type Placed} from './map-model.ts';
export function fullScaleBrush(id:string,practiceTerrain:boolean,showPractice:boolean){
 return preferredBrush(id,practiceTerrain,practiceBuilding(id)?false:showPractice);
}
export function fullScaleCatalogAvailable(id:string,practiceTerrain:boolean,showPractice:boolean){
 return !practiceBuilding(id)&&catalogItemAvailable(id,practiceTerrain,showPractice);
}
export function objectVisualBounds(o:Pick<Placed,'itemId'|'rotation'>){
 const d=dimensions(o),v=visualDimensions(o),i=itemById.get(o.itemId)!;
 let w=v.w,h=v.h;
 // Ground anchors stay unchanged; only the drawn silhouette extends upward.
 if(['oak','pine','observed-tree'].includes(i.id)){w=Math.max(d.w,2.25);h=Math.max(d.h,2.75)}
 else if(i.id.startsWith('observed-bush-')){w=Math.max(d.w,1.5);h=Math.max(d.h,1.5)}
 else if(i.category==='Equipment'){
  if(i.art==='post'||i.art==='machine'||i.art==='bee-house'){w=Math.max(d.w,1.25);h=Math.max(d.h,1.6)}
  else if(i.art==='sprinkler'){w=Math.max(d.w,1.1);h=Math.max(d.h,1.65)}
  else if(i.art==='chest'||i.art==='barrel'){w=Math.max(d.w,1.15);h=Math.max(d.h,1.5)}
 }
 return {w,h,offsetX:(d.w-w)/2,offsetY:d.h-h};
}
export function useSceneOriginalArt(id:string){
 const i=itemById.get(id);
 return i?.category==='Buildings'||i?.category==='Equipment'||i?.art==='tree'||i?.art==='pine';
}

// Snap the destination of native pixel art to the device-pixel lattice. Every
// instance of the same art at the same zoom has the same rounded raster size.
// Collision, camera coordinates and exported native geometry remain unchanged.
export function pixelAlignedSpriteRect(x:number,y:number,w:number,h:number,t:Pick<DOMMatrixReadOnly,'a'|'b'|'c'|'d'|'e'|'f'>){
 if(t.b!==0||t.c!==0||t.a<=0||t.d<=0||![t.a,t.d,t.e,t.f].every(Number.isFinite))return {x,y,w,h};
 return {x:(Math.round(x*t.a+t.e)-t.e)/t.a,y:(Math.round(y*t.d+t.f)-t.f)/t.d,w:Math.max(1,Math.round(w*t.a))/t.a,h:Math.max(1,Math.round(h*t.d))/t.d};
}
