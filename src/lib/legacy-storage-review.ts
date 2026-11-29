// Local diagnostic only. Never reads record contents, opens databases, deletes data,
// sets ad eligibility cookies or loads advertising. Unknown browsers fail closed.
export type StorageReview={status:'records-present'|'no-visible-records'|'unknown';databaseCount:number;profileKeys:boolean};
export async function inspectLegacyStorage():Promise<StorageReview>{
 try{
  if(typeof indexedDB.databases!=='function')return {status:'unknown',databaseCount:0,profileKeys:false};
  const dbs=await indexedDB.databases();
  const databaseCount=dbs.length;
  // Treat every existing database and Web Storage key conservatively, including future formats.
  const profileKeys=localStorage.length>0||sessionStorage.length>0;
  return {status:databaseCount||profileKeys?'records-present':'no-visible-records',databaseCount,profileKeys};
 }catch{return {status:'unknown',databaseCount:0,profileKeys:false}}
}
