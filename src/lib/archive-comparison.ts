import {compareBackupRecords} from './backup-comparison.ts';
import {farmDatabaseName,type FarmProfile} from './farm-profiles.ts';
import type {FarmArchiveEntry} from './workspace-archive.ts';
export type ArchiveComparison={matches:boolean;missing:string[];extra:string[];different:string[];unregisteredDatabases:number};
export async function compareAllProfiles(source:FarmArchiveEntry[],destination:FarmProfile[],databaseNames:string[],read:(id:string)=>Promise<Record<string,unknown>>):Promise<ArchiveComparison>{
 const known=new Set(destination.map(p=>farmDatabaseName(p.id)));
 // Count all unrecognized databases rather than reading their contents.
 const unregisteredDatabases=databaseNames.filter(n=>!known.has(n)).length;
 const present=new Set(databaseNames);
 const target=new Map(destination.map(p=>[p.name,p]));
 const original=new Set(source.map(p=>p.name));
 const missing:string[]=[],different:string[]=[];
 for(const entry of source){
  const p=target.get(entry.name);
  if(!p){missing.push(entry.name);continue;}
  // A missing database is an empty profile; never create a database merely to compare.
  const current=present.has(farmDatabaseName(p.id))?await read(p.id):{};
  if(!compareBackupRecords(entry.backup.records,current).matches)different.push(entry.name);
 }
 const extra=destination.filter(p=>!original.has(p.name)).map(p=>p.name);
 return {matches:missing.length===0&&extra.length===0&&different.length===0&&unregisteredDatabases===0,missing,extra,different,unregisteredDatabases};
}
export async function enumerateLocalDatabaseNames():Promise<string[]>{
 if(typeof indexedDB.databases!=='function')throw Error('This browser cannot enumerate local databases; completeness is unknown.');
 const databases=await indexedDB.databases();
 if(databases.some(d=>typeof d.name!=='string'||!d.name))throw Error('A local database could not be identified.');
 return databases.map(d=>d.name!);
}
