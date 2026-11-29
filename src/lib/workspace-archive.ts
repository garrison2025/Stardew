import {DEFAULT_FARM,parseFarmProfiles} from './farm-profiles.ts';
import {validateBackupText} from './workspace-backup.ts';
export const MAX_ARCHIVE_BYTES=64*1024*1024;
export type FarmArchiveEntry={id:string;name:string;backup:ReturnType<typeof validateBackupText>};
export function decodeFarmArchive(text:string):FarmArchiveEntry[]{
 if(new TextEncoder().encode(text).byteLength>MAX_ARCHIVE_BYTES)throw Error('Farm archive exceeds 64 MiB; use individual backups');
 const v=JSON.parse(text);
 if(v?.format!=='field-farm-profile-archive'||v.schema!==1||!Array.isArray(v.profiles)||v.profiles.length<1||v.profiles.length>13)throw Error('Invalid farm archive');
 const first=v.profiles[0];
 if(first?.id!==DEFAULT_FARM.id||first?.name!==DEFAULT_FARM.name)throw Error('Missing default farm');
 const profiles=parseFarmProfiles(JSON.stringify(v.profiles.slice(1).map((p:{id:string;name:string})=>({id:p.id,name:p.name}))));
 return profiles.map((p,i)=>({...p,backup:validateBackupText(JSON.stringify(v.profiles[i].backup))}));
}
