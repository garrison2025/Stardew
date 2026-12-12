import ExtraPredictions from './ExtraPredictions';
import ForgeAndRewards from './ForgeAndRewards';
import GeodeTargetPlanner from './GeodeTargetPlanner';
import {useEffect,useState,useRef} from 'react';
import {MUSEUM_ITEMS} from '../lib/museum-data';
import {decodeMuseum} from '../lib/museum-progress';
import {readLocal} from '../lib/local';
import CartForecast from './CartForecast';
import type {CartStart} from '../lib/cart-forecast';
import EventCalendar from './EventCalendar';
import {GEODE_TYPES,predictGeodes,type GeodeInput,type GeodeType} from '../lib/geode-prediction';
const demo:GeodeInput={gameId:'123456789',playerId:'987654321',opened:0,mineLevel:120,legacy:false,qiBeans:false};
const empty:GeodeInput={gameId:'',playerId:'',opened:NaN,mineLevel:NaN,legacy:false,qiBeans:false};
export default function PredictorTool({workspace}:{workspace:boolean}){
 const [route,setRoute]=useState<GeodeType>('Geode'),[input,setInput]=useState(workspace?empty:demo),[result,setResult]=useState<ReturnType<typeof predictGeodes>>([]),[error,setError]=useState('');
 const [savedStart,setSavedStart]=useState<CartStart>();
 const [importEpoch,setImportEpoch]=useState(0),[reviewRequired,setReviewRequired]=useState(false);
 const session=useRef(0),museumRequest=useRef(0);
 const [ready,setReady]=useState(false), [importing,setImporting]=useState(false), [importStatus,setImportStatus]=useState('');
 async function prefill(file: File) {
  const generation=++session.current;++museumRequest.current;setReviewRequired(false);setImporting(true);setImportEpoch(n=>n+1);setInput(empty);setSavedStart(undefined);setDonated([]);setStatus('');
  setImportStatus('');
  setResult([]);
  setError('');
  try {
   const parser=await import('../lib/save-parser');
   const geodes=await parser.readGeodeSave(file).then(value=>({status:'fulfilled' as const,value}),reason=>({status:'rejected' as const,reason}));
   const dates=await parser.readCartSave(file).then(value=>({status:'fulfilled' as const,value}),reason=>({status:'rejected' as const,reason}));
   if(generation!==session.current)return;
   if(geodes.status==='fulfilled')setInput(geodes.value);
   else {setInput(empty);setError(String(geodes.reason))}
   setSavedStart(dates.status==='fulfilled'?dates.value:undefined);
   const loaded=[geodes.status==='fulfilled'?'geode fields':'',dates.status==='fulfilled'?'cart and event dates':''].filter(Boolean);
   if(loaded.length)setImportStatus('Loaded '+loaded.join(' and ')+' for this session. Confirm an unmodded PC 1.6.15 save and review the switches.');
   if(dates.status==='rejected'&&geodes.status==='fulfilled')setError('Cart and event dates could not be read: '+String(dates.reason));
  } catch (e) {
   if(generation===session.current)setError((e as Error).message);
  } finally {
   if(generation===session.current)setImporting(false);
  }
 }
 useEffect(()=>setReady(true),[]);
 const [donated,setDonated]=useState<string[]>([]),[status,setStatus]=useState('');
 const items=MUSEUM_ITEMS.filter(i=>i.sources.includes(route)&&!donated.includes(i.id));
 function change<K extends keyof GeodeInput>(key:K,value:GeodeInput[K]){
  const changedId=(key==='gameId'||key==='playerId')&&input[key]!==value;
  if(changedId){++session.current;++museumRequest.current;setSavedStart(undefined);setDonated([]);setStatus('');setImportStatus('');setImportEpoch(n=>n+1);setReviewRequired(true);}
  setInput(current=>changedId?{...empty,gameId:current.gameId,[key]:value}:{...current,[key]:value});setResult([]);setError('');
 }
 function calculate(){
  try{if(reviewRequired)throw Error('Confirm the new prediction context first.');setResult(predictGeodes(input,route));setError('')}
  catch(e){setResult([]);setError((e as Error).message)}
 }
 async function load(){
  const generation=session.current,request=++museumRequest.current;setDonated([]);setStatus('');
  try{const v=await readLocal<unknown>('museum-progress-v1');if(generation!==session.current||request!==museumRequest.current)return;if(v===undefined)throw Error('Save museum progress first');setDonated(decodeMuseum(v).donated);setStatus('Saved museum donations loaded')}
  catch(e){if(generation===session.current&&request===museumRequest.current)setStatus(String(e))}
 }
 return <><section className="panel rule-tool">
 <h2>Geode opener · PC 1.6.15 reference</h2>
 <p className="muted">Experimental results for unmodded Clint openings. Compared against the upstream reference algorithm. Independent in-game fixtures are pending. Geode Crushers and other containers are outside this model. <a href="/licenses/mouseypounds.txt">Reference attribution and license</a></p>
 <p>{workspace?'Keep IDs local. In the main save, use uniqueIDForThisGame and the selected farmer’s UniqueMultiplayerID. Enter that farmer’s geodesCracked total and deepest Mines floor.':'This preview uses example IDs. Use the separate private workspace for your own save identifiers.'}</p>
 {workspace&&<label>Prefill from main save (local)<input type="file" disabled={!ready||importing} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void prefill(file)}}/></label>}
 {importStatus&&<p role="status">{importStatus}</p>}
 <fieldset className="formgrid" disabled={importing} aria-label="Geode inputs">
 {workspace&&<><label>Game ID<input inputMode="numeric" maxLength={21} autoComplete="off" value={input.gameId} onChange={e=>change('gameId',e.target.value)}/></label>
 <label>Farmer multiplayer ID<input inputMode="numeric" maxLength={21} autoComplete="off" value={input.playerId} onChange={e=>change('playerId',e.target.value)}/></label></>}
 <label>Geodes previously opened<input type="number" min={0} max={1000000} value={Number.isFinite(input.opened)?input.opened:''} placeholder="Unknown" onChange={e=>change('opened',e.target.valueAsNumber)}/></label>
 <label>Deepest Mines floor<input type="number" min={0} max={120} value={Number.isFinite(input.mineLevel)?input.mineLevel:''} placeholder="Unknown" onChange={e=>change('mineLevel',e.target.valueAsNumber)}/></label>
 <label>Container type<select aria-label="Geode container type" value={route} onChange={e=>{setRoute(e.target.value as GeodeType);setResult([]);setError('')}}>{GEODE_TYPES.map(x=><option key={x}>{x}</option>)}</select></label>
 </fieldset>
 <div className="crop-checks"><label><input type="checkbox" checked={input.legacy} disabled={importing} onChange={e=>change('legacy',e.target.checked)}/> Legacy randomization enabled</label><label><input type="checkbox" checked={input.qiBeans} disabled={importing} onChange={e=>change('qiBeans',e.target.checked)}/> Qi’s Crop quest active</label></div>
 {reviewRequired&&<div className="rule-card" role="status"><p>Game or farmer ID changed. Previous counters, mine depth, RNG mode, quest flags, donations and other prediction scenarios were cleared. A new game also requires its own farmer ID. Enter the new context and confirm the switches, even if both are off.</p><button type="button" disabled={importing||!input.gameId.trim()||!input.playerId.trim()} onClick={()=>setReviewRequired(false)}>Confirm new prediction context</button></div>}
 <button className="primary" disabled={!ready||importing||reviewRequired} onClick={calculate}>{ready?'Calculate next 20 openings':'Loading calculator…'}</button>
 {error&&<p role="alert" className="error">{error}</p>}
 {result.length>0&&<div className="tablewrap" tabIndex={0} role="region" aria-label="Container opening outcomes scrollable table"><table><caption>Alternate outcomes for opening the selected container at each index</caption><thead><tr><th>Opening</th><th>Item</th><th>Quantity</th></tr></thead><tbody>{result.map(r=><tr key={r.opening}><td>{r.opening}</td><td>{r.name}</td><td>{r.quantity}</td></tr>)}</tbody></table></div>}
 <details className="rule-card"><summary>Does luck affect geode contents?</summary><p>Daily luck and temporary luck bonuses do not change the contents of ordinary, Frozen, Magma or Omni Geodes. Luck can influence how often geodes are found; finding and opening are different mechanics. This is why the opening model has no luck slider.</p><p>Read the reference rules for <a href="https://stardewvalleywiki.com/Geode">geodes</a> and <a href="https://stardewvalleywiki.com/Luck">luck</a>. This does not establish the correctness of every predicted opening.</p></details>
 <h3>Geode collection planning</h3><p>Find which undonated museum entries have a recorded source in a selected geode or trove. These are possible sources, not probabilities, opening order or guaranteed outcomes.</p>{workspace&&<button disabled={importing||reviewRequired} onClick={()=>void load()}>Load saved museum donations</button>}<p role="status">{status}</p><div className="metrics"><div className="metric"><small>Undonated matching entries</small><b>{items.length}</b></div></div><div className="rules-grid">{items.map(i=><article className="rule-card" key={i.id}><strong>{i.name}</strong><small>{i.hint}</small></article>)}</div><a href="../museum/">Open museum collection tracker</a></section><fieldset disabled={importing||reviewRequired} className="prediction-scenarios" aria-label="Shared farmer prediction models"><GeodeTargetPlanner key={JSON.stringify([input,donated,importEpoch])} input={input} donated={donated}/><ExtraPredictions key={JSON.stringify([input,savedStart,importEpoch])} input={input} workspace={workspace} savedStart={savedStart}/><ForgeAndRewards key={JSON.stringify([input.gameId,input.playerId,input.legacy,input.timesEnchanted,input.ticketPrizesClaimed,savedStart,importEpoch])} input={input} workspace={workspace} savedStart={savedStart}/></fieldset><fieldset disabled={importing} className="prediction-scenarios" aria-label="Independent game date scenarios"><CartForecast key={'cart:'+importEpoch} workspace={workspace} savedStart={savedStart}/><EventCalendar key={'calendar:'+importEpoch} workspace={workspace} savedStart={savedStart}/></fieldset></>}
