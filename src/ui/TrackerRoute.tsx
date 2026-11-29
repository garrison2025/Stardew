import {lazy,Suspense} from 'react';
import {ProgressDashboard} from './ProgressDashboard';
import {Checklist} from './Tool';
import WorkspaceFrame from './WorkspaceFrame';
import ClientReady from './ClientReady';
const SaveInspector=lazy(()=>import('./SaveInspector'));
const PlayerObservations=lazy(()=>import('./PlayerObservations'));
export default function TrackerRoute({workspace}:{workspace:boolean}){return <WorkspaceFrame workspace={workspace}><ProgressDashboard workspace={workspace}/>{workspace?<ClientReady message="Loading local save tools…"><Suspense fallback={<p role="status">Loading local save tools…</p>}><SaveInspector/><PlayerObservations/></Suspense></ClientReady>:<section className="panel"><h2>Save files stay private</h2><p>Open the local workspace to inspect files. This public tool does not accept game saves.</p></section>}<Checklist slug="tracker" workspace={workspace}/></WorkspaceFrame>}
