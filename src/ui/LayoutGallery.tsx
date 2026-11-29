import {useEffect,useMemo,useRef,useState} from 'react';
import {BUILTIN_FARMS} from '../lib/builtin-farm-preview';
import {LAYOUT_PRESETS,REFERENCE_LAYOUT_PRESETS,layoutReferenceSummary,loadLayoutExample,type AnyPresetId} from '../lib/layout-presets';
import type {Season} from '../lib/map-model';
import LayoutExamplePreview,{LayoutThumbnail} from './LayoutExamplePreview';

const examples=[
 ...REFERENCE_LAYOUT_PRESETS.map(e=>({...e,mapId:BUILTIN_FARMS[e.farm].id,group:BUILTIN_FARMS[e.farm].name})),
 ...LAYOUT_PRESETS.map(e=>({...e,mapId:e.landscape,group:'Practice map',stage:'Practice'})),
];

function LayoutCard({entry,season,selected,onPreview}:{entry:typeof examples[number];season:Season;selected:boolean;onPreview:()=>void}){
 const ref=useRef<HTMLButtonElement>(null);
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  const card=ref.current;
  if(!card)return;
  const observer=new IntersectionObserver(([hit])=>{
   if(hit.isIntersecting){setVisible(true);observer.disconnect();}
  });
  observer.observe(card);
  return()=>observer.disconnect();
 },[]);
 const details=useMemo(()=>{
  if(!visible)return;
  try{
   const plan=loadLayoutExample(entry.id,season);
   const coverage=layoutReferenceSummary(plan);
   const cost=layoutReferenceSummary({...plan,objects:plan.objects.filter(o=>!o.id.startsWith('starter-'))});
   return {plan,coverage,cost};
  }catch{return null;}
 },[visible,entry.id,season]);
 return <button className="layout-card" type="button" ref={ref} aria-pressed={selected} onClick={onPreview}>
  <span className="layout-card-picture">{details&&<LayoutThumbnail plan={details.plan}/>}</span>
  <strong>{entry.name}</strong>
  <span>{entry.group} · {entry.stage}</span>
  {details&&<span>{details.coverage.watered}/{details.coverage.crops} watered · {details.cost.gold.toLocaleString()}g priced buildings</span>}
  {details===null&&<span>Preview unavailable</span>}
 </button>;
}

export default function LayoutGallery({mapId,season,apply}:{mapId:string;season:Season;apply:(id:AnyPresetId)=>void}){
 const matching=examples.filter(e=>e.mapId===mapId);
 const [onlyCurrent,setOnlyCurrent]=useState(matching.length>0);
 const [selected,setSelected]=useState<AnyPresetId|null>(null);
 const preview=useRef<HTMLElement>(null);
 const candidates=onlyCurrent?matching:examples;
 const entry=candidates.find(item=>item.id===selected);
 function openPreview(id:AnyPresetId){
  setSelected(id);
  requestAnimationFrame(()=>{
   preview.current?.focus({preventScroll:true});
   preview.current?.scrollIntoView({block:'nearest'});
  });
 }
 return <>
  {matching.length>0&&<div className="layout-gallery-filters" role="group" aria-label="Layout filters">
   <button aria-pressed={onlyCurrent} onClick={()=>setOnlyCurrent(true)}>Current farm ({matching.length})</button>
   <button aria-pressed={!onlyCurrent} onClick={()=>setOnlyCurrent(false)}>All layouts ({examples.length})</button>
  </div>}
  <div className="layout-gallery-grid">{candidates.map(item=><LayoutCard key={item.id} entry={item} season={season} selected={item.id===selected} onPreview={()=>openPreview(item.id)}/>)}</div>
  {entry&&<section className="layout-gallery-preview" ref={preview} tabIndex={-1} aria-label="Layout preview">
   <h3>{entry.name}</h3>
   <p>{entry.note}</p>
   <LayoutExamplePreview id={entry.id} season={season}/>
   <button className="primary" onClick={()=>apply(entry.id)}>Apply layout</button>
  </section>}
 </>;
}
