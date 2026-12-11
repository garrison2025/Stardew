import {ChangeNotice} from './WorkspaceFrame';
import {lazy,Suspense,useState} from 'react';
import MapStudio from './MapStudio';
import ClientReady from './ClientReady';
const FarmProfileControls=lazy(()=>import('./FarmProfileControls'));
const WorkspaceControls=lazy(()=>import('./WorkspaceControls'));

const ClassicPlanner = lazy(() => import('./ClassicPlanner'));
const IndoorStudio = lazy(() => import('./IndoorStudio'));

export default function FarmPlannerPage({workspace}: {workspace: boolean}) {
 const [tab,setTab] = useState<'scene'|'classic'|'indoor'>('scene');
 const [indoorMounted,setIndoorMounted] = useState(false);
 const editorSwitch=<div className="planner-switch" role="group" aria-label="Farm editors">
   <button aria-pressed={tab==='scene'} onClick={()=>setTab('scene')}>Scene designer</button>
   <button aria-pressed={tab==='indoor'} onClick={()=>{setIndoorMounted(true);setTab('indoor')}}>Indoor designer</button>
   <button aria-pressed={tab==='classic'} onClick={()=>setTab('classic')}>Classic grid editor</button>
  </div>;
 return <>
  <div className={"studio-editor-bar "+(workspace?"workspace-commandbar":"")}><div className="workspace-editor-choice"><span className="workspace-command-label">EDITORS</span>{editorSwitch}</div>{workspace&&<ClientReady message="Loading farm profiles…"><Suspense fallback={<p role="status">Loading farm profiles…</p>}><FarmProfileControls/></Suspense></ClientReady>}<span className="studio-editor-note">{tab==="scene"?"Outdoor planning":tab==="indoor"?"Room planning":"Tile-by-tile planning"}</span></div>
  {tab==='classic' && <Suspense fallback={<p role="status">Loading editor…</p>}><ClassicPlanner workspace={workspace}/></Suspense>}
  <div hidden={tab!=='scene'}><MapStudio workspace={workspace} editorActive={tab==='scene'}/></div>
  {indoorMounted && <div hidden={tab!=='indoor'}><Suspense fallback={<p role="status">Loading editor…</p>}><IndoorStudio workspace={workspace}/></Suspense></div>}
  {workspace && <><ChangeNotice/><ClientReady message="Loading local backup controls…"><Suspense fallback={<p role="status">Loading local backup controls…</p>}><WorkspaceControls/></Suspense></ClientReady></>}
 </>;
}
