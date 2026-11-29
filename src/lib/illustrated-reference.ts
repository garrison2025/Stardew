// Independent reference-map art direction. The tile mask is read-only.
import {TILE,hash,rect,type TerrainPalette} from './pixel-art.ts';
import {terrainAt,type FarmMap,type Season} from './map-model.ts';
type C=CanvasRenderingContext2D;
const T=TILE;
const shadeCache=new Map<string,string>();
function tint(hex:string,amount:number){const a=Math.round(amount),k=hex+':'+a;const hit=shadeCache.get(k);if(hit)return hit;const n=parseInt(hex.slice(1),16),v='#'+[n>>16&255,n>>8&255,n&255].map(z=>Math.max(0,Math.min(255,z+a)).toString(16).padStart(2,'0')).join('');if(shadeCache.size>2048)shadeCache.clear();shadeCache.set(k,v);return v;}
function oval(c:C,x:number,y:number,w:number,h:number,color:string){for(let j=0;j<Math.round(h);j++){const d=(2*(j+.5)/h)-1;const a=Math.sqrt(Math.max(0,1-d*d))*w/2;rect(c,x+w/2-a,y+j,a*2,1,color)}}
function pebble(c:C,x:number,y:number,w:number,h:number,base:string){
 const dark=tint(base,-42), mid=tint(base,-9), light=tint(base,26);
 oval(c,x,y+1,w,h,dark);oval(c,x+1,y,w-2,h-2,mid);rect(c,x+2,y+1,Math.max(1,w-5),1,light);rect(c,x+w-2,y+Math.floor(h/2),1,Math.max(1,h/2-1),tint(base,-27));
}
function grassTuft(c:C,x:number,y:number,p:TerrainPalette){rect(c,x-1,y+3,5,1,tint(p.detail,-20));rect(c,x,y,1,4,p.detail);rect(c,x+2,y-1,1,5,tint(p.detail,29));rect(c,x+3,y+1,1,2,tint(p.detail,12))}
const blooms=['#743b66','#a95388','#d886b1','#efb9d7','#ffe9e3'];
function crown(c:C,x:number,y:number,w:number,h:number,colors:string[],seed:number,flower:boolean,season:Season){
 // Asymmetric cluster silhouette, layered shadow and mottled highlight pixels.
 const lobes=[[.08,.22,.48,.50],[.37,.12,.56,.55],[.20,.02,.54,.49],[.02,.36,.55,.48],[.46,.35,.52,.44],[.27,.38,.52,.50]];
 for(const [dx,dy,dw,dh] of lobes)oval(c,x+w*dx,y+h*dy,w*dw,h*dh,colors[0]);
 for(const [dx,dy,dw,dh] of lobes)oval(c,x+w*dx+1,y+h*dy,w*dw-2,h*dh-3,colors[1]);
 for(let j=0;j<5;j++){const dx=.12+hash(j,seed,101)*.52,dy=.08+hash(j,seed,102)*.40;oval(c,x+w*dx,y+h*dy,w*.36,h*.28,colors[2]);oval(c,x+w*dx+1,y+h*dy,w*.25,h*.16,colors[3]);}
 for(let j=0;j<(flower?50:32);j++){
  const dx=hash(j,seed,103),dy=hash(j,seed,104);if(((dx-.5)/.45)**2+((dy-.42)/.38)**2>1)continue;
  const px=x+w*dx,py=y+h*dy;rect(c,px,py,2,1,colors[dy<.42?3:2]);rect(c,px+1,py-1,1,1,colors[j%3===0?4:3]);
 }
 if(season==='winter')for(let j=0;j<5;j++)rect(c,x+w*(.18+j*.13),y+h*(.10+(j%2)*.16),w*.15,2,colors[4]);
}
function tree(c:C,x:number,y:number,seed:number,p:TerrainPalette,season:Season){
 const n=hash(x,y,105),w=29+Math.floor(n*9),h=35+Math.floor(hash(x,y,106)*10);
 const xx=x-w/2,yy=y-h,flower=season==='spring'&&n>.70;
 const colors=flower?blooms:p.leaf;
 oval(c,x-w*.44,y-6,w*.9,9,'#1a342c68');
 rect(c,x-3,y-18,7,16,'#533923');rect(c,x-2,y-18,3,14,'#93613c');rect(c,x-1,y-12,1,11,'#c18c51');
 rect(c,x-6,y-4,5,3,'#745036');rect(c,x+3,y-3,5,2,'#795332');
 if(!flower&&n<.25){
  for(let j=0;j<4;j++){const top=yy+j*6,span=w*(.45+j*.18);
   for(let row=0;row<15;row++){const a=Math.max(1,span*(row+2)/30);rect(c,x-a,top+row,a*2,1,colors[0]);rect(c,x-a+1,top+row,Math.max(1,a*1.4-1),1,colors[1]);if(row%3===0)rect(c,x-a+2,top+row,Math.max(1,a*.7),1,colors[3]);}
  }
 }else crown(c,xx,yy,w,h*.79,colors,seed,flower,season);
}
export const REFERENCE_ART_STYLE='layered-pixel-v2';
export function drawIllustratedReference(c:C,map:FarmMap,season:Season,p:TerrainPalette){
 // Pass 1: continuous base texture, with distinct grass, soil, rock and water tiles.
 for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
  const t=terrainAt(map,x,y),px=x*T,py=y*T,n=hash(x,y,107),q=hash(x,y,108),r=hash(x,y,109);
  const base=t==='soil'?p.soil:t==='road'?p.road:t==='water'?p.water:t==='cliff'?p.cliff:t==='forest'?tint(p.grass[0],-22):p.grass[1];
  const tone=tint(base,(n-.5)*(t==='soil'?8:15));
  rect(c,px,py,T,T,tone);
  if(t==='soil'||t==='road'){
   // Fine irregular pixel motifs, rather than a blurred patch gradient.
   for(let j=0;j<7;j++){const dx=Math.floor(hash(x,y,110+j)*15),dy=Math.floor(hash(x,y,120+j)*15);rect(c,px+dx,py+dy,1+(j%3===0&&dx<15?1:0),1,tint(tone,j%2?14:-13));}
   if(q<.11)pebble(c,px+3+Math.floor(r*5),py+5,5,4,tint(base,-19));
   else if(q<.24&&season!=='winter')grassTuft(c,px+4+Math.floor(r*6),py+4,p);
   else if(q<.36){rect(c,px+4,py+4,3,1,tint(base,-15));rect(c,px+3,py+5,1,3,tint(base,-16));rect(c,px+5,py+8,3,1,tint(base,16))}
  }else if(t==='grass'||t==='forest'){
   for(let j=0;j<8;j++){const dx=Math.floor(hash(x,y,130+j)*15),dy=Math.floor(hash(x,y,140+j)*15);rect(c,px+dx,py+dy,1,1+(j%2===0&&dy<15?1:0),tint(tone,j%2?23:-22));}
   if(q<.42)grassTuft(c,px+4+Math.floor(r*5),py+7,p);
   if(season==='spring'&&q<.09){rect(c,px+6,py+7,3,3,'#d88ab5');rect(c,px+7,py+8,1,1,'#ffe8ac')}
  }else if(t==='cliff'){
   // Rock faces interlock in a staggered pattern.
   pebble(c,px,py+1,9,8,p.cliff);pebble(c,px+8,py+3,8,8,tint(p.cliff,8));pebble(c,px+3,py+9,11,7,tint(p.cliff,-9));
  }else if(t==='water'){
   const deep=hash(Math.floor(x/2),Math.floor(y/2),150);
   rect(c,px,py,T,T,tint(p.water,deep<.28?-14:deep<.5?-5:4));
   if(q<.57){rect(c,px+2+Math.floor(r*3),py+4+Math.floor(n*5),7,1,tint(p.water,28));rect(c,px+5,py+7+Math.floor(n*5),4,1,tint(p.water,13))}
  }
 }
 // Pass 2: tile-confined soft margins and sculpted shorelines. The mask stays unchanged.
 for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
  const t=terrainAt(map,x,y),px=x*T,py=y*T;
  const north=terrainAt(map,x,y-1),south=terrainAt(map,x,y+1),west=terrainAt(map,x-1,y),east=terrainAt(map,x+1,y);
  const q=hash(x,y,151);
  if(t==='soil'||t==='road'){
   // Irregular but narrow grass fringe follows the existing legal boundary.
   const adjacent=(v:unknown)=>v==='grass'||v==='forest';
   const green=p.grass[0],edge=tint(green,-18),base=t==='soil'?p.soil:p.road;
   if(adjacent(north))for(let i=0;i<T;i+=2){const d=1+Math.floor(hash(x*T+i,y,152)*3);rect(c,px+i,py,2,d,green);rect(c,px+i,py+d,1,1,edge)}
   if(adjacent(south))for(let i=0;i<T;i+=2){const d=1+Math.floor(hash(x*T+i,y,153)*3);rect(c,px+i,py+T-d,2,d,green);rect(c,px+i,py+T-d-1,1,1,edge)}
   if(adjacent(west))for(let i=0;i<T;i+=2){const d=1+Math.floor(hash(x,y*T+i,154)*3);rect(c,px,py+i,d,2,green);rect(c,px+d,py+i,1,1,edge)}
   if(adjacent(east))for(let i=0;i<T;i+=2){const d=1+Math.floor(hash(x,y*T+i,155)*3);rect(c,px+T-d,py+i,d,2,green);rect(c,px+T-d-1,py+i,1,1,edge)}
   if(north==='cliff')rect(c,px,py,T,3,tint(base,-25)+'88');
  }
  if(t==='cliff'&&south!=='cliff'&&south!=='forest'){rect(c,px,py+13,T,3,tint(p.cliff,-45));rect(c,px+2,py+12,5,1,tint(p.cliff,13));}
  if(t==='water'){
   const a=north!=='water',b=south!=='water',d=west!=='water',e=east!=='water',bank=p.bank,foam=tint(p.water,37);
   if(a){rect(c,px,py,T,3,bank);pebble(c,px,py,8,6,bank);pebble(c,px+8,py,8,6,tint(bank,-8));rect(c,px+2,py+6,8,1,foam)}
   if(b){rect(c,px,py+13,T,3,bank);pebble(c,px,py+10,8,6,bank);pebble(c,px+8,py+11,8,5,tint(bank,6))}
   if(d){rect(c,px,py,3,T,bank);if(q<.7)pebble(c,px,py+5,6,8,bank)}
   if(e){rect(c,px+13,py,3,T,bank);if(q<.7)pebble(c,px+10,py+5,6,8,bank)}
   if(!a&&!b&&!d&&!e&&season!=='winter'&&q<.075){oval(c,px+3,py+5,9,7,'#2e663b');oval(c,px+3,py+4,8,5,'#7da947');rect(c,px+8,py+6,4,1,p.water);if(q<.02){rect(c,px+5,py+3,3,2,'#f1add1');rect(c,px+6,py+3,1,1,'#ffe59f')}}
  }
 }
 // Pass 3: dense, varied woodland canopy, depth sorted by base. Forest only;
 // decorative trees have no object IDs and cannot affect placement.
 for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
  if(terrainAt(map,x,y)!=='forest')continue;
  const gx=Math.floor(x/2),gy=Math.floor(y/2);
  const chosen=x%2===Math.floor(hash(gx,gy,156)*2)&&y%2===Math.floor(hash(gx,gy,157)*2);
  if(!chosen)continue;
  const sx=x*T+8+Math.floor(hash(x,y,158)*7)-3,sy=y*T+14;
  // Keep the tree base inside forest tiles. Edge canopy overhang is visual only.
  tree(c,sx,sy,Math.floor(hash(x,y,159)*100000),p,season);
 }
}
