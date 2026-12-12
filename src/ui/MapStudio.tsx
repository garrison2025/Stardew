import ObservedFarmPreview from './ObservedFarmPreview';
import LayoutExamplePreview from './LayoutExamplePreview';
import {restrictionCounts,type RestrictionLayer} from '../lib/data-layers';
import {BUILTIN_FARMS,builtinFarmMap,builtinFarmPlan} from '../lib/builtin-farm-preview';
import {loadCompactFarm,referenceFarmId,referenceFarmMismatch,STARPLAN_REFERENCE_DIR} from '../lib/compact-farm-identity';
import {screenshotGrids,type GridCandidate} from '../lib/screenshot-grids';
import React,{useState,useRef,useEffect,useMemo,lazy,Suspense} from 'react';

import BuildingGeometryDiagnostic from './BuildingGeometryDiagnostic';
import FarmAccessDiagnostic from './FarmAccessDiagnostic';
import {junimoCoverage} from '../lib/junimo-coverage';
import {gardenDiagnostics} from '../lib/garden-diagnostics';
import ScreenshotBounds,{type ImageBounds} from './ScreenshotBounds';
import {OUTDOOR,type ArtMode} from '../lib/art-packs';
import {useArtPack} from './useArtPack';
import {emptyInterior} from '../lib/indoor-model';
import {LAYOUT_PRESETS,REFERENCE_LAYOUT_PRESETS,loadLayoutExample,layoutReferenceSummary,type AnyPresetId} from '../lib/layout-presets';
import {scarecrowCoverage,ITEMS,MAPS,SEASONS,TERRAIN,originalMap,roomForItem,attachInterior,blankLocalMap,paintTerrain,paintTerrainRect,validateCalibration,itemById,dimensions,occupancy,placementError,moveSelection,applyGreenhouseGroundTransition,irrigation,newPlan,demoPlan,decodePlan,decodeMap,dataLayersMap,posKey,type Plan,type Placed,type Point,type Season,type Terrain,type Calibration} from '../lib/map-model';
import {sprinklerIds,type SprinklerId,type IrrigationProposal,type IrrigationOptions} from '../lib/irrigation-optimizer';
import {REFERENCE_ART_STYLE} from '../lib/illustrated-reference';
import {objectVisualBounds,fullScaleBrush,fullScaleCatalogAvailable} from '../lib/scene-object-scale';
import {TILE,drawTerrain,drawRestrictionLayer,drawItem,drawObjects,drawLighting,type Light} from '../lib/map-renderer';
import {bounds,selectRect,copyObjects,pasteObjects,fillRect,type Rect} from '../lib/map-batch';
import {pinchCamera,distance,screenTile,type ScreenPoint} from '../lib/map-gestures';
import {waterSamples,paintEnvironment,type Weather} from '../lib/map-effects';
import {referenceScenery} from '../lib/reference-scenery';
import {readLocal,writeSceneBook,download} from '../lib/local';
import {BOOK_KEY,MAX_PROJECTS,activeProject,latestPlan,makeBook,decodeBook,checkpoint,addProject,switchProject,removeProject,renameProject,type SceneBook} from '../lib/scene-projects';
import {encodeShare,decodeShare} from '../lib/scene-share';
import {buildFarmImport,observedFarmBounds,suggestedFarmGrid,VANILLA_FARM_GRIDS,supportedVersion,type SaveSnapshot} from '../lib/save-model';
const IndoorStudio=lazy(()=>import('./IndoorStudio'));
const LayoutGallery=lazy(()=>import('./LayoutGallery'));
const ItemIcon=React.memo(function ItemIcon({id,season,atlas}:{id:string;season:Season;atlas:HTMLImageElement|null}){const ref=useRef<HTMLCanvasElement>(null);useEffect(()=>{const c=ref.current?.getContext('2d');if(!c)return;c.clearRect(0,0,48,48);const o:Placed={id:'icon',itemId:id,x:0,y:0,rotation:0},d=objectVisualBounds(o),scale=36/(Math.max(d.w,d.h)*TILE);c.save();c.translate((48-d.w*TILE*scale)/2-d.offsetX*TILE*scale,(48-d.h*TILE*scale)/2-d.offsetY*TILE*scale);c.scale(scale,scale);drawItem(c,o,season,false,atlas);c.restore()},[id,season,atlas]);return <canvas ref={ref} width={48} height={48} aria-hidden="true"/>});
const MapThumbnail=React.memo(function MapThumbnail({id,season}:{id:string;season:Season}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const map=BUILTIN_FARMS.some(f=>f.id===id)?builtinFarmMap(id):originalMap(id),ctx=ref.current?.getContext('2d');
  if(!ctx)return;
  const width=map.w*TILE,height=map.h*TILE,scale=Math.min(96/width,64/height);
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,96,64);
  ctx.setTransform(scale,0,0,scale,(96-width*scale)/2,(64-height*scale)/2);
  drawTerrain(ctx,map,season);
 },[id,season]);
 return <canvas ref={ref} width={96} height={64} className="landscape-thumb" aria-hidden="true"/>;
});
type Mode='place'|'erase'|'select'|'move'|'pan'|'terrain'|'box'|'fill'|'paste';
const workbenchIcons:Record<string,string>={
 place:'M12 20H4v-4L16 4l4 4-12 12M14 6l4 4',
 select:'M5 3l14 10-7 1-3 7L5 3z',
 erase:'M4 13l9-10 7 6-9 11H9zM7 10l8 7M11 20h10',
 pan:'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
 terrain:'M3 18l5-8 4 4 4-9 5 13H3z',
 box:'M4 4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m0-6V4',
 fill:'M4 11l8-8 8 8-8 8zM4 11h16M19 15c-2 3-2 4 0 5 2-1 2-2 0-5',
 paste:'M9 5H5v16h14V5h-4M9 3h6v5H9zM8 13h8M8 17h6',
 undo:'M9 5L4 10l5 5M4 10h9a6 6 0 0 1 6 6v3',
 redo:'M15 5l5 5-5 5m5-5h-9a6 6 0 0 0-6 6v3',
 settings:'M4 6h16M4 12h16M4 18h16M9 4v4m6 2v4m-5 2v4',
 layout:'M3 4h18v16H3zM3 10h18M10 10v10',
 library:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
 focus:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6',
 grid:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
 water:'M12 3c-3 4-7 8-7 12a7 7 0 0 0 14 0c0-4-4-8-7-12zM8 15a4 4 0 0 0 4 4',
 shield:'M12 3l8 3v6c0 5-5 8-8 9-3-1-8-4-8-9V6zM8 12l3 3 5-6',
 project:'M3 7h7l2 3h9v10H3zM3 7V4h7l2 3h7',
 spring:'M12 20v-8M12 12c-6 0-8-3-8-7 5 0 8 2 8 7M12 12c6 0 8-3 8-7-5 0-8 2-8 7',
 summer:'M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2 2m8.8 8.8 2 2M5.6 18.4l2-2m8.8-8.8 2-2M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
 autumn:'M4 19c2-8 5-12 16-15-1 11-5 16-12 15M4 20l11-11',
 winter:'M12 3v18M4 7l16 10M4 17 20 7M9 5l3 3 3-3M9 19l3-3 3 3'
};
function WorkbenchIcon({name}:{name:string}){return <svg className="workbench-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={workbenchIcons[name]||workbenchIcons.grid}/></svg>}

type View={x:number;y:number;scale:number};
const STANDARD_FARM = 'local-starplan-0';
const starterPlan = () => builtinFarmPlan(STANDARD_FARM, 'spring', true);
const draftKey=()=> 'field-farm-tab-draft-v1:'+location.pathname+location.search;
const draftLimit=2*1024*1024;
const isPublicDraft=(plan:Plan)=>BUILTIN_FARMS.some(f=>f.id===plan.map.id)||MAPS.some(m=>m.id===plan.map.id);

function SharedMapPreview({plan}: {plan: Plan}) {
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,context=canvas?.getContext('2d');
  if(!canvas||!context)return;
  const scale=Math.min(300/(plan.map.w*TILE),192/(plan.map.h*TILE));
  canvas.width=Math.round(plan.map.w*TILE*scale);
  canvas.height=Math.round(plan.map.h*TILE*scale);
  context.setTransform(canvas.width/(plan.map.w*TILE),0,0,canvas.height/(plan.map.h*TILE),0,0);
  context.imageSmoothingEnabled=false;
  drawTerrain(context,plan.map,plan.season);
  drawObjects(context,plan,new Set(),false,false,null,true);
 },[plan]);
 return <canvas ref={ref} role="img" aria-label={'Shared farm map: '+plan.map.name} style={{maxWidth:'100%',height:'auto',imageRendering:'pixelated'}}/>;
}
export default function MapStudio({workspace,editorActive=true}:{workspace:boolean;editorActive?:boolean}){
 const [plan,setPlan]=useState<Plan>(starterPlan),[ready,setReady]=useState(!workspace),[past,setPast]=useState<Plan[]>([]),[future,setFuture]=useState<Plan[]>([]),[mode,setMode]=useState<Mode>('select'),[chosenItem,setItem]=useState('crop-parsnip'),[brushRotation,setRotation]=useState<0|1>(0),[selection,setSelection]=useState<Set<string>>(new Set()),[appendSelection,setAppendSelection]=useState(false),[hover,setHover]=useState<Point|null>(null),[query,setQuery]=useState(''),[category,setCategory]=useState('All'),[recent,setRecent]=useState<string[]>([]),[grid,setGrid]=useState(false),[water,setWater]=useState(false),[protection,setProtection]=useState(false),[junimo,setJunimo]=useState(false),[garden,setGarden]=useState(false),[focus,setFocus]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[pendingMap,setPendingMap]=useState<string|null>(null),[clearPending,setClearPending]=useState(false);
 const [artMode,setArtMode]=useState<ArtMode>('hybrid');const {image:atlas,failed:artFailed,status:artStatus}=useArtPack(OUTDOOR,artMode==='hybrid');
 const [inside,setInside]=useState<string|null>(null);
 const [book,setBook]=useState<SceneBook|null>(null),[autoSave,setAutoSave]=useState(false),[saving,setSaving]=useState(false),[projectName,setProjectName]=useState(''),[rename,setRename]=useState(''),[shareText,setShareText]=useState(''),[sharePreview,setSharePreview]=useState<Plan|null>(null),[shareLink,setShareLink]=useState(''),[shareError,setShareError]=useState(''),[shareRooms,setShareRooms]=useState(false);
 const [incomingShare,setIncomingShare]=useState(false);
 const [showPracticeObjects,setShowPracticeObjects]=useState(false);
 const practiceTerrain=plan.map.source==='original';
 const item=fullScaleBrush(chosenItem,practiceTerrain,showPracticeObjects);
 const rotation=item===chosenItem?brushRotation:0;
 useEffect(()=>{if(item!==chosenItem){setItem(item);setRotation(0)}},[item,chosenItem]);
 const bookRef=useRef<SceneBook|null>(null),revisionRef=useRef<number|null>(null),savedRef=useRef<Plan|null>(null),busyRef=useRef(false),loadFailed=useRef(false);
 const [light,setLight]=useState<Light>('day'),[weather,setWeather]=useState<Weather>('clear'),[animate,setAnimate]=useState(true),[reducedMotion,setReducedMotion]=useState(false),[visible,setVisible]=useState(true),[pageVisible,setPageVisible]=useState(true);
 const motionActive=animate&&!reducedMotion&&visible&&pageVisible&&editorActive;
 const effectCanvas=useRef<HTMLCanvasElement>(null),touchPoints=useRef(new Map<number,ScreenPoint>()),touchStart=useRef<{id:number;at:ScreenPoint;view:View;mode:Mode;dragged:boolean;multi:boolean}|null>(null),pinchStart=useRef<{ids:number[];a:ScreenPoint;b:ScreenPoint;view:View}|null>(null);
 const [catalogPreference,setCatalogPreference]=useState<boolean|null>(null),[wideEditor,setWideEditor]=useState(false),[inspectorOpen,setInspectorOpen]=useState(workspace),[miniOpen,setMiniOpen]=useState(true),[clipboard,setClipboard]=useState<Placed[]>([]),[rectangle,setRectangle]=useState<Rect|null>(null);
 // On a small screen, default to a clear canvas and avoid continuous animation.
 useEffect(()=>{if(window.matchMedia('(max-width: 700px)').matches){setMiniOpen(false);setAnimate(false)}},[]);
 const rectangleRef=useRef<{id:number;rect:Rect;append:boolean}|null>(null),miniRef=useRef<HTMLCanvasElement>(null);
 const [backdrop,setBackdrop]=useState<ImageBitmap|null>(null),[imageSize,setImageSize]=useState({width:0,height:0}),[cal,setCal]=useState<Calibration>({x:0,y:0,tileWidth:16,tileHeight:16,opacity:1}),[localW,setLocalW]=useState(80),[localH,setLocalH]=useState(65),[terrainBrush,setTerrainBrush]=useState<Terrain>('water'),[maskRect,setMaskRect]=useState({x:0,y:0,w:1,h:1}),[maskVisible,setMaskVisible]=useState(false),[restrictionLayer,setRestrictionLayer]=useState<RestrictionLayer>('access'),[showImage,setShowImage]=useState(true),[imagePending,setImagePending]=useState(false);
 const [saveSnapshot,setSaveSnapshot]=useState<SaveSnapshot|null>(null),[saveBusy,setSaveBusy]=useState(false),[saveImport,setSaveImport]=useState<ReturnType<typeof buildFarmImport>|null>(null),[saveImportError,setSaveImportError]=useState(''),[usePrivateTerrain,setUsePrivateTerrain]=useState(false),[useBuiltinTerrain,setUseBuiltinTerrain]=useState(false);
 const bitmapRef=useRef<ImageBitmap|null>(null);useEffect(()=>()=>bitmapRef.current?.close(),[]);
 const canvas=useRef<HTMLCanvasElement>(null),host=useRef<HTMLDivElement>(null),search=useRef<HTMLInputElement>(null),terrain=useRef<HTMLCanvasElement|null>(null),viewRef=useRef<View>({x:0,y:0,scale:1}),[view,setView]=useState<View>({x:0,y:0,scale:1}),[size,setSize]=useState({w:800,h:500});
 const pointer=useRef<{id:number;x:number;y:number;start:View;before:Plan;latest:Plan;last:string;pan:boolean;changed:boolean}|null>(null);
 const catalogOpen=catalogPreference??(workspace&&wideEditor&&!focus);
 const [keyboardTile,setKeyboardTile]=useState<Point|null>(null);
 const [touchMoveTarget,setTouchMoveTarget]=useState<Point|null>(null);
 const [restoredDraft,setRestoredDraft]=useState(false);
 const [exportedDraft,setExportedDraft]=useState<Plan|null>(null);
 const publicDraftDirty=!workspace&&(restoredDraft||past.length>0||future.length>0)&&exportedDraft!==plan;
 useEffect(()=>{if(mode!=='move')setTouchMoveTarget(null)},[mode]);
 const projectMenu=useRef<HTMLDetailsElement>(null);
 const layoutDialog=useRef<HTMLDialogElement>(null);
 const [galleryOpen,setGalleryOpen]=useState(false);
 const screenshotInput=useRef<HTMLInputElement>(null);
 const catalogToggle=useRef<HTMLButtonElement>(null);
 const mobileCatalogToggle=useRef<HTMLButtonElement>(null);
 const catalogOpener=useRef<HTMLElement|null>(null);
 useEffect(()=>{
  const media=window.matchMedia('(min-width: 1050px)');
  const sync=()=>setWideEditor(media.matches);
  sync();
  media.addEventListener('change',sync);
  return()=>media.removeEventListener('change',sync);
 },[]);
 const ripples=useMemo(()=>waterSamples(referenceScenery(plan.map)),[plan.map]);
 useEffect(()=>{const sync=()=>setPageVisible(!document.hidden);sync();document.addEventListener('visibilitychange',sync);return()=>document.removeEventListener('visibilitychange',sync)},[]);
 useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const sync=()=>setReducedMotion(media.matches);sync();media.addEventListener('change',sync);return()=>media.removeEventListener('change',sync)},[]);
 useEffect(()=>{const el=host.current;if(!el)return;const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting));observer.observe(el);return()=>observer.disconnect()},[]);
 useEffect(()=>{const el=effectCanvas.current,c=el?.getContext('2d');if(!el||!c)return;const dpr=Math.min(window.devicePixelRatio||1,2);el.width=Math.round(size.w*dpr);el.height=Math.round(size.h*dpr);const active=motionActive;let frame=0,last=-100;function draw(ms:number){c!.setTransform(dpr,0,0,dpr,0,0);c!.clearRect(0,0,size.w,size.h);paintEnvironment(c!,view,size,plan.map,plan.season,weather,ripples,active?ms/1000:0,active)}function tick(ms:number){if(document.hidden){frame=0;return}if(ms-last>=50){draw(ms);last=ms}frame=requestAnimationFrame(tick)}function syncVisibility(){cancelAnimationFrame(frame);frame=0;if(active&&!document.hidden){last=-100;frame=requestAnimationFrame(tick)}}draw(0);syncVisibility();document.addEventListener('visibilitychange',syncVisibility);return()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',syncVisibility)}},[size,view,plan.map,plan.season,weather,motionActive,ripples]);
 const linkedBuilding=useMemo(()=>plan.objects.find(o=>o.id===inside&&roomForItem(o.itemId)),[plan.objects,inside]);
 const linkedLayout=useMemo(()=>linkedBuilding?(linkedBuilding.interior??emptyInterior(roomForItem(linkedBuilding.itemId)!)):null,[linkedBuilding]);
 const selected=useMemo(()=>plan.objects.filter(o=>selection.has(o.id)),[plan,selection]);const occupied=useMemo(()=>occupancy(plan.objects),[plan.objects]);const watered=useMemo(()=>irrigation(plan),[plan]);
 const cropCount=plan.objects.filter(o=>itemById.get(o.itemId)?.category==='Crops').length;const covered=plan.objects.filter(o=>itemById.get(o.itemId)?.category==='Crops'&&watered.has(posKey(o.x,o.y))).length;
 const gardenReport=useMemo(()=>garden?gardenDiagnostics(plan):null,[plan,garden]);
 const junimoReport=useMemo(()=>junimo?junimoCoverage(plan):null,[plan,junimo]);
 const protectedTiles=useMemo(()=>protection?scarecrowCoverage(plan):null,[plan,protection]);
 const [presetId,setPresetId]=useState<AnyPresetId>('crop-blocks'),[examplePreviewOpen,setExamplePreviewOpen]=useState(false);
 useEffect(()=>{const requested=new URLSearchParams(window.location.search).get('example');if([...REFERENCE_LAYOUT_PRESETS,...LAYOUT_PRESETS].some(p=>p.id===requested)){setPresetId(requested as AnyPresetId);setExamplePreviewOpen(true);setInspectorOpen(true)}},[]);
 const construction=useMemo(()=>inspectorOpen?layoutReferenceSummary(plan):null,[plan,inspectorOpen]);
 const protectedCrops=protectedTiles?plan.objects.filter(o=>itemById.get(o.itemId)?.category==='Crops'&&protectedTiles.has(posKey(o.x,o.y))).length:0;
 const current=itemById.get(item)!;
 const [optimizerType,setOptimizerType]=useState<SprinklerId>('iridium-sprinkler'),[optimizerLimit,setOptimizerLimit]=useState(6),[optimizerBudget,setOptimizerBudget]=useState(100000),[optimizerCost,setOptimizerCost]=useState(0),[optimizerStock,setOptimizerStock]=useState(30),[optimizerSelected,setOptimizerSelected]=useState(false),[optimizerRegion,setOptimizerRegion]=useState(false),[optimizerBounds,setOptimizerBounds]=useState({left:0,top:0,right:15,bottom:15}),[optimizing,setOptimizing]=useState(false),[proposal,setProposal]=useState<{base:Plan;result:IrrigationProposal}|null>(null);
 const optimizerWorker=useRef<Worker|null>(null),optimizerTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 function stopOptimizer(){optimizerWorker.current?.terminate();optimizerWorker.current=null;if(optimizerTimer.current!==null)clearTimeout(optimizerTimer.current);optimizerTimer.current=null;setOptimizing(false)}
 useEffect(()=>()=>{optimizerWorker.current?.terminate();if(optimizerTimer.current!==null)clearTimeout(optimizerTimer.current)},[]);
 useEffect(()=>{stopOptimizer();setProposal(null)},[plan,optimizerType,optimizerLimit,optimizerBudget,optimizerCost,optimizerStock,optimizerSelected,optimizerRegion,optimizerBounds,selection]);
 const activeProposal=proposal?.base===plan?proposal.result:null;
 function optimize(){stopOptimizer();setProposal(null);setError('');try{const w=new Worker(new URL('../lib/irrigation-worker.ts',import.meta.url),{type:'module'});optimizerWorker.current=w;setOptimizing(true);const base=plan,options:IrrigationOptions={budget:optimizerBudget,unitCost:optimizerCost,stock:optimizerStock,...(optimizerSelected?{selectedIds:[...selection]}:{}),...(optimizerRegion?{region:optimizerBounds}:{})};w.onmessage=(e:MessageEvent<{ok:boolean;result?:IrrigationProposal;error?:string}>)=>{if(optimizerWorker.current!==w)return;stopOptimizer();if(e.data.ok&&e.data.result){setProposal({base,result:e.data.result});setWater(true)}else setError(e.data.error??'Irrigation calculation failed')};w.onerror=()=>{if(optimizerWorker.current===w){stopOptimizer();setError('Local irrigation worker failed')}};optimizerTimer.current=setTimeout(()=>{if(optimizerWorker.current===w){stopOptimizer();setError('Local irrigation search timed out. Narrow the region.')}},5000);w.postMessage({plan,item:optimizerType,limit:optimizerLimit,options})}catch(e){stopOptimizer();setError(String(e))}}
 const hoveredObject=hover?occupied.get(posKey(hover.x,hover.y)):undefined;
 // A building under its own brush is already rendered at full size.
 const brushOverMatchingBuilding=hover&&hoveredObject&&current.category==='Buildings'
  &&hoveredObject.itemId===item&&hoveredObject.rotation===rotation
  &&hoveredObject.x===hover.x&&hoveredObject.y===hover.y;
 const ghost:Placed|null=hover&&mode==='place'&&!brushOverMatchingBuilding
  ?{id:'ghost',itemId:item,x:hover.x,y:hover.y,rotation}:null;
 const moveTarget=touchMoveTarget??hover;
 const movePreview=useMemo(()=>{
  if(mode!=='move'||!moveTarget||!selected.length)return null;
  try{return {plan:moveSelection(plan,selection,moveTarget.x,moveTarget.y),error:null}}
  catch(error){return {plan:null,error:error instanceof Error?error.message:String(error)}}
 },[mode,moveTarget,selected,plan,selection]);
 const invalid=movePreview?.error??(ghost?placementError(plan.map,plan.objects,ghost):null);
 function objectAt(point:Point){
  const ground=occupied.get(posKey(point.x,point.y));
  let picked=ground;
  let depth=ground?ground.y+dimensions(ground).h:-Infinity;
  const tileX=point.x+.5,tileY=point.y+.5;
  for(const object of plan.objects){
   if(itemById.get(object.itemId)?.category!=='Buildings')continue;
   const nextDepth=object.y+dimensions(object).h;
   if(nextDepth<depth)continue;
   const art=objectVisualBounds(object),x=object.x+art.offsetX,y=object.y+art.offsetY;
   if(tileX>=x&&tileX<x+art.w&&tileY>=y&&tileY<y+art.h){
    picked=object;
    depth=nextDepth;
   }
  }
  return picked;
 }
 let calibrationError='';if(backdrop)try{validateCalibration(cal,plan.map,imageSize)}catch(e){calibrationError=String(e)}
 function imageLayer(c:CanvasRenderingContext2D,includeMask:boolean){if(!backdrop||!showImage||calibrationError)return;c.save();c.globalAlpha=cal.opacity;c.drawImage(backdrop,cal.x,cal.y,plan.map.w*cal.tileWidth,plan.map.h*cal.tileHeight,0,0,plan.map.w*TILE,plan.map.h*TILE);c.restore();if(includeMask&&maskVisible){c.fillStyle='#d9586755';for(let y=0;y<plan.map.h;y++)for(let x=0;x<plan.map.w;x++)if(['water','cliff','forest'].includes(plan.map.tiles[y*plan.map.w+x]))c.fillRect(x*TILE,y*TILE,TILE,TILE)}}
 function setCamera(v:View){viewRef.current=v;setView(v)}
 function jumpMini(e:React.MouseEvent<HTMLCanvasElement>){const r=e.currentTarget.getBoundingClientRect(),v=viewRef.current;const x=(e.clientX-r.left)/r.width*plan.map.w*TILE,y=(e.clientY-r.top)/r.height*plan.map.h*TILE;setCamera({...v,x:size.w/2-x*v.scale,y:size.h/2-y*v.scale})}
 function fit(s=size,p=plan){if(s.w<24||s.h<24)return;const scale=Math.max(.08,Math.min((s.w-24)/(p.map.w*TILE),(s.h-24)/(p.map.h*TILE)));setCamera({x:(s.w-p.map.w*TILE*scale)/2,y:(s.h-p.map.h*TILE*scale)/2,scale})}
 useEffect(()=>{if(!workspace){const hash=window.location.hash;if(!hash.startsWith('#layout=')){const params=new URLSearchParams(window.location.search),requested=params.get('landscape'),example=params.get('example');if([...REFERENCE_LAYOUT_PRESETS,...LAYOUT_PRESETS].some(p=>p.id===example)){try{const next=loadLayoutExample(example as AnyPresetId,'spring');setPlan(next);setLocalW(next.map.w);setLocalH(next.map.h);setMessage('Editable reference example opened');fit(size,next)}catch(e){setError(String(e))}}else if(requested&&BUILTIN_FARMS.some(m=>m.id===requested)){const next=builtinFarmPlan(requested,'spring',true);setPlan(next);setLocalW(next.map.w);setLocalH(next.map.h);setRestrictionLayer('access');setMaskVisible(false);setMessage('Starter terrain reference opened');fit(size,next)}else if(requested&&MAPS.some(m=>m.id===requested)){const next=demoPlan(requested);setPlan(next);fit(size,next)}
  try{
   const navigation=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
   const raw=navigation?.type==='reload'?sessionStorage.getItem(draftKey()):null;
   if(raw&&raw.length<=draftLimit){
    const draft=decodePlan(JSON.parse(raw));
    if(isPublicDraft(draft)){
     setPlan(draft);setLocalW(draft.map.w);setLocalH(draft.map.h);
     setRestoredDraft(true);setMessage('Draft restored in this tab');fit(size,draft);
    }
   }
  }catch{/* A blocked or outdated draft does not prevent editing. */}
 }return}let alive=true;(async()=>{try{const raw=await readLocal<unknown>(BOOK_KEY);if(!alive)return;if(raw!==undefined){const b=decodeBook(raw),p=latestPlan(b);bookRef.current=b;revisionRef.current=b.revision;savedRef.current=p;setBook(b);setPlan(p);setRename(activeProject(b).name);setMessage('Local scene restored');return}const legacy=await readLocal<unknown>('scene-plan-v2');if(!alive)return;const p=legacy!==undefined?decodePlan(legacy):starterPlan();const b=makeBook(p,new Date().toISOString());bookRef.current=b;savedRef.current=p;setBook(b);setRename(activeProject(b).name);setPlan(p);if(legacy!==undefined)setMessage('Local scene restored')}catch{if(alive){loadFailed.current=true;setError('Could not restore scene; stored data was not deleted. Export a backup before replacing anything.')}}finally{if(alive)setReady(true)}})();return()=>{alive=false}},[workspace]);
 useEffect(()=>{
  if(workspace)return;
  function previewLink(){
   const hash=window.location.hash;
   if(!hash.startsWith('#layout=')){
    setIncomingShare(false);setSharePreview(null);
    return;
   }
   setIncomingShare(true);setSharePreview(null);setShareText('');setShareLink('');setShareError('');
   try{
    const code=hash.slice('#layout='.length);
    const preview=decodeShare(code);
    setShareText(code);setSharePreview(preview);
   }catch(e){setShareError(String(e))}
  }
  if(window.location.hash.startsWith('#layout='))previewLink();
  window.addEventListener('hashchange',previewLink);
  return()=>window.removeEventListener('hashchange',previewLink);
 },[workspace]);
 useEffect(()=>{
  if(workspace||!(restoredDraft||past.length>0||future.length>0)||!isPublicDraft(plan))return;
  const saveDraft=()=>{
   if(location.hash.startsWith('#layout='))return;
   try{
    const raw=JSON.stringify(plan);
    if(raw.length<=draftLimit)sessionStorage.setItem(draftKey(),raw);
   }catch{/* Export remains available if browser storage is blocked. */}
  };
  const timer=window.setTimeout(saveDraft,250);
  window.addEventListener('pagehide',saveDraft);
  return()=>{clearTimeout(timer);window.removeEventListener('pagehide',saveDraft)};
 },[workspace,plan,restoredDraft,past.length,future.length]);
 useEffect(()=>{
  if(!publicDraftDirty)return;
  const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=''};
  window.addEventListener('beforeunload',warn);
  return()=>window.removeEventListener('beforeunload',warn);
 },[publicDraftDirty]);
 function exportDraft(){
  download('farm-scene.json',JSON.stringify(plan));
  if(!workspace){setExportedDraft(plan);setMessage('Draft downloaded. Import the JSON in the local workspace to resume.')}
 }
 useEffect(()=>{if(!workspace||!ready||!autoSave||saving||loadFailed.current||(savedRef.current===plan&&revisionRef.current!==null))return;let timer:number;const run=()=>{if(pointer.current||rectangleRef.current||touchPoints.current.size||busyRef.current){timer=window.setTimeout(run,1000);return}void persistCurrent(false,true)};timer=window.setTimeout(run,1200);return()=>clearTimeout(timer)},[workspace,ready,autoSave,saving,plan]);
 useEffect(()=>{const el=host.current;if(!el)return;const r=new ResizeObserver(entries=>{const b=entries[0].contentRect;setSize({w:Math.max(1,b.width),h:Math.max(1,b.height)})});r.observe(el);return()=>r.disconnect()},[]);
 useEffect(()=>{fit(size,plan)},[size.w,size.h,plan.map.id,plan.map.w,plan.map.h]);
 useEffect(()=>setKeyboardTile(null),[plan.map.id,plan.map.w,plan.map.h]);
 useEffect(()=>{const c=document.createElement('canvas');c.width=plan.map.w*TILE;c.height=plan.map.h*TILE;const ctx=c.getContext('2d');if(ctx)drawTerrain(ctx,plan.map,plan.season);terrain.current=c},[plan.map,plan.season]);
 useEffect(()=>{const el=canvas.current,c=el?.getContext('2d');if(!el||!c)return;const dpr=Math.min(window.devicePixelRatio||1,2);el.width=Math.round(size.w*dpr);el.height=Math.round(size.h*dpr);c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#26382f';c.fillRect(0,0,size.w,size.h);c.fillStyle='#a8b9a321';for(let y=12;y<size.h;y+=18)for(let x=12;x<size.w;x+=18)c.fillRect(x,y,1,1);c.fillStyle='#101b1529';c.fillRect(view.x-3,view.y,plan.map.w*TILE*view.scale+6,plan.map.h*TILE*view.scale+7);c.fillStyle='#101b1540';c.fillRect(view.x-1,view.y+1,plan.map.w*TILE*view.scale+2,plan.map.h*TILE*view.scale+3);c.translate(view.x,view.y);c.scale(view.scale,view.scale);c.imageSmoothingEnabled=false;if(terrain.current)c.drawImage(terrain.current,0,0);imageLayer(c,true);if(maskVisible)drawRestrictionLayer(c,plan.map,restrictionLayer);drawObjects(c,movePreview?.plan??(activeProposal?{...plan,objects:activeProposal.objects}:plan),selection,water,grid,ghost,!invalid,atlas,protectedTiles,junimoReport?.tiles,gardenReport);drawLighting(c,plan.map,light);if(keyboardTile){c.strokeStyle='#1c3028';c.lineWidth=4/view.scale;c.strokeRect(keyboardTile.x*TILE,keyboardTile.y*TILE,TILE,TILE);c.strokeStyle='#fff3af';c.lineWidth=2/view.scale;c.strokeRect(keyboardTile.x*TILE,keyboardTile.y*TILE,TILE,TILE)}if(rectangle){const b=bounds(rectangle);c.fillStyle='#e8e6a555';c.fillRect(b.left*TILE,b.top*TILE,(b.right-b.left+1)*TILE,(b.bottom-b.top+1)*TILE);c.strokeStyle='#fff4b3';c.lineWidth=2/view.scale;c.strokeRect(b.left*TILE,b.top*TILE,(b.right-b.left+1)*TILE,(b.bottom-b.top+1)*TILE)}},[size,view,plan,selection,water,grid,hover,mode,item,rotation,backdrop,cal,showImage,maskVisible,restrictionLayer,proposal,rectangle,keyboardTile,light,atlas,protectedTiles,junimoReport,gardenReport,movePreview]);
 useEffect(()=>{const c=miniRef.current?.getContext('2d');if(!c||!terrain.current||!miniOpen)return;const mw=plan.map.w*TILE,mh=plan.map.h*TILE;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,160,104);c.save();c.scale(160/mw,104/mh);c.imageSmoothingEnabled=false;c.drawImage(terrain.current,0,0);imageLayer(c,false);drawObjects(c,plan,new Set(),false,false,null,true,atlas);drawLighting(c,plan.map,light);c.restore();const x=-view.x/view.scale/mw*160,y=-view.y/view.scale/mh*104,w=size.w/view.scale/mw*160,h=size.h/view.scale/mh*104;c.strokeStyle='#fff9d7';c.lineWidth=1.5;c.strokeRect(Math.max(.75,x),Math.max(.75,y),Math.max(0,Math.min(159.25,x+w)-Math.max(.75,x)),Math.max(0,Math.min(103.25,y+h)-Math.max(.75,y)))},[plan,view,size,miniOpen,backdrop,cal,showImage,light,atlas]);
 function zoom(factor:number,cx=size.w/2,cy=size.h/2){const v=viewRef.current,n=Math.max(.18,Math.min(5,v.scale*factor));setCamera({scale:n,x:cx-(cx-v.x)*n/v.scale,y:cy-(cy-v.y)*n/v.scale})}
 useEffect(()=>{const el=canvas.current;if(!el)return;function wheel(e:WheelEvent){e.preventDefault();const r=el!.getBoundingClientRect();zoom(e.deltaY<0?1.15:1/1.15,e.clientX-r.left,e.clientY-r.top)}el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel)},[size]);
 function commit(next:Plan){if(!ready||busyRef.current)return;setPast(v=>[...v.slice(-59),plan]);setFuture([]);setPlan(applyGreenhouseGroundTransition(plan,next));setMessage(workspace?'Unsaved changes':'Plan updated');setError('')}
 function undo(){if(busyRef.current||!past.length)return;setFuture(v=>[...v,plan]);setPlan(past[past.length-1]);setPast(v=>v.slice(0,-1));setSelection(new Set());setMessage(workspace?'Undo complete · unsaved changes':'Undo complete');setError('')}
 function redo(){if(busyRef.current||!future.length)return;setPast(v=>[...v,plan]);setPlan(future[future.length-1]);setFuture(v=>v.slice(0,-1));setSelection(new Set());setMessage(workspace?'Redo complete · unsaved changes':'Redo complete');setError('')}
 function applyLayoutExample(id:AnyPresetId){
  if(!ready||saving||!window.confirm('Replace this layout with the selected editable example? Undo can restore the previous scene.'))return false;
  let next:Plan;
  try{next=loadLayoutExample(id,plan.season)}catch(e){setError(String(e));return false;}
  commit(next);
  setPresetId(id);
  setSelection(new Set());
  setMode('place');
  setHover(null);
  setShowImage(false);
  setMaskVisible(false);
  setPendingMap(null);
  fit(size,next);
  return true;
 }
 function switchLandscape(withExample:boolean){if(!pendingMap||!ready||saving)return;const isReference=BUILTIN_FARMS.some(f=>f.id===pendingMap);const next=isReference?builtinFarmPlan(pendingMap,plan.season,withExample):{...(withExample?demoPlan(pendingMap):newPlan(pendingMap)),season:plan.season};commit(next);if(isReference){setLocalW(next.map.w);setLocalH(next.map.h);setMaskVisible(false);setRestrictionLayer('access');setSaveImport(null);}setPendingMap(null);setSelection(new Set());setMode('place');setHover(null);setShowImage(false);setMessage(isReference?(withExample?'Starter farm opened':'Empty terrain reference opened')+' · original schematic art, version unverified · Undo restores previous plan':withExample?'Example layout opened · Undo restores previous plan':'Empty landscape opened · Undo restores previous plan')}
 function toggleCatalog(event:React.MouseEvent<HTMLButtonElement>){
  if(catalogOpen){closeCatalog();return;}
  openCatalog(event.currentTarget);
 }
 function openCatalog(opener:HTMLElement|null=null,nextCategory='All'){
  catalogOpener.current=opener;
  setCategory(nextCategory);
  setQuery('');
  setCatalogPreference(true);
  requestAnimationFrame(()=>search.current?.focus({preventScroll:true}));
 }
 function closeCatalog(){
  setCatalogPreference(false);
  const opener=catalogOpener.current;
  const fallback=[catalogToggle.current,mobileCatalogToggle.current].find(button=>button?.getClientRects().length);
  (opener?.getClientRects().length?opener:fallback)?.focus({preventScroll:true});
  catalogOpener.current=null;
 }
 function openInspector(section:string){
  setInspectorOpen(true);
  requestAnimationFrame(()=>document.querySelector(section)?.scrollIntoView({block:'nearest'}));
 }
 function closeProjectMenu(restoreFocus=false){
  const menu=projectMenu.current;
  if(!menu)return;
  menu.open=false;
  if(restoreFocus)menu.querySelector('summary')?.focus();
 }
 function choose(id:string){setItem(id);setMode('place');setRotation(0);setRecent(v=>[id,...v.filter(i=>i!==id)].slice(0,6))}
 function chooseFromCatalog(id:string){
  choose(id);
  if(!workspace&&window.matchMedia('(max-width: 700px)').matches){
   closeCatalog();
   canvas.current?.focus({preventScroll:true});
  }
 }
 function locate(e:React.PointerEvent<HTMLCanvasElement>):Point{const r=e.currentTarget.getBoundingClientRect(),v=viewRef.current;return {x:Math.floor((e.clientX-r.left-v.x)/(TILE*v.scale)),y:Math.floor((e.clientY-r.top-v.y)/(TILE*v.scale))}}
 function apply(p:Plan,point:Point):Plan{if(mode==='terrain'){try{const next=paintTerrain(p,point,terrainBrush);setError('');return next}catch(e){setError(String(e));return p}}if(mode==='erase'){const found=occupancy(p.objects).get(posKey(point.x,point.y));return found?applyGreenhouseGroundTransition(p,{...p,objects:p.objects.filter(o=>o.id!==found.id)}):p}if(p.objects.length>=4096){setError('Project limit: 4,096 placed objects');return p}const o:Placed={id:crypto.randomUUID(),itemId:item,...point,rotation};const err=placementError(p.map,p.objects,o);if(err){setError(err);return p}setError('');return {...p,objects:[...p.objects,o]}}
 function touchPoint(e:React.PointerEvent<HTMLCanvasElement>):ScreenPoint{const r=e.currentTarget.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 function touchDown(e:React.PointerEvent<HTMLCanvasElement>){if(!ready||busyRef.current)return;e.preventDefault();const at=touchPoint(e),points=touchPoints.current;points.set(e.pointerId,at);e.currentTarget.setPointerCapture(e.pointerId);if(points.size===1){touchStart.current={id:e.pointerId,at,view:viewRef.current,mode,dragged:false,multi:false};return}const start=touchStart.current;if(start)start.multi=true;setRectangle(null);setHover(null);const entries=[...points.entries()].slice(0,2);pinchStart.current={ids:entries.map(v=>v[0]),a:entries[0][1],b:entries[1][1],view:viewRef.current}}
 function touchMove(e:React.PointerEvent<HTMLCanvasElement>){const points=touchPoints.current;if(!points.has(e.pointerId))return;const at=touchPoint(e);points.set(e.pointerId,at);const p=pinchStart.current,start=touchStart.current;if(p){const a=points.get(p.ids[0]),b=points.get(p.ids[1]);if(a&&b)setCamera(pinchCamera(p.view,p.a,p.b,a,b));return}if(!start||start.multi||start.id!==e.pointerId)return;if(distance(at,start.at)>7)start.dragged=true;if(!start.dragged)return;if(start.mode==='box'||start.mode==='fill'){setRectangle({from:screenTile(start.at,start.view,TILE),to:screenTile(at,start.view,TILE)});return}setCamera({...start.view,x:start.view.x+at.x-start.at.x,y:start.view.y+at.y-start.at.y})}
 function touchUp(e:React.PointerEvent<HTMLCanvasElement>){const points=touchPoints.current;if(!points.has(e.pointerId))return;const start=touchStart.current,at=touchPoint(e);points.delete(e.pointerId);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);if(points.size){if(start)start.multi=true;return}touchStart.current=null;pinchStart.current=null;setRectangle(null);if(!start||start.multi||e.type!=='pointerup'||start.mode==='pan')return;const point=screenTile(at,start.view,TILE);if(start.mode==='box'||start.mode==='fill'){const rect={from:screenTile(start.at,start.view,TILE),to:point};try{if(start.mode==='box'){const ids=selectRect(plan,rect);setSelection(old=>new Set([...(appendSelection?old:[]),...ids]));setMode('select')}else{const r=fillRect(plan,rect,item,rotation);if(r.added)commit(r.plan);setMessage(r.added+' objects added · '+r.skipped+' skipped')}}catch(err){setError(String(err))}return}if(start.dragged||distance(at,start.at)>7)return;try{if(start.mode==='select'){const found=objectAt(point);setSelection(old=>{const next=appendSelection?new Set(old):new Set<string>();if(found){if(appendSelection&&next.has(found.id))next.delete(found.id);else next.add(found.id)}return next})}else if(start.mode==='move'){setTouchMoveTarget(point);setError('')}else if(start.mode==='paste'){commit(pasteObjects(plan,clipboard,point));setMode('select')}else{const next=apply(plan,point);if(next!==plan)commit(next)}}catch(err){setError(String(err))}}
 function down(e:React.PointerEvent<HTMLCanvasElement>){if(e.pointerType==='touch'){touchDown(e);return}if(!ready||busyRef.current||e.button===2||!e.isPrimary)return;const point=locate(e),panning=mode==='pan'||e.button===1;if(!panning&&e.button!==0)return;e.preventDefault();e.currentTarget.focus();if(!panning&&(mode==='box'||mode==='fill')){const rect={from:point,to:point};rectangleRef.current={id:e.pointerId,rect,append:e.shiftKey||appendSelection};setRectangle(rect);e.currentTarget.setPointerCapture(e.pointerId);return}if(!panning&&mode==='paste'){try{commit(pasteObjects(plan,clipboard,point));setMode('select')}catch(err){setError(String(err))}return}if(!panning&&mode==='select'){const found=objectAt(point);setSelection(old=>{const multiple=e.shiftKey||appendSelection;const next=multiple?new Set(old):new Set<string>();if(found){if(multiple&&next.has(found.id))next.delete(found.id);else next.add(found.id)}return next});return}if(!panning&&mode==='move'){try{commit(moveSelection(plan,selection,point.x,point.y));setMode('select')}catch(err){setError(String(err))}return}const next=panning?plan:apply(plan,point);pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY,start:viewRef.current,before:plan,latest:next,last:posKey(point.x,point.y),pan:panning,changed:next!==plan};setPlan(next);e.currentTarget.setPointerCapture(e.pointerId)}
 function line(from:string,to:Point){const [x0,y0]=from.split(',').map(Number),out:Point[]=[];let x=x0,y=y0;const dx=Math.abs(to.x-x),dy=-Math.abs(to.y-y),sx=x<to.x?1:-1,sy=y<to.y?1:-1;let er=dx+dy;while(x!==to.x||y!==to.y){const d=2*er;if(d>=dy){er+=dy;x+=sx}if(d<=dx){er+=dx;y+=sy}out.push({x,y});if(out.length>200)break}return out}
 function move(e:React.PointerEvent<HTMLCanvasElement>){if(e.pointerType==='touch'){touchMove(e);return}const point=locate(e);setHover(old=>old?.x===point.x&&old.y===point.y?old:point);const box=rectangleRef.current;if(box&&box.id===e.pointerId){box.rect={...box.rect,to:point};setRectangle(box.rect);return}const p=pointer.current;if(!p||p.id!==e.pointerId)return;if(p.pan){setCamera({...p.start,x:p.start.x+e.clientX-p.x,y:p.start.y+e.clientY-p.y});return}if(mode==='place'&&(current.w>1||current.h>1))return;if(mode==='terrain'&&(point.x<0||point.y<0||point.x>=p.latest.map.w||point.y>=p.latest.map.h))return;const k=posKey(point.x,point.y);if(k===p.last)return;let next=p.latest;for(const step of line(p.last,point))next=apply(next,step);p.last=k;p.changed=p.changed||next!==p.latest;p.latest=next;setPlan(next)}
 function up(e:React.PointerEvent<HTMLCanvasElement>){if(e.pointerType==='touch'){touchUp(e);return}const box=rectangleRef.current;if(box&&box.id===e.pointerId){rectangleRef.current=null;setRectangle(null);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);if(e.type==='pointercancel'||e.type==='lostpointercapture')return;if(mode==='box'){const ids=selectRect(plan,box.rect);setSelection(old=>new Set([...(box.append?old:[]),...ids]));setMode('select')}else if(mode==='fill'){try{const r=fillRect(plan,box.rect,item,rotation);if(r.added)commit(r.plan);setMessage(r.added+' objects added · '+r.skipped+' skipped')}catch(err){setError(String(err))}}return}const p=pointer.current;if(!p||p.id!==e.pointerId)return;pointer.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);if(p.changed){setPast(v=>[...v.slice(-59),p.before]);setFuture([]);setMessage(workspace?'Unsaved changes':'Plan updated')}}
 function removeSelection(){if(!selection.size)return;commit({...plan,objects:plan.objects.filter(o=>!selection.has(o.id))});setSelection(new Set());setMode('select')}
 function copySelection(){const data=copyObjects(plan,selection);if(data.length){setClipboard(data);setMessage(data.length+' objects copied')}}
 function moveKeyboardTile(key:string){
  const v=viewRef.current;
  const previous=keyboardTile??screenTile({x:size.w/2,y:size.h/2},v,TILE);
  const x=Math.max(0,Math.min(plan.map.w-1,previous.x+(key==='arrowright'?1:key==='arrowleft'?-1:0)));
  const y=Math.max(0,Math.min(plan.map.h-1,previous.y+(key==='arrowdown'?1:key==='arrowup'?-1:0)));
  setKeyboardTile({x,y});
  setHover({x,y});
  const step=TILE*v.scale;
  const screenX=v.x+(x+.5)*step,screenY=v.y+(y+.5)*step;
  if(screenX<step||screenX>size.w-step||screenY<step||screenY>size.h-step){
   setCamera({...v,x:size.w/2-(x+.5)*step,y:size.h/2-(y+.5)*step});
  }
 }
 function editKeyboardTile(point:Point){
  if(!ready||busyRef.current)return;
  if(mode==='select'){
   const found=objectAt(point);
   setSelection(old=>{
    const next=appendSelection?new Set(old):new Set<string>();
    if(found){
     if(next.has(found.id))next.delete(found.id);
     else next.add(found.id);
    }
    return next;
   });
   return;
  }
  if(mode==='move'){
   try{commit(moveSelection(plan,selection,point.x,point.y));setMode('select')}
   catch(error){setError(error instanceof Error?error.message:String(error))}
   return;
  }
  if(mode!=='place'&&mode!=='erase'&&mode!=='terrain')return;
  const next=apply(plan,point);
  if(next!==plan)commit(next);
 }
 function keyboard(e:React.KeyboardEvent<HTMLCanvasElement>){const k=e.key.toLowerCase();if(k==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();openCatalog();return}if((e.ctrlKey||e.metaKey)&&k==='c'&&selection.size){e.preventDefault();copySelection();return}if((e.ctrlKey||e.metaKey)&&k==='v'&&clipboard.length){e.preventDefault();setMode('paste');return}if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();e.shiftKey?redo():undo();return}if(e.shiftKey&&k.startsWith('arrow')){e.preventDefault();moveKeyboardTile(k);return}if(k==='enter'&&keyboardTile){e.preventDefault();editKeyboardTile(keyboardTile);return}if(k==='escape'){setKeyboardTile(null);setSelection(new Set());setMode('select');setFocus(false);return}if(k==='r'&&!current.fixedOrientation)setRotation(v=>v?0:1);if(k==='e')setMode('erase');if(k==='s')setMode('select');if(k==='delete')removeSelection();if(k==='+'||k==='=')zoom(1.2);if(k==='-')zoom(1/1.2);if(k.startsWith('arrow')){e.preventDefault();const v=viewRef.current;setCamera({...v,x:v.x+(k==='arrowleft'?36:k==='arrowright'?-36:0),y:v.y+(k==='arrowup'?36:k==='arrowdown'?-36:0)})}}
 async function importImage(file:File){setImagePending(true);try{if(!workspace||file.size>20*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPEG or WebP under 20 MiB in the private workspace.');const b=await createImageBitmap(file);if(b.width<8||b.height<8||b.width*b.height>24000000){b.close();throw Error('Image dimensions exceed the 24 megapixel limit or are too small.')}bitmapRef.current?.close();bitmapRef.current=b;setBackdrop(b);setImageSize({width:b.width,height:b.height});setCal({x:0,y:0,tileWidth:b.width/plan.map.w,tileHeight:b.height/plan.map.h,opacity:1});setShowImage(true);setGrid(true);openInspector('.private-map-settings');setMessage('Screenshot loaded locally for this session');setError('')}catch(e){setError(String(e))}finally{setImagePending(false)}}
 function alignScreenshot(bounds:ImageBounds){if(!backdrop||bounds.width<plan.map.w||bounds.height<plan.map.h){setError('Select a larger map rectangle.');return;}setCal(v=>({...v,x:bounds.x,y:bounds.y,tileWidth:bounds.width/plan.map.w,tileHeight:bounds.height/plan.map.h}));setGrid(true);setError('');setMessage('Reference aligned to selected bounds. Verify the tile grid.');}
 function resetCalibration(){if(backdrop)setCal({x:0,y:0,tileWidth:imageSize.width/plan.map.w,tileHeight:imageSize.height/plan.map.h,opacity:1})}
 function clearImage(){bitmapRef.current?.close();bitmapRef.current=null;setBackdrop(null);setImageSize({width:0,height:0})}
 async function loadDataLayers(files:File[]){
  try{if(!workspace||!ready||saving||files.length!==3||files.some(f=>f.size>4*1024*1024))throw Error('Choose three JSON exports, each under 4 MiB, in the private workspace.');
   const map=dataLayersMap(await Promise.all(files.map(async f=>JSON.parse(await f.text()))),localW,localH);
   if(!window.confirm('Replace the scene with a local Data Layers snapshot? Undo restores the old scene.'))return;
   commit({schema:2,map,season:plan.season,objects:[]});setSelection(new Set());setMode('select');setMaskVisible(true);setRestrictionLayer('access');setGrid(true);setSaveImport(null);if(backdrop)setCal({x:0,y:0,tileWidth:imageSize.width/map.w,tileHeight:imageSize.height/map.h,opacity:1});setMessage('Three complete Data Layers exports imported locally. Verify snapshot and screenshot alignment.');
  }catch(e){setError(String(e))}
 }
 async function loadRestrictionMask(file:File){
  try{if(!workspace||!ready||saving||file.size>200000)throw Error('Choose a local restriction text file under 200 KB.');const {map,reference}=await loadCompactFarm(new Uint8Array(await file.arrayBuffer()),localW,localH);if(!window.confirm('Replace the scene with '+(reference?reference.name:'a local restriction reference')+'? Undo restores the old scene.'))return;setLocalW(map.w);setLocalH(map.h);commit({schema:2,map,season:plan.season,objects:[]});setSelection(new Set());setMode('select');setMaskVisible(true);setRestrictionLayer('access');setGrid(true);setSaveImport(null);if(backdrop)setCal({x:0,y:0,tileWidth:imageSize.width/map.w,tileHeight:imageSize.height/map.h,opacity:1});setMessage(reference?'Pinned '+reference.name+' reference recognized by file hash. Game version and runtime placement remain unverified.':'Local terrain restriction reference imported. Confirm farm identity and version; occupied and warp tiles are not encoded.');setError('');}catch(e){setError(String(e))}
 }
 function createLocal(w=localW,h=localH){try{commit({schema:2,map:blankLocalMap(w,h),season:plan.season,objects:[]});setSelection(new Set());setMode('terrain');setGrid(true);if(backdrop)setCal({x:0,y:0,tileWidth:imageSize.width/w,tileHeight:imageSize.height/h,opacity:1})}catch(e){setError(String(e))}}
 function applyScreenshotGrid(g:GridCandidate){if(!workspace||!ready||saving||!backdrop)return;if(!window.confirm('Create a new '+g.w+' × '+g.h+' private map aligned to this image? Current objects are replaced; terrain still needs verification.'))return;setLocalW(g.w);setLocalH(g.h);createLocal(g.w,g.h);setMessage('Aligned private grid created. Mark blocked terrain before placing objects.')}
 const gridCandidates=useMemo(()=>screenshotGrids(imageSize.width,imageSize.height),[imageSize]);
 async function inspectSave(file:File){setSaveBusy(true);setSaveSnapshot(null);setSaveImport(null);setUseBuiltinTerrain(false);setSaveImportError('');try{if(!workspace)throw Error('Private workspace required');const {readSave}=await import('../lib/save-parser');const snapshot=await readSave(file);setSaveSnapshot(snapshot);const suggested=suggestedFarmGrid(snapshot);if(suggested.reference){setLocalW(suggested.w);setLocalH(suggested.h)}else if(observedFarmBounds(snapshot).eligible){setLocalW(w=>Math.max(Number.isInteger(w)&&w>=8&&w<=160?w:8,suggested.w));setLocalH(h=>Math.max(Number.isInteger(h)&&h>=8&&h<=160?h:8,suggested.h))}}catch(e){setSaveImportError(String(e))}finally{setSaveBusy(false)}}
 const saveBounds=useMemo(()=>saveSnapshot?observedFarmBounds(saveSnapshot):null,[saveSnapshot]);
 const saveGrid=useMemo(()=>saveSnapshot?suggestedFarmGrid(saveSnapshot):null,[saveSnapshot]);
 useEffect(()=>{if(plan.map.source!=='local'&&usePrivateTerrain){setUsePrivateTerrain(false);setSaveImport(null)}},[plan.map,usePrivateTerrain]);
 function prepareSave(){
  try{
   if(!saveSnapshot)return;
   const reference=saveGrid?.reference;
   if(useBuiltinTerrain&&(!reference||saveGrid.exceedsReference))throw Error('This save does not fit a recognized vanilla farm reference. Use a blank or private grid.');
   const terrain=useBuiltinTerrain&&reference?builtinFarmMap('local-starplan-'+reference.id):usePrivateTerrain&&plan.map.source==='local'?plan.map:undefined;
   if(terrain&&referenceFarmMismatch(terrain,saveSnapshot.farmType))throw Error('The selected pinned terrain reference is for a different vanilla farm type. Import the matching map first.');
   setSaveImport(buildFarmImport(saveSnapshot,terrain?.w??localW,terrain?.h??localH,terrain));
   setSaveImportError('');
  }catch(e){setSaveImport(null);setSaveImportError(String(e))}
 }
 function applySave(){
  if(!saveImport||!ready)return;
  const keepTerrain=saveImport.plan.map===plan.map;
  if(usePrivateTerrain&&!useBuiltinTerrain&&!keepTerrain){setSaveImport(null);setSaveImportError('The terrain changed. Review the import again.');return}
  commit(saveImport.plan);
  setSelection(new Set());
  setMode('select');
  if(!keepTerrain)clearImage();
  setSaveImport(null);
  setSaveSnapshot(null);
  setMessage(keepTerrain?'Recognized save objects added to the private terrain grid.':useBuiltinTerrain?'Partial save layout imported on matching base terrain reference. Check remaining conflicts and dynamic terrain.':'Partial save layout imported; terrain requires manual verification.');
 }
 async function persistBook(next:SceneBook){if(!workspace||!ready||loadFailed.current||busyRef.current)return false;busyRef.current=true;setSaving(true);try{const value={...next,revision:(revisionRef.current??0)+1},active=latestPlan(value);await writeSceneBook(revisionRef.current,value,active);bookRef.current=value;revisionRef.current=value.revision;savedRef.current=active;setBook(value);setRename(activeProject(value).name);setError('');return true}catch(e){setAutoSave(false);setError(String(e));return false}finally{busyRef.current=false;setSaving(false)}}
 async function persistCurrent(openCrops=false,automatic=false){const b=bookRef.current;if(!b)return;const next=checkpoint(b,plan,new Date().toISOString());if(automatic&&next===b&&revisionRef.current!==null){savedRef.current=plan;return}if(await persistBook(next)){savedRef.current=plan;setMessage(automatic?'Auto-saved on this device':'Scene saved on this device');if(openCrops)window.location.assign('./crop-calculator/?farm=saved')}}
 async function save(openCrops=false){await persistCurrent(openCrops)}
 async function projectAction(action:'copy'|'new'|'open'|'rename'|'delete',id=''){const b=bookRef.current;if(!b||busyRef.current||pointer.current||rectangleRef.current||touchPoints.current.size)return;try{const now=new Date().toISOString();let next=checkpoint(b,plan,now);if(action==='copy'||action==='new')next=addProject(next,crypto.randomUUID(),projectName,action==='copy'?plan:starterPlan(),now);if(action==='open')next=switchProject(next,id);if(action==='rename')next=renameProject(next,rename);if(action==='delete'){if(!window.confirm('Delete this saved project and its versions?'))return;next=removeProject(next,id)}if(await persistBook(next)){const p=latestPlan(next);if(action==='copy'||action==='new'||action==='open'){setPlan(p);setPast([]);setFuture([]);setSelection(new Set());setProposal(null);clearImage();setMode('select');setProjectName('')}else savedRef.current=plan;setMessage('Project library updated')}}catch(e){setError(String(e))}}
 function restoreVersion(index:number){if(!book||saving)return;const v=activeProject(book).versions[index];if(!v)return;commit(v.plan);clearImage();setSelection(new Set());setMessage('Version restored as unsaved layout')}
 function generateShare(){
  try {
   const code=encodeShare(plan,shareRooms);
   const link=workspace?'':new URL('/#layout='+code,window.location.origin).href;
   setShareText(code);setSharePreview(null);setShareError('');setShareLink(link);
   return link;
  } catch(e) {
   setShareText('');setShareLink('');setSharePreview(null);setShareError(String(e));
   return '';
  }
 }
 function dismissIncomingShare(){
  setIncomingShare(false);
  if(location.hash.startsWith('#layout='))history.replaceState(history.state,'',location.pathname+location.search);
 }
 function copyCurrentShare(){
  const link=generateShare();
  if(link)void copyShare(link,'Share link copied');
 }
 function previewShare(){try{setSharePreview(decodeShare(shareText));setShareError('')}catch(e){setSharePreview(null);setShareError(String(e))}}
 function applyShare(){if(!sharePreview||!ready)return;commit(sharePreview);clearImage();setSelection(new Set());setMode('select');setSharePreview(null);dismissIncomingShare();setMessage('Shared layout opened')}
 async function copyShare(value:string,confirmation='Share text copied'){try{await navigator.clipboard.writeText(value);setMessage(confirmation)}catch{setShareError('Clipboard unavailable. Select and copy the text manually.')}}
 async function load(file:File,mapOnly:boolean){try{if(file.size>2*1024*1024)throw Error('File too large');const json=JSON.parse(await file.text());commit(mapOnly?{schema:2,map:decodeMap(json),season:plan.season,objects:[]}:decodePlan(json));setSelection(new Set());setMessage('Imported local file');setError('')}catch(e){setError(String(e))}}
 function png(){const c=document.createElement('canvas');c.width=plan.map.w*TILE;c.height=plan.map.h*TILE;const ctx=c.getContext('2d');if(!ctx)return;drawTerrain(ctx,plan.map,plan.season);imageLayer(ctx,false);if(maskVisible)drawRestrictionLayer(ctx,plan.map,restrictionLayer);drawObjects(ctx,plan,new Set(),water,grid,null,true,atlas,protectedTiles,junimoReport?.tiles,gardenReport);drawLighting(ctx,plan.map,light);const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='original-farm-scene.png';a.click()}
 const catalog=useMemo(()=>ITEMS.filter(entry=>fullScaleCatalogAvailable(entry.id,practiceTerrain,showPracticeObjects)),[practiceTerrain,showPracticeObjects]);
 const categories=useMemo(()=>['All',...new Set(catalog.map(i=>i.category))],[catalog]),results=useMemo(()=>catalog.filter(i=>(category==='All'||i.category===category)&&i.name.toLowerCase().includes(query.trim().toLowerCase())),[catalog,category,query]);
 const linkedRoomCount=sharePreview?.objects.filter(o=>o.interior!==undefined).length??0;
 const shareConfirmation=sharePreview&&<div className="map-confirm">
  {incomingShare&&<SharedMapPreview plan={sharePreview}/>}
  <p>{sharePreview.map.name} · {sharePreview.season} · {sharePreview.objects.length} objects · {linkedRoomCount} linked {linkedRoomCount===1?'room':'rooms'}.</p>
  <button onClick={applyShare}>Open shared layout</button>
  <button onClick={()=>{setSharePreview(null);dismissIncomingShare()}}>Cancel preview</button>
 </div>;
 const browseCategories=categories.filter(name=>name!=='All');
 const totals=Object.entries(plan.objects.reduce<Record<string,number>>((a,o)=>{a[o.itemId]=(a[o.itemId]||0)+1;return a},{})).sort((a,b)=>b[1]-a[1]);
 const categoryControls=<div className="map-category-nav" role="group" aria-label="Object categories">
    {browseCategories.map(name=><button key={name} aria-label={'Browse '+name} aria-controls="map-object-library" aria-pressed={catalogOpen&&category===name} onClick={event=>openCatalog(event.currentTarget,name)}>{name}</button>)}
   </div>;
 const recentItems=recent.flatMap(id=>{
  const entry=catalog.find(i=>i.id===id);
  return entry?[entry]:[];
 });
 const catalogItemButton=(entry:(typeof catalog)[number],recentEntry=false)=><button
  key={entry.id} type="button" className="catalog-item"
  aria-label={(recentEntry?'Recent ':'Place ')+entry.name}
  aria-pressed={mode==='place'&&item===entry.id}
  onClick={()=>chooseFromCatalog(entry.id)}>
  <ItemIcon id={entry.id} season={plan.season} atlas={atlas}/>
  <span className="catalog-item-label"><strong>{entry.name}</strong><small>{entry.w} × {entry.h}{entry.documented?' · game tiles':' tiles'}</small></span>
 </button>;
 const quickControls=<div className="map-quickbar" role="group" aria-label="Quick planning controls">
 <button className="quick-brush" disabled={!ready||saving} onClick={event=>openCatalog(event.currentTarget)}><ItemIcon id={item} season={plan.season} atlas={atlas}/><span><small>Current brush · /</small><strong>{current.name}</strong><small>{rotation?current.h:current.w} × {rotation?current.w:current.h} tiles</small></span><span aria-hidden="true">⌕</span></button>
 <div className="matching-building-tools" role="group" aria-label="Place buildings matching the farm">
 {(['game-farmhouse','game-greenhouse'] as const).map(id=><button key={id} type="button" disabled={!ready||saving} aria-pressed={mode==='place'&&item===id} aria-label={id==='game-farmhouse'?'Place matching farmhouse':'Place matching greenhouse'} onClick={()=>choose(id)}><ItemIcon id={id} season={plan.season} atlas={atlas}/><span>{id==='game-farmhouse'?'Farmhouse':'Greenhouse'}<small>{itemById.get(id)!.w} × {itemById.get(id)!.h}</small></span></button>)}
 </div>
 {workspace&&<button disabled={!ready||saving||imagePending} onClick={()=>screenshotInput.current?.click()}>Use farm screenshot</button>}
 <label>Landscape<select aria-label="Quick landscape" value={plan.map.source==='original'||BUILTIN_FARMS.some(f=>f.id===plan.map.id)?plan.map.id:''} disabled={!ready||saving} onChange={e=>{if(e.target.value&&e.target.value!==plan.map.id){setPendingMap(e.target.value)}}}><option value="" disabled>Local terrain</option><optgroup label="Vanilla terrain references (preview)">{BUILTIN_FARMS.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</optgroup><optgroup label="Original practice landscapes">{MAPS.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</optgroup></select></label>
 <label>Season<select aria-label="Quick season" disabled={!ready||saving} value={plan.season} onChange={e=>commit({...plan,season:e.target.value as Season})}>{SEASONS.map(s=><option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}</select></label>
 <button aria-pressed={grid} disabled={!ready||saving} onClick={()=>setGrid(v=>!v)}><WorkbenchIcon name="grid"/><span>Grid</span></button><button aria-pressed={water} disabled={!ready||saving} onClick={()=>setWater(v=>!v)}><WorkbenchIcon name="water"/><span>Water coverage</span></button><button aria-pressed={protection} disabled={!ready||saving} onClick={()=>setProtection(v=>!v)}><WorkbenchIcon name="shield"/><span>Scarecrows</span></button>
 
 </div>;
 const editControls=<div className="map-toolbar" role="group" aria-label="Canvas editing tools">{!workspace&&<button className="map-mobile-library" ref={mobileCatalogToggle} aria-label="Toggle object library" aria-controls="map-object-library" aria-expanded={catalogOpen} onClick={toggleCatalog}><WorkbenchIcon name="library"/><span>Objects</span></button>}<div className="map-modes" role="group" aria-label="Editing modes">{((workspace?['place','select','erase','pan','terrain']:['place','select','erase','pan']) as Mode[]).map(m=><button key={m} aria-pressed={mode===m} onClick={()=>setMode(m)}><WorkbenchIcon name={m}/><span>{m[0].toUpperCase()+m.slice(1)}</span></button>)}</div><div className="map-batch" role="group" aria-label="Batch editing"><button aria-pressed={mode==='box'} onClick={()=>setMode('box')}><WorkbenchIcon name="box"/><span>Box select</span></button><button aria-pressed={mode==='fill'} disabled={current.w!==1||current.h!==1} onClick={()=>setMode('fill')}><WorkbenchIcon name="fill"/><span>Fill area</span></button><button disabled={!clipboard.length} aria-pressed={mode==='paste'} onClick={()=>setMode('paste')}><WorkbenchIcon name="paste"/><span>Paste</span></button></div><div className="map-zoom" role="group" aria-label="Canvas zoom"><button aria-label="Zoom out map" onClick={()=>zoom(1/1.2)}>−</button><span>{Math.round(view.scale*100)}%</span><button aria-label="Zoom in map" onClick={()=>zoom(1.2)}>+</button><button onClick={()=>fit()}>Fit</button></div></div>;
 return <><section hidden={!!linkedBuilding} className={'map-studio immersive-studio '+(!workspace?'map-first ':'workspace-map ')+(focus?'map-focus':'')} aria-label="Scene farm planner">
 <div className="map-header">
  <div className="map-title"><div><h2>Farm designer</h2><small>{plan.map.name} · {plan.map.w} × {plan.map.h} tiles · {plan.map.source==='original'?'Practice map':BUILTIN_FARMS.some(f=>f.id===plan.map.id)?'Farm reference':'Local map'}</small></div></div>
  <div className="map-actions">
   <div className="map-action-group" role="group" aria-label="Panels">
    <button className="map-desktop-library" ref={catalogToggle} aria-label="Toggle object library" aria-controls="map-object-library" aria-expanded={catalogOpen} onClick={toggleCatalog}><WorkbenchIcon name="library"/><span>Object library</span></button>
    <button aria-label="Toggle map settings" aria-controls="map-settings" aria-expanded={inspectorOpen} onClick={()=>setInspectorOpen(v=>!v)}><WorkbenchIcon name="settings"/><span>Settings</span></button>
   </div>
   <div className="map-action-group map-history" role="group" aria-label="Edit history">
    <button aria-label="Undo" title="Undo" onClick={undo} disabled={saving||!past.length}><WorkbenchIcon name="undo"/></button>
    <button aria-label="Redo" title="Redo" onClick={redo} disabled={saving||!future.length}><WorkbenchIcon name="redo"/></button>
   </div>
   <button className="map-focus-toggle" onClick={()=>setFocus(v=>!v)}><WorkbenchIcon name="focus"/><span>{focus?'Exit focus':'Focus'}</span></button>
   <button className="map-layouts-button" aria-haspopup="dialog" onClick={()=>{layoutDialog.current?.showModal();setGalleryOpen(true)}} disabled={!ready||saving}><WorkbenchIcon name="layout"/><span>Layouts</span></button>
   <details className="map-project-menu" ref={projectMenu}
    onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();closeProjectMenu(true)}}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))closeProjectMenu()}}>
    <summary><WorkbenchIcon name="project"/><span>Project</span><span aria-hidden="true">⌄</span></summary>
    <div>
     <select aria-label="Open building interior" className="building-picker" value="" disabled={!ready||saving} onChange={e=>{if(e.target.value){closeProjectMenu();setInside(e.target.value);setFocus(false)}}}><option value="">Building interiors…</option>{plan.objects.filter(o=>roomForItem(o.itemId)).map(o=><option key={o.id} value={o.id}>{itemById.get(o.itemId)?.name} · {o.x+1},{o.y+1}{o.interior?" · saved layout":""}</option>)}</select>
     {workspace&&<button onClick={()=>{closeProjectMenu(true);openInspector('.private-map-settings')}}>Set up my farm reference</button>}
     <button onClick={()=>{closeProjectMenu(true);openInspector('.scene-share')}}>Share layout</button>
     <button onClick={()=>{closeProjectMenu(true);exportDraft()}}>Download JSON</button>
     <button onClick={()=>{closeProjectMenu(true);png()}}>Export PNG</button>
    </div>
   </details>
  </div>
 </div>
 <dialog className="layout-gallery" ref={layoutDialog} aria-labelledby="layout-gallery-title" onClose={()=>setGalleryOpen(false)}>
  <header><h2 id="layout-gallery-title">Choose a farm layout</h2><button onClick={()=>layoutDialog.current?.close()} aria-label="Close layout gallery">Close</button></header>
  {galleryOpen&&<Suspense fallback={<p role="status">Loading layouts…</p>}>
   <LayoutGallery mapId={plan.map.id} season={plan.season} apply={id=>{if(applyLayoutExample(id))layoutDialog.current?.close()}}/>
  </Suspense>}
 </dialog>
 {incomingShare&&<section className="map-section" aria-label="Shared layout preview">
  <h3>Shared layout preview</h3>
  {shareConfirmation}
  {shareError&&<><p role="alert" className="error">{shareError}</p><button onClick={()=>{dismissIncomingShare();setShareError('')}}>Dismiss</button></>}
 </section>}
 {workspace&&quickControls}
 {plan.map.id==='local-starplan-6'&&<p className="map-water-status">Sand colors are illustrative. Sprinklers need non-sandy soil. <a href="https://stardewvalleywiki.com/Farm_Maps#Beach_Farm" target="_blank" rel="noreferrer">Beach Farm reference</a></p>}
 {pendingMap&&<div className="map-confirm map-landscape-confirm" role="region" aria-label="Confirm landscape change"><p>Start a new layout on {[...BUILTIN_FARMS,...MAPS].find(m=>m.id===pendingMap)?.name}. Your current layout can be restored with Undo.</p>{BUILTIN_FARMS.some(f=>f.id===pendingMap)?<><button className="primary" onClick={()=>switchLandscape(true)}>Start farm</button><button onClick={()=>switchLandscape(false)}>Start empty</button></>:<><button className="primary" onClick={()=>switchLandscape(false)}>Start empty</button><button onClick={()=>switchLandscape(true)}>Load example</button></>}<button onClick={()=>setPendingMap(null)}>Cancel</button></div>}
 <div aria-busy={saving} inert={saving} className={"map-workspace "+(catalogOpen?"catalog-open ":"")+(inspectorOpen?"inspector-open":"")}>
 <aside id="map-object-library" className="map-catalog" aria-label="Object library" hidden={!catalogOpen} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();closeCatalog()}}}><div className="catalog-top"><div className="catalog-heading"><h3>Objects <small>{catalog.length}</small></h3><button aria-label="Close object library" onClick={closeCatalog}>×</button></div><input ref={search} aria-label="Search objects" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find an object…"/><label><input type="checkbox" aria-label="Show practice objects" checked={showPracticeObjects} onChange={e=>setShowPracticeObjects(e.target.checked)}/> Show practice objects (crops &amp; equipment)</label></div><div className="catalog-tabs">{categories.map(c=><button key={c} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c}</button>)}</div>
 {catalogOpen&&recentItems.length>0&&!query.trim()&&category==='All'&&<section className="catalog-recent" aria-label="Recently used objects">
  <h4>Recently used</h4>
  <div className="catalog-items">{recentItems.map(entry=>catalogItemButton(entry,true))}</div>
 </section>}
 <div className="catalog-items">{catalogOpen&&results.map(entry=>catalogItemButton(entry))}
 {catalogOpen&&!results.length&&<div className="catalog-empty"><p>No matching objects.</p><button onClick={()=>{setQuery('');setCategory('All');search.current?.focus()}}>Clear filters</button></div>}</div></aside>
 <div className="map-center">
 {!workspace&&<aside className="map-control-deck" aria-label="Farm design controls"><div className="deck-heading"><strong>Design controls</strong><small>Choose · place · refine</small></div>{quickControls}<div className="deck-group-label">Object categories</div>{categoryControls}<div className="deck-group-label">Editing &amp; zoom</div>{editControls}</aside>}
 <div ref={host} className="map-viewport" style={{"--map-ratio":plan.map.w+" / "+plan.map.h} as React.CSSProperties} data-terrain-art={plan.map.restrictions?.source==='local-restriction-mask'&&/^local-starplan-[0-7]$/.test(plan.map.id)?REFERENCE_ART_STYLE:'original'} data-camera-x={view.x} data-camera-y={view.y} data-camera-scale={view.scale} data-active-brush={item} data-brush-width={rotation?current.h:current.w} data-brush-height={rotation?current.w:current.h}><canvas ref={canvas} tabIndex={0} aria-label="Interactive original farm map" aria-describedby="scene-keyboard-help" onBlur={()=>setKeyboardTile(null)} onPointerDown={e=>{setKeyboardTile(null);down(e)}} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onPointerLeave={()=>setHover(null)} onKeyDown={keyboard} onContextMenu={e=>{e.preventDefault();openCatalog()}} style={{cursor:mode==='pan'?'grab':mode==='select'?'default':'crosshair'}}/><div className="environment-layer" aria-hidden="true"><canvas ref={effectCanvas} data-weather={weather} data-motion={motionActive?"active":"static"}/></div><div className="map-overlay-label" data-season={plan.season}><WorkbenchIcon name={plan.season}/><span>{plan.season} · {light} · {grid?'Grid on':'Grid off'}</span></div>{mode==='place'&&<div className="map-brush-label" aria-label="Active placement brush"><span><strong>Placing {current.name}</strong><small>{rotation?current.h:current.w} × {rotation?current.w:current.h} tiles</small></span><button type="button" aria-label="Cancel placement" title="Cancel placement (Esc)" onClick={()=>{setMode('select');setHover(null);canvas.current?.focus({preventScroll:true});}}>Cancel</button></div>}{<button className="workspace-motion-toggle" aria-pressed={animate&&!reducedMotion} aria-label="Toggle scene motion" disabled={reducedMotion} onClick={()=>setAnimate(v=>!v)}><span aria-hidden="true">{animate&&!reducedMotion?'Ⅱ':'▷'}</span> {reducedMotion?'Motion off':animate?'Pause motion':'Live scene'}</button>}{miniOpen&&<div className="map-minimap"><div><span>Map overview</span><button aria-label="Hide minimap" onClick={()=>setMiniOpen(false)}>−</button></div><canvas ref={miniRef} width={160} height={104} tabIndex={0} aria-label="Map overview; click to center or use arrow keys to pan" onClick={jumpMini} onKeyDown={e=>{const k=e.key;if(!k.startsWith('Arrow')&&k!=='Home')return;e.preventDefault();if(k==='Home'){fit();return}const v=viewRef.current;setCamera({...v,x:v.x+(k==='ArrowLeft'?80:k==='ArrowRight'?-80:0),y:v.y+(k==='ArrowUp'?80:k==='ArrowDown'?-80:0)})}}/></div>}{!miniOpen&&<button className="mini-show" onClick={()=>setMiniOpen(true)}>Show minimap</button>}</div>

 {workspace&&editControls}
 {water&&<div className="map-water-status"><span>{cropCount?covered+' of '+cropCount+' crops watered':'Place crops to measure watering coverage'}</span><button onClick={()=>openInspector('.irrigation-optimizer')}>Optimize watering</button></div>}
  <p id="scene-keyboard-help" className="map-sr-only">Use Shift and the arrow keys to choose a tile and Enter to place, select or erase. Use the arrow keys on their own to pan.</p>
  <span className="map-sr-only" role="status">{keyboardTile&&('Tile '+(keyboardTile.x+1)+', '+(keyboardTile.y+1)+': '+(itemById.get(occupied.get(posKey(keyboardTile.x,keyboardTile.y))?.itemId??'')?.name??plan.map.tiles[keyboardTile.y*plan.map.w+keyboardTile.x]))}</span>
  {protection&&<div className="map-water-status"><span>{cropCount?protectedCrops+' of '+cropCount+' crops within scarecrow range':'Place crops and regular or Deluxe Scarecrows to check protection'}</span><small>Protection layer · amber</small></div>}
  <div className="map-feedback"><span role="status"><span className="map-status-message" key={message||'ready'}>{message||'Ready to edit'}</span></span>{error&&<span role="alert"><span className="map-status-message" key={error}>{error}</span></span>}</div>
  {publicDraftDirty&&<div className="map-selection-actions"><span>Edits can recover after refresh in this tab. Download a copy before closing it.</span><button type="button" onClick={exportDraft}>Download draft JSON</button></div>}
  {mode==='move'&&touchMoveTarget&&<div className="map-selection-actions" role="group" aria-label="Confirm move">
   <span role="status">{movePreview?.error??('Preview at tile '+(touchMoveTarget.x+1)+', '+(touchMoveTarget.y+1))}</span>
   <button type="button" disabled={!movePreview?.plan||saving} onClick={()=>{if(movePreview?.plan){commit(movePreview.plan);setMode('select');setTouchMoveTarget(null)}}}>Confirm move</button>
   <button type="button" onClick={()=>{setMode('select');setTouchMoveTarget(null);setHover(null);setError('')}}>Cancel move</button>
  </div>}
  <div className="touch-hint">Touch: tap to edit · drag to pan · pinch to zoom. Box / fill: drag a rectangle.</div><div className="map-bottom"><span data-scene-count={plan.objects.length}>{hover?'Tile '+(hover.x+1)+', '+(hover.y+1):plan.objects.length+' placed objects'}</span><span>{mode==='place'?current.name+' · '+(rotation?current.h:current.w)+'×'+(rotation?current.w:current.h):mode==='box'?'Drag to select objects':mode==='fill'?'Drag to fill empty legal tiles':mode==='paste'?'Click to paste copied objects':mode==='move'?'Mouse: hover to preview · Touch: tap to preview, then confirm':mode==='select'?'Select objects to move or delete':mode==='pan'?'Drag to pan':mode==='terrain'?'Paint '+terrainBrush+' terrain':'Click or drag to erase'}</span><span>{invalid||(backdrop?'Private screenshot reference':'Original schematic scene')}</span></div>
 {mode==='terrain'&&<div className="map-selection-actions"><label>Terrain brush <select aria-label="Terrain brush" value={terrainBrush} onChange={e=>setTerrainBrush(e.target.value as Terrain)}>{TERRAIN.map(t=><option key={t} value={t}>{t}</option>)}</select></label><span>Drag to paint the placement mask. Existing objects are protected.</span></div>}{mode==='place'&&<div className="map-selection-actions"><button disabled={current.fixedOrientation} onClick={()=>setRotation(v=>v?0:1)}>Rotate (R)</button><span>{current.category==='Buildings'?'Ground footprint sets placement; the full roof is drawn above it.':'Drag one-tile objects to paint. Right-click searches the catalog.'}</span></div>}
 {mode==='select'&&<div className="map-selection-actions"><label className="multi-select-toggle"><input type="checkbox" checked={appendSelection} onChange={e=>setAppendSelection(e.target.checked)}/> Add to selection</label><span>Shift-click or enable multi-select on touchscreens.</span></div>}{selected.length>0&&<div className="map-selection-actions"><strong>{selected.length} selected</strong>{selected.length===1&&<span>{itemById.get(selected[0].itemId)?.name}</span>}{selected.length===1&&itemById.get(selected[0].itemId)?.category==='Buildings'&&<button onClick={()=>{choose(selected[0].itemId);setSelection(new Set())}}>Place another matching building</button>}{selected.length===1&&roomForItem(selected[0].itemId)&&<button onClick={()=>{setInside(selected[0].id);setFocus(false)}}>Enter selected building</button>}<button onClick={()=>{setHover(null);setMode('move');canvas.current?.focus({preventScroll:true})}}>Move selection</button><button onClick={copySelection}>Copy selection</button><button onClick={()=>{const data=copyObjects(plan,selection);if(data.length){setClipboard(data);setMode('paste');setMessage('Choose a legal location for the duplicate');canvas.current?.focus({preventScroll:true})}}}>Duplicate selection</button>{selected.length===1&&itemById.get(selected[0].itemId)?.category!=='Buildings'&&<button onClick={()=>{choose(selected[0].itemId);setRotation(selected[0].rotation);setSelection(new Set())}}>Place another matching object</button>}<button onClick={removeSelection}>Delete selected</button><button onClick={()=>{setSelection(new Set());setMode('select')}}>Deselect</button></div>}
 </div>
 <aside id="map-settings" className="map-inspector" hidden={!inspectorOpen}><div className="map-section"><h3>Landscape</h3><p className="map-note">Eight vanilla terrain reference previews with original schematic art. Base restriction flags sourced from <a href={STARPLAN_REFERENCE_DIR} target="_blank" rel="noreferrer">Starplan</a>; game patch, dynamic occupancy and commercial rights are unverified. No original game artwork.</p><div className="landscape-list">{BUILTIN_FARMS.map(m=><button key={m.id} aria-pressed={plan.map.id===m.id} onClick={()=>{setPendingMap(m.id);requestAnimationFrame(()=>document.querySelector('.map-landscape-confirm')?.scrollIntoView({block:'nearest'}))}}>{inspectorOpen&&<MapThumbnail id={m.id} season={plan.season}/>}<span>{m.name}<small>{m.w} × {m.h} · reference</small></span></button>)}</div>{BUILTIN_FARMS.some(f=>f.id===plan.map.id)&&<div className="reference-grid-guide"><strong>Base terrain reference</strong><p className="map-note">The painted woods, waterways, sand and fields illustrate the reference layout. Turn on restriction colors to inspect the underlying planning flags. Existing dynamic objects are not encoded. The original greenhouse ground changes on first removal in four supported farm references.</p><label>Restriction layer<select aria-label="Reference restriction layer" value={restrictionLayer} onChange={e=>{setRestrictionLayer(e.target.value as RestrictionLayer);setMaskVisible(true)}}><option value="access">Accessible</option><option value="build">Buildable</option><option value="till">Tillable</option></select></label><label><input type="checkbox" checked={maskVisible} onChange={e=>setMaskVisible(e.target.checked)}/> Show restriction colors</label></div>}<p className="map-note">Original practice landscapes (not game maps):</p><div className="landscape-list">{MAPS.map(m=><button key={m.id} aria-pressed={plan.map.source==='original'&&plan.map.id===m.id} onClick={()=>{setPendingMap(m.id);requestAnimationFrame(()=>document.querySelector('.map-landscape-confirm')?.scrollIntoView({block:'nearest'}))}}>{inspectorOpen&&<MapThumbnail id={m.id} season={plan.season}/>}<span>{m.name}<small>{m.w} × {m.h}</small></span></button>)}</div><div className="season-switch">{SEASONS.map(s=><button key={s} aria-pressed={plan.season===s} onClick={()=>commit({...plan,season:s})}>{s}</button>)}</div></div>
 <div className="map-section"><h3>Farm layout ideas</h3><p className="map-note">Sixteen editable examples: twelve farm-reference designs (including beginner, decorative, livestock and high-throughput layouts) and four original practice layouts. Loading replaces the scene; Undo restores it. Reference examples keep starter markers, not actual owned buildings or exact game maps.</p><label>Layout example<select aria-label="Layout example" value={presetId} onChange={e=>setPresetId(e.target.value as AnyPresetId)}><optgroup label="Twelve farm reference designs">{REFERENCE_LAYOUT_PRESETS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</optgroup><optgroup label="Original practice layouts">{LAYOUT_PRESETS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</optgroup></select></label><p className="map-note">{[...REFERENCE_LAYOUT_PRESETS,...LAYOUT_PRESETS].find(p=>p.id===presetId)?.note} {REFERENCE_LAYOUT_PRESETS.find(p=>p.id===presetId)?.stage&&'Stage: '+REFERENCE_LAYOUT_PRESETS.find(p=>p.id===presetId)?.stage}</p><button disabled={!ready||saving} onClick={()=>applyLayoutExample(presetId)}>Load layout example</button><details open={examplePreviewOpen} onToggle={e=>setExamplePreviewOpen(e.currentTarget.open)}><summary>Preview selected layout and building budget</summary>{examplePreviewOpen&&<LayoutExamplePreview id={presetId} season={plan.season}/>}</details>{construction&&<details><summary>Reference building budget and crop coverage</summary><p>{construction.priced} priced base building markers · {construction.gold.toLocaleString()}g · {construction.unpriced} unpriced schematic markers</p><p>{Object.entries(construction.materials).map(([name,n])=>n+' '+name).join(' · ')||'No priced materials'}</p><p>{construction.watered} / {construction.crops} crop markers watered · {construction.protected} / {construction.crops} within scarecrow range</p><small>Standard base construction prices, not upgrade costs, materials in storage, building ownership or exact terrain rules. <a href="https://stardewvalleywiki.com/Carpenter%27s_Shop">Carpenter reference</a></small></details>}</div>
 {inspectorOpen&&<FarmAccessDiagnostic plan={plan}/>}
 <div className="map-section"><h3>Appearance</h3><label className="art-mode-label">Artwork<select aria-label="Farm artwork style" value={artMode} onChange={e=>setArtMode(e.target.value as ArtMode)}><option value="hybrid">Free-art hybrid</option><option value="original">Original pixel art</option></select></label><p className="map-note" data-art-state={artStatus}>{atlas?"Kenney CC0 decorations + original art":artFailed?"Art pack unavailable; using original art":artStatus==="loading"?"Loading local free-art pack…":"Original pixel art selected."} <a href="/art/credits.html">Artwork credits</a></p><div className="light-switch" role="group" aria-label="Scene lighting">{(['day','dusk','night'] as Light[]).map(v=><button key={v} aria-pressed={light===v} onClick={()=>setLight(v)}>{v}</button>)}</div><div className="weather-switch" role="group" aria-label="Scene weather">{(['clear','rain','snow'] as Weather[]).map(v=><button key={v} aria-pressed={weather===v} onClick={()=>setWeather(v)}>{v}</button>)}</div><label><input type="checkbox" checked={animate} onChange={e=>setAnimate(e.target.checked)}/> Animate environment</label>{reducedMotion&&<p className="map-note">Reduced motion is enabled; animation is paused.</p>}<p className="map-note">Weather and lighting are visual previews only. PNG exports exclude temporary weather and motion effects.</p></div><div className="map-section"><h3>Layers</h3><label><input type="checkbox" checked={grid} onChange={e=>setGrid(e.target.checked)}/> Tile grid</label><label><input type="checkbox" checked={water} onChange={e=>setWater(e.target.checked)}/> Irrigation coverage</label><label><input type="checkbox" checked={garden} onChange={e=>setGarden(e.target.checked)}/> Bee House &amp; fruit tree planning</label>{gardenReport&&<div className="map-note" data-garden-summary><p>{gardenReport.beeRows.filter(b=>b.flowers>0).length} / {gardenReport.beeRows.length} bee houses near eligible flower markers · {gardenReport.flowers} flower markers. Gold = potential honey range, not a bloom or honey-price prediction.</p><p>{gardenReport.treeRows.filter(t=>t.conflicts>0).length} / {gardenReport.treeRows.length} fruit saplings with potential spacing or object conflicts. Green = clearance, red = flagged tiles. Immature trees only; permanent structure exceptions and unmodeled terrain mean this is advisory.</p></div>}<label><input type="checkbox" checked={junimo} onChange={e=>setJunimo(e.target.checked)}/> Junimo Hut harvest range</label>{junimoReport&&<p className="map-note" data-junimo-summary>{junimoReport.huts} huts · {junimoReport.tiles.size} geometric tiles · {junimoReport.inRange} / {junimoReport.crops} crop markers in range. Purple marks the 17 × 17 reference area centered on each hut doorway. Counts include blocked tiles and hut footprints; overlap is counted once. Rain, winter, crop eligibility, entrance obstacles and actual harvest timing are not simulated.</p>}<p className="map-note">Water, cliffs and forest block placement. Reference terrain and documented footprints are not exact game collision data.</p></div>
 <div className="map-section irrigation-optimizer"><h3>Watering optimizer</h3><p className="map-note">Cover existing unwatered crop markers without replacing objects. Limit the region, available devices and a user-entered construction cost. Small searches are exact; large or time-limited searches return feasible suggestions.</p><label>Device<select aria-label="Optimizer sprinkler" value={optimizerType} onChange={e=>{setOptimizerType(e.target.value as SprinklerId);setProposal(null)}}>{sprinklerIds.map(id=><option key={id} value={id}>{itemById.get(id)?.name}</option>)}</select></label><label>Max new devices<input aria-label="Max new devices" type="number" min={1} max={30} value={optimizerLimit} onChange={e=>{setOptimizerLimit(Number(e.target.value));setProposal(null)}}/></label><label>Available craftable devices<input aria-label="Available craftable devices" type="number" min={0} max={30} value={optimizerStock} onChange={e=>setOptimizerStock(Number(e.target.value))}/></label><label>Cost per device (g, your estimate)<input aria-label="Optimizer unit cost" type="number" min={0} max={100000000} value={optimizerCost} onChange={e=>setOptimizerCost(Number(e.target.value))}/></label><label>Budget (g)<input aria-label="Optimizer budget" type="number" min={0} max={100000000} value={optimizerBudget} onChange={e=>setOptimizerBudget(Number(e.target.value))}/></label><label><input type="checkbox" checked={optimizerSelected} onChange={e=>setOptimizerSelected(e.target.checked)}/> Only selected crop markers</label><label><input type="checkbox" checked={optimizerRegion} onChange={e=>setOptimizerRegion(e.target.checked)}/> Restrict to tile rectangle</label>{optimizerRegion&&<div className="formgrid">{(['left','top','right','bottom'] as const).map(k=><label key={k}>{k}<input aria-label={'Optimizer '+k} type="number" min={0} max={k==='left'||k==='right'?plan.map.w-1:plan.map.h-1} value={optimizerBounds[k]} onChange={e=>setOptimizerBounds(old=>({...old,[k]:Number(e.target.value)}))}/></label>)}</div>}<button disabled={!ready||optimizing} onClick={optimize}>Suggest irrigation</button>{optimizing&&<button onClick={stopOptimizer}>Cancel irrigation search</button>}{activeProposal&&<div className="irrigation-result" role="status"><strong>{activeProposal.before} → {activeProposal.after} / {activeProposal.total} crops</strong><div className="progress-track"><span style={{width:(activeProposal.total?100*activeProposal.after/activeProposal.total:0)+'%'}}/></div><small>{activeProposal.added} new devices · {activeProposal.after-activeProposal.before} additional crops · {activeProposal.remaining} uncovered</small><p className="map-note">{activeProposal.algorithm==='exact'?'Exact optimum for this candidate set':activeProposal.algorithm==='time-limited'?'Time-limited feasible result':'Greedy feasible result'} · {activeProposal.candidates} candidates · {activeProposal.cost.toLocaleString()}g estimated cost · {activeProposal.limit} affordable/available device limit</p><button disabled={!activeProposal.added} onClick={()=>{commit({...plan,objects:activeProposal.objects});setProposal(null)}}>Apply irrigation</button><button onClick={()=>setProposal(null)}>Dismiss proposal</button></div>}</div><div className="map-section"><h3>Layout overview</h3><div className="map-stats"><div><strong>{plan.objects.length}</strong><small>Objects</small></div><div><strong>{cropCount}</strong><small>Crops</small></div><div><strong>{covered}</strong><small>Covered</small></div><div><strong>{occupied.size}</strong><small>Used tiles</small></div></div><details><summary>Object inventory</summary><div className="map-inventory">{totals.map(([id,n])=><div key={id}><span>{itemById.get(id)?.name}</span><b>{n}</b></div>)}</div></details></div>
 {workspace&&<div className="map-section private-map-settings"><h3 tabIndex={-1}>Private farm reference</h3><p className="map-note">Choose a full-map screenshot to place over the current grid. Adjust the grid or mark blocked terrain if you need accurate placement for your farm.</p><p className="map-note">The image stays in this browser session. Saved projects contain the terrain and objects.</p><label>Vanilla farm grid (dimensions only)<select aria-label="Vanilla farm grid" value="" onChange={e=>{const g=VANILLA_FARM_GRIDS.find(x=>String(x.id)===e.target.value);if(g){setLocalW(g.w);setLocalH(g.h);setSaveImport(null)}}}><option value="">Choose a reference size…</option>{VANILLA_FARM_GRIDS.map(g=><option key={g.id} value={g.id}>{g.name} · {g.w} × {g.h}</option>)}</select></label><p className="map-note">Game-version reference dimensions only. No actual terrain or official artwork is included. Create the private map or align your own screenshot next.</p><div className="formgrid two"><label>Map width<input aria-label="Private map width" type="number" min={8} max={160} value={localW} onChange={e=>{setLocalW(Number(e.target.value));setSaveImport(null)}}/></label><label>Map height<input aria-label="Private map height" type="number" min={8} max={160} value={localH} onChange={e=>{setLocalH(Number(e.target.value));setSaveImport(null)}}/></label></div><details><summary>Import game Data Layers (3 files)</summary><p className="map-note">In the same farm, export Accessible, Buildable and Tillable via <code>data-layers export</code>. Choose the matching grid above; select all three JSON files together. Export from a cleared farm for a reusable planning snapshot. Existing occupied tiles remain restricted. No files are uploaded.</p><label>Data Layers JSON files<input aria-label="Import Data Layers JSON" type="file" accept=".json,application/json" multiple disabled={!ready||saving} onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';if(files.length)void loadDataLayers(files)}}/></label></details><details><summary>Import compact restriction reference (1 file)</summary><p className="map-note">Choose a locally obtained three-bit RLE text file (count + a–h). The eight exact pinned Starplan files identify their farm and grid automatically; other files require the matching grid above. This reference describes base restrictions, not verified game version, live occupancy, warps or artwork. No files are uploaded. <a href={STARPLAN_REFERENCE_DIR} target="_blank" rel="noreferrer">View the eight external reference files</a> (download locally; no automatic fetch).</p><label>Restriction text<input aria-label="Import restriction text" type="file" accept=".txt,text/plain" disabled={!ready||saving} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void loadRestrictionMask(f)}}/></label></details>{plan.map.restrictions&&<div className="reference-grid-guide"><strong>{plan.map.restrictions.source==='local-restriction-mask'?'Local compact restriction reference':'Local Data Layers snapshot'}</strong>{referenceFarmId(plan.map)!==undefined&&<p className="map-note">{plan.map.name}. Known pinned reference label; not a game-version certificate.</p>}<p className="map-note">Clear {restrictionCounts(plan.map.restrictions).clear} · Buildable {restrictionCounts(plan.map.restrictions).buildable} · Tillable {restrictionCounts(plan.map.restrictions).tillable} · Occupied {plan.map.restrictions.source==='local-restriction-mask'?'not encoded':restrictionCounts(plan.map.restrictions).occupied}. These are independent layers, not terrain artwork or verified base-map data.</p><label>Show restriction layer<select value={restrictionLayer} onChange={e=>setRestrictionLayer(e.target.value as RestrictionLayer)}><option value="access">Accessible</option><option value="build">Buildable</option><option value="till">Tillable</option></select></label><label><input type="checkbox" checked={maskVisible} onChange={e=>setMaskVisible(e.target.checked)}/> Show restriction colors</label><p className="map-note">Green: clear / allowed · gray: restricted · amber: occupied · blue: warp · purple: tilled. Generic object rules are conservative; sprinkler sand restrictions are not inferred.</p><button onClick={()=>download('data-layers-terrain.json',JSON.stringify(plan.map))}>Export local restriction map</button></div>}<button disabled={!ready||imagePending} onClick={()=>{if(plan.objects.length&&!window.confirm('Start a new private map? Current objects will be removed. Undo restores the previous layout.'))return;createLocal()}}>New private map</button>{plan.map.source==='local'&&<details><summary>Paint a terrain rectangle</summary><p className="map-note">Zero-based coordinates from the top-left. Mark blocked regions in one reversible action; not automatic map reconstruction.</p><div className="formgrid two">{(['x','y','w','h'] as const).map(k=><label key={k}>{({x:'Left tile X',y:'Top tile Y',w:'Rectangle width',h:'Rectangle height'})[k]}<input type="number" min={k==='x'||k==='y'?0:1} max={k==='x'||k==='w'?plan.map.w:plan.map.h} value={maskRect[k]} onChange={e=>setMaskRect({...maskRect,[k]:Number(e.target.value)})}/></label>)}</div><label>Rectangle terrain<select value={terrainBrush} onChange={e=>setTerrainBrush(e.target.value as Terrain)}>{TERRAIN.map(t=><option key={t}>{t}</option>)}</select></label><button disabled={!ready||saving} onClick={()=>{try{commit(paintTerrainRect(plan,maskRect,terrainBrush));setMessage('Private terrain rectangle applied');setError('')}catch(e){setError(String(e))}}}>Apply terrain rectangle</button></details>}<label>Farm screenshot<input ref={screenshotInput} aria-label="Farm screenshot" type="file" accept="image/png,image/jpeg,image/webp" disabled={imagePending||!ready} onChange={e=>{const f=e.target.files?.[0];if(f)void importImage(f);e.target.value=''}}/></label>{backdrop&&<><p className="map-note">{imageSize.width} × {imageSize.height} pixels · session only</p><div className="reference-grid-guide"><strong>Quick grid setup</strong><p className="map-note">Drag a rectangle on the screenshot to align the current grid to the visible farm area. Or use the numeric offsets below.</p><ScreenshotBounds image={backdrop} bounds={calibrationError?null:{x:cal.x,y:cal.y,width:cal.tileWidth*plan.map.w,height:cal.tileHeight*plan.map.h}} onChange={alignScreenshot}/><p className="map-note">Choose a possible grid only if the screenshot includes the complete map with no UI borders. These are dimension matches, not detected game tiles. Review the grid and paint blocked terrain.</p>{gridCandidates.length?<div className="reference-grid-options">{gridCandidates.map(g=><button key={g.tile} disabled={!ready||saving||imagePending} onClick={()=>applyScreenshotGrid(g)}>{g.w} × {g.h} · {g.tile}px</button>)}</div>:<p className="map-note">No integer square grid found. Use manual width, height and offsets.</p>}<button onClick={()=>download('private-terrain.json',JSON.stringify(plan.map))}>Export terrain package</button></div><label><input type="checkbox" checked={showImage} onChange={e=>setShowImage(e.target.checked)}/> Show screenshot</label><label><input type="checkbox" checked={maskVisible} onChange={e=>setMaskVisible(e.target.checked)}/> Show blocked mask</label><div className="formgrid two">{(['x','y','tileWidth','tileHeight'] as const).map(k=><label key={k}>{({x:'Offset X',y:'Offset Y',tileWidth:'Tile width px',tileHeight:'Tile height px'})[k]}<input type="number" step="any" min={k==='x'||k==='y'?0:1} value={cal[k]} onChange={e=>setCal(v=>({...v,[k]:Number(e.target.value)}))}/></label>)}</div><label>Image opacity<input type="range" min={0} max={1} step={.05} value={cal.opacity} onChange={e=>setCal(v=>({...v,opacity:Number(e.target.value)}))}/></label><button onClick={resetCalibration}>Fit reference to grid</button><button onClick={clearImage}>Remove screenshot</button>{calibrationError&&<p className="error" role="alert">{calibrationError}</p>}</>}</div>}
 {workspace&&<div className="map-section save-import"><h3>Import game save (preview)</h3><p className="map-note">1.6.x structural reader. Uses the dimensions entered in Private farm reference above. Imports known building footprints, sprinklers, crop and clearable vegetation/debris markers. Markers conservatively reserve their saved tile until removed; they do not reproduce actual game collision or passability. Not a full farm restoration.</p><label>Main SaveGame file<input aria-label="Import farm save" type="file" disabled={saveBusy||!ready} onChange={e=>{const f=e.target.files?.[0];if(f)void inspectSave(f);e.target.value=''}}/></label>{saveSnapshot&&<><p className="map-note">Version {saveSnapshot.version} · Farm type {saveSnapshot.farmType??'unknown'} · {saveSnapshot.records.length} records</p>{supportedVersion(saveSnapshot.version)&&saveSnapshot.farmFound?<><div className="reference-grid-guide"><strong>Import grid · {localW} × {localH} tiles</strong><p className="map-note">Recognized footprints need at least {saveBounds?.w} × {saveBounds?.h} tiles. This is a lower bound, not the real map size. {saveBounds?.outsideLimit?saveBounds.outsideLimit+' recognized records exceed the 160-tile editor limit.':''}</p>{saveGrid?.reference&&<><p className="map-note">{saveGrid.reference.name} vanilla reference: {saveGrid.reference.w} × {saveGrid.reference.h}. {saveGrid.exceedsReference?'Observed coordinates exceed this vanilla frame; check mods or custom farm data.':'Reference size applied by default; terrain remains unverified.'}</p><button onClick={()=>{setLocalW(saveGrid.w);setLocalH(saveGrid.h);setSaveImport(null)}}>Use reference grid</button></>}<button disabled={!saveBounds?.eligible} onClick={()=>{if(saveBounds){setLocalW(saveBounds.w);setLocalH(saveBounds.h);setSaveImport(null)}}}>Fit recognized objects</button></div>{plan.map.source==='local'&&<label><input type="checkbox" checked={usePrivateTerrain} onChange={e=>{setUsePrivateTerrain(e.target.checked);if(e.target.checked)setUseBuiltinTerrain(false);setSaveImport(null)}}/> Use current private terrain ({plan.map.w} × {plan.map.h})</label>}{saveGrid?.reference&&!saveGrid.exceedsReference&&<label><input type="checkbox" checked={useBuiltinTerrain} onChange={e=>{setUseBuiltinTerrain(e.target.checked);if(e.target.checked)setUsePrivateTerrain(false);setSaveImport(null)}}/> Use matching built-in {saveGrid.reference.name} terrain</label>}{useBuiltinTerrain&&<p className="map-note">Uses the pinned base restrictions, not a live terrain export. Saved dynamic changes and building collision may cause unmapped records. Compare with a blank-grid preview if needed.</p>}<button onClick={prepareSave}>Preview save import</button></>:<p className="error">Unsupported version or main Farm structure. No objects imported.</p>}</>}{saveImport&&<div className="save-preview"><strong>{saveImport.imported} / {saveImport.total} records mapped</strong><p>Unmapped: {saveImport.issues.length}. Grid {saveImport.plan.map.w} × {saveImport.plan.map.h}; {useBuiltinTerrain?'using matching built-in base restrictions; dynamic terrain and game patch are not verified.':usePrivateTerrain?'using the current terrain mask. Compare positions to your reference screenshot before applying.':'terrain is blank and unverified.'} Applying replaces the current scene objects; Undo restores the preceding layout.</p>{saveSnapshot&&<ObservedFarmPreview snapshot={saveSnapshot} plan={saveImport.plan} issues={saveImport.issues}/>}{saveSnapshot&&saveImport.issues.length>0&&<BuildingGeometryDiagnostic snapshot={saveSnapshot} issues={saveImport.issues} plan={saveImport.plan}/>}{saveImport.issues.length>0&&<details><summary>Review unmapped records</summary><div className="save-issues">{saveImport.issues.slice(0,50).map(i=><div key={i.index}>{i.kind} · {i.x??'?'},{i.y??'?'} · {i.reason}</div>)}</div>{saveImport.issues.length>50&&<p>Showing first 50; export full report.</p>}<button onClick={()=>download('save-import-issues.json',JSON.stringify(saveImport.issues))}>Export issue report</button></details>}<button className="primary" disabled={!saveImport.imported} onClick={applySave}>Apply partial save layout</button><button onClick={()=>setSaveImport(null)}>Cancel import</button></div>}{saveImportError&&<p className="error" role="alert">{saveImportError}</p>}</div>}
 {workspace&&saveSnapshot&&((saveSnapshot.indoorMachines?.length??0)>0||saveSnapshot.records.some(r=>r.machine))&&<div className="map-section"><h3>Saved machine status</h3><p className="map-note">Observed at the time of the save. Outdoor main Farm and directly linked instanced interiors only; unlinked and other locations are not scanned. Not live capacity. No product contents or timers are retained in layouts or shares.</p>{([{label:'Outdoor main Farm',rows:saveSnapshot.records.filter(r=>r.machine).map(r=>({itemId:r.itemId,x:r.x,y:r.y,machine:r.machine!,room:''}))},{label:'Linked building interiors',rows:(saveSnapshot.indoorMachines??[]).map(r=>({itemId:r.itemId,x:r.x,y:r.y,machine:r.machine,room:' · building '+r.buildingIndex+' ('+(itemById.get(r.buildingItemId)?.name??r.buildingItemId)+') at '+(r.buildingX??'?')+','+(r.buildingY??'?')}))}]).map(group=><div key={group.label}><h4>{group.label} · {group.rows.length} observed</h4><div className="formgrid two">{(['empty','processing','ready','unknown'] as const).map(state=><p key={state}><strong>{group.rows.filter(r=>r.machine.state===state).length}</strong> {state}</p>)}</div><details><summary>{group.label} positions and saved timers</summary>{group.rows.slice(0,100).map((r,i)=><p key={i}>{itemById.get(r.itemId??'')?.name??'Machine'} · {r.x??'?'},{r.y??'?'}{r.room} · {r.machine.state}{r.machine.minutes!==null?' · saved timer '+r.machine.minutes+' game minutes':''}</p>)}{group.rows.length>100&&<p>First 100 machine records shown.</p>}</details></div>)}</div>}
 <div className="map-section"><h3>Project</h3><button onClick={()=>setClearPending(true)}>Clear objects</button>{clearPending&&<div className="map-confirm"><p>Remove all objects?</p><button onClick={()=>{commit({...plan,objects:[]});setClearPending(false);setSelection(new Set())}}>Confirm clear</button><button onClick={()=>setClearPending(false)}>Cancel</button></div>}{workspace&&<><button disabled={!ready||saving||!book} onClick={()=>void save()}>Save scene locally</button><button disabled={!ready||saving||!book} onClick={()=>void save(true)}>Save &amp; open crop planner</button><label><input type="checkbox" checked={autoSave} disabled={!book} onChange={e=>setAutoSave(e.target.checked)}/> Auto-save local scene</label><p className="map-note">Opt-in for this session; wait for the saved status before closing. No cloud sync.</p>{book&&<div className="scene-library"><h4>Farm projects <small>{book.projects.length}/{MAX_PROJECTS}</small></h4><label>Active project name<input aria-label="Active project name" maxLength={80} value={rename} onChange={e=>setRename(e.target.value)}/></label><button disabled={saving||!rename.trim()} onClick={()=>void projectAction('rename')}>Rename active</button><label>New project name<input aria-label="New scene project name" maxLength={80} value={projectName} onChange={e=>setProjectName(e.target.value)}/></label><div className="scene-library-actions"><button disabled={saving||!projectName.trim()||book.projects.length>=MAX_PROJECTS} onClick={()=>void projectAction('copy')}>Save scene copy</button><button disabled={saving||!projectName.trim()||book.projects.length>=MAX_PROJECTS} onClick={()=>void projectAction('new')}>New blank scene</button></div>{book.projects.map(p=><div className="scene-project-row" key={p.id}><strong>{p.name}</strong><small>{p.versions[0].plan.map.name} · {p.versions[0].plan.objects.length} objects</small>{p.id===book.active?<small>Active project</small>:<div><button disabled={saving} onClick={()=>void projectAction('open',p.id)}>Open project</button><button disabled={saving} onClick={()=>void projectAction('delete',p.id)}>Delete project</button></div>}</div>)}<details className="scene-history"><summary>Saved versions ({activeProject(book).versions.length}/5)</summary>{activeProject(book).versions.map((v,i)=><div key={i}><small>{v.at.replace('T',' ').slice(0,19)} UTC · {v.plan.objects.length} objects · {v.referencePack??'Legacy unbound'}</small><button disabled={saving} onClick={()=>restoreVersion(i)}>Restore version {i+1}</button></div>)}</details><p className="map-note">Switching projects saves the current layout. Restoring a version changes the editable layout, not the stored version until saved. Screenshot references are not saved.</p></div>}<label>Import scene JSON<input type="file" accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)void load(f,false)}}/></label><label>Import local terrain JSON<input type="file" accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)void load(f,true)}}/></label></>}</div><div className="map-section scene-share"><h3>Share layout</h3><p className="map-note">Built-in practice and terrain reference maps only. Codes contain map version, item types and coordinates, not names, save files or screenshots. Custom terrain requires local JSON export. Anyone with the code can read the included layout. By default only outdoor objects are shared. Opt in to include linked room layouts; raw saves, screenshots, project names and inventory are never encoded. Use JSON if the code exceeds 8,000 characters.</p><label><input type="checkbox" checked={shareRooms} onChange={e=>{setShareRooms(e.target.checked);setShareText('');setShareLink('');setSharePreview(null);setShareError('')}}/> Include linked room layouts</label>{plan.objects.some(o=>o.interior!==undefined)&&!shareRooms&&<p className="map-note">Linked rooms will be excluded from this code. Enable the option or export JSON to preserve them.</p>}{!workspace&&<button onClick={copyCurrentShare}>Copy share link</button>}<button onClick={generateShare}>Generate layout code</button><label>Layout code<textarea aria-label="Layout share code" maxLength={8000} rows={4} value={shareText} onChange={e=>{setShareText(e.target.value);setSharePreview(null);setShareLink('')}}/></label><div className="scene-library-actions"><button disabled={!shareText} onClick={()=>void copyShare(shareText)}>Copy code</button><button disabled={!shareText} onClick={previewShare}>Preview shared layout</button></div>{shareLink&&<><label>Public share link<input aria-label="Public share link" readOnly value={shareLink}/></label></>}{!incomingShare&&shareConfirmation}{!incomingShare&&shareError&&<p role="alert" className="error">{shareError}</p>}</div></aside>
 </div><div className="map-footer"><details className="quick-help"><summary>Controls</summary><div><strong>Plan faster</strong><p>Choose an object, then click or drag on the map. Right-click or press / with the map focused to find objects.</p><p>R rotate · E erase · S select · Ctrl/⌘ Z undo · Ctrl/⌘ Shift Z redo · arrows pan · +/− zoom.</p><p>Shift + arrow keys moves the tile cursor. Press Enter to place, select or erase on that tile.</p><p>Touch: tap to place, drag to pan, pinch to zoom. Export JSON for editing later; PNG is a picture.</p><small>Terrain reference previews and original practice landscapes, not official game artwork.</small></div></details><span>Original pixel-style graphics · {ITEMS.length} objects · Six documented sprinkler patterns and twenty fixed game building footprints; 19 named crop markers; other dimensions and terrain are illustrative. Keyboard: R rotate · E erase · S select · arrows pan · Ctrl/⌘ Z undo.</span></div></section>{linkedBuilding&&linkedLayout&&<Suspense fallback={<p role="status">Loading linked interior…</p>}><IndoorStudio key={linkedBuilding.id} workspace={workspace} linked={{layout:linkedLayout,label:(itemById.get(linkedBuilding.itemId)?.name??'Building')+' · '+(linkedBuilding.x+1)+','+(linkedBuilding.y+1),onChange:next=>commit(attachInterior(plan,linkedBuilding.id,next)),onBack:()=>setInside(null),onSave:workspace?()=>void save():undefined,saving,message:error||message}}/></Suspense>}</>
}
