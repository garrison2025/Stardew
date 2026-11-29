// Compare validated JSON values independent of object key order; array order remains significant.
function canonical(value:unknown):string{
 if(value===null||typeof value!=='object')return JSON.stringify(value)??'undefined';
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 const row=value as Record<string,unknown>;
 return '{'+Object.keys(row).sort().map(k=>JSON.stringify(k)+':'+canonical(row[k])).join(',')+'}';
}
export function compareBackupRecords(source:Record<string,unknown>,current:Record<string,unknown>){
 const missing=Object.keys(source).filter(k=>!Object.hasOwn(current,k)).sort();
 const extra=Object.keys(current).filter(k=>!Object.hasOwn(source,k)).sort();
 const changed=Object.keys(source).filter(k=>Object.hasOwn(current,k)&&canonical(source[k])!==canonical(current[k])).sort();
 return {matches:missing.length+extra.length+changed.length===0,missing,extra,changed};
}
