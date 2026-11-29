import {useEffect,useRef,useMemo} from 'react';
import {loadLayoutExample,layoutReferenceSummary,type AnyPresetId} from '../lib/layout-presets';
import {farmMachines} from '../lib/farm-economy';
import {TILE,drawTerrain,drawObjects} from '../lib/map-renderer';
import type {Plan,Season} from '../lib/map-model';
export default function LayoutExamplePreview({id,season}:{id:AnyPresetId;season:Season}){
 const example=useMemo(()=>{try{const plan=loadLayoutExample(id,season);const summary=layoutReferenceSummary(plan);const additions=layoutReferenceSummary({...plan,objects:plan.objects.filter(o=>!o.id.startsWith('starter-'))});return {plan,summary,additions,devices:farmMachines(plan)}}catch{return null}},[id,season]);
 if(!example)return <p role="status">This reference example could not be generated. Your current scene is unchanged.</p>;
 const {plan,summary,additions,devices}=example;const excluded=Object.values(devices.outdoorExcluded).reduce((a,b)=>a+b,0)+devices.blockedKegs+devices.blockedJars+devices.blockedDehydrators;
 return <div className="rule-card"><LayoutThumbnail plan={plan} label="Selected editable layout preview"/><p className="map-note">{plan.map.w} × {plan.map.h} tiles · {plan.objects.length} markers</p><p className="map-note">{summary.watered} / {summary.crops} watered crop markers · {summary.protected} / {summary.crops} protected</p><p className="map-note">Added priced buildings: {additions.priced} · {additions.gold.toLocaleString()}g · {additions.unpriced} unpriced. Starter markers excluded; equipment, seeds, upgrades and ownership are not priced.</p><p className="map-note">{Object.entries(additions.materials).map(([name,n])=>n+' '+name).join(' · ')||'No priced building materials'}</p><p className="map-note">Modeled available crop-processing devices: {devices.kegs} kegs · {devices.jars} jars · {devices.dehydrators} dehydrators · {excluded} excluded by access checks. Other device types are not used by the crop economy model.</p><a href={'./crop-calculator/?example='+encodeURIComponent(id)+'&season='+season}>Estimate crop and processing returns for this example</a></div>;
}

export function LayoutThumbnail({plan,label}:{plan:Plan;label?:string}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,c=canvas?.getContext('2d');
  if(!canvas||!c)return;
  const width=plan.map.w*TILE,height=plan.map.h*TILE;
  const scale=Math.min(320/width,224/height);
  canvas.width=Math.max(1,Math.floor(width*scale));
  canvas.height=Math.max(1,Math.floor(height*scale));
  c.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
  c.imageSmoothingEnabled=false;
  drawTerrain(c,plan.map,plan.season);
  drawObjects(c,plan,new Set(),false,false,null,true);
 },[plan]);
 return <canvas className="layout-thumbnail" ref={ref} role={label?'img':undefined} aria-label={label} aria-hidden={label?undefined:true}/>;
}
