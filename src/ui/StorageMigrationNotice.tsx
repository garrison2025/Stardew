import {useState} from 'react';
import identity from '../config/site-identity.json';
import {inspectLegacyStorage,type StorageReview} from '../lib/legacy-storage-review';
export default function StorageMigrationNotice(){
 const [result,setResult]=useState<StorageReview|null>(null),[busy,setBusy]=useState(false);
 async function check(){setBusy(true);try{setResult(await inspectLegacyStorage())}finally{setBusy(false)}}
 return <details><summary>Check this browser before moving to the separate workspace</summary><p>Check whether this address has browser storage, without reading its contents. Export all farm profiles first, restore them in the separate workspace, then load the original archive again and compare each source profile with its destination. Verify unsaved edits separately. Original records are never removed automatically.</p><button disabled={busy} type="button" onClick={()=>void check()}>Check local storage</button>{result&&<p role="status">{result.status==='records-present'?'Existing browser storage detected. Keep this address ad-free; export and verify backups.':result.status==='unknown'?'Storage could not be verified. Keep this address ad-free.':'No currently visible database or Web Storage entries. This is not advertising clearance; older tabs may still hold data.'}</p>}<p><a href={identity.isolatedWorkspaceOrigin+'/workspace/tracker/'} target="_blank" rel="noopener noreferrer">Open separate private workspace</a></p><small>No data is transferred, no ads are enabled, and other tabs are not inspected by this check.</small></details>
}
