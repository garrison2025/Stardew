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
 const changed=Object.keys(source).filter(k=>Object.hasOwn(current,k)&&!sameRecord(k,source[k],current[k])).sort();
 return {matches:missing.length+extra.length+changed.length===0,missing,extra,changed};
}

 // Restore deliberately advances this internal concurrency token to invalidate
 // stale editors. A rollback or other field change is never treated as equality.
 function sameRecord(key:string,source:unknown,current:unknown){
  if(key==='scene-book-v1'&&source&&current&&typeof source==='object'&&typeof current==='object'&&!Array.isArray(source)&&!Array.isArray(current)){
   const a=source as Record<string,unknown>,b=current as Record<string,unknown>;
   if(typeof a.revision==='number'&&Number.isSafeInteger(a.revision)&&a.revision>=0&&typeof b.revision==='number'&&Number.isSafeInteger(b.revision)&&b.revision>=a.revision){
    return canonical(a)===canonical({...b,revision:a.revision});
   }
  }
  return canonical(source)===canonical(current);
 }
