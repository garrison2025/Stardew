import {backpackName,readBackpack,readSavedObjectStack,type BackpackStack} from './backpack-observations.ts';
import type {SaveElement} from './save-xml.ts';
import {observedObjectItem} from './save-model.ts';
export type StorageObservation={scope:'recognized-location-storage';containers:number;skippedContainers:number;unmapped:number;stacks:BackpackStack[];sharedInventories?:number;readyMachineOutputs?:number};
const int=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const child=(e:SaveElement|undefined,n:string)=>e?.children.find(c=>c.localName===n);
const text=(e:SaveElement|undefined,n:string)=>child(e,n)?.textContent.trim()??'';
const xsi=(e:SaveElement,k:string)=>e.getAttributeNS('http://www.w3.org/2001/XMLSchema-instance',k)??e.getAttribute('xsi:'+k);
export function decodeStorage(raw:unknown):StorageObservation{
 const v=raw as StorageObservation;
 if(!v||v.scope!=='recognized-location-storage'||!int(v.containers,0,10000)||!int(v.skippedContainers,0,10000)||!int(v.unmapped,0,1000000)||!Array.isArray(v.stacks)||v.stacks.length>4096)throw Error('Invalid storage observation');
 const seen=new Set<string>();const stacks=v.stacks.map(s=>{if(!s||typeof s.id!=='string'||!backpackName(s.id)||![0,1,2,4].includes(s.quality)||!int(s.quantity,1,1000000))throw Error('Invalid storage stack');const key=s.id+':'+s.quality;if(seen.has(key))throw Error('Duplicate storage stack');seen.add(key);return {id:s.id,quality:s.quality,quantity:s.quantity}});
 for(const count of [v.sharedInventories,v.readyMachineOutputs]){
  if(count!==undefined&&!int(count,0,10000))throw Error('Invalid storage source count');
 }
 return {scope:'recognized-location-storage',containers:v.containers,skippedContainers:v.skippedContainers,unmapped:v.unmapped,stacks,
  ...(v.sharedInventories===undefined?{}:{sharedInventories:v.sharedInventories}),
  ...(v.readyMachineOutputs===undefined?{}:{readyMachineOutputs:v.readyMachineOutputs})};
}
export function readStorage(root:SaveElement):StorageObservation|undefined{
 const locations=child(root,'locations');if(!locations||xsi(locations,'nil')==='true')return undefined;
 const records=new Map<string,BackpackStack>();let containers=0,skippedContainers=0,unmapped=0,sharedInventories=0,readyMachineOutputs=0;
 const supportedExtraSources=text(root,'gameVersion')==='1.6.15';
 let hasJunimoChest=false;
 const seen=new Set<SaveElement>(),seenLocations=new Set<SaveElement>();
 const nil=(e:SaveElement)=>['true','1'].includes(xsi(e,'nil')??'');
 function addStack(s:BackpackStack){
  const k=s.id+':'+s.quality,n=(records.get(k)?.quantity??0)+s.quantity;
  if(n>1000000||(!records.has(k)&&records.size>=4096)){unmapped++;return}
  records.set(k,{...s,quantity:n});
 }
 function takeJunimoInventory(){
  const rows=child(root,'globalInventories')?.children.filter(e=>e.localName==='item'&&text(child(e,'key'),'string')==='JunimoChests')??[];
  if(rows.length!==1)return;
  const list=child(child(rows[0],'value'),'ArrayOfItem');
  if(!list||nil(list)||list.children.length>96||list.children.some(e=>e.localName!=='Item'))return;
  sharedInventories++;
  for(const item of list.children){
   if(nil(item))continue;
   const stack=readSavedObjectStack(item);
   if(stack)addStack(stack);else unmapped++;
  }
 }
 type ContainerKind='placed'|'fridge'|'auto-grabber'|'building';
 function take(e:SaveElement,kind:ContainerKind){
  if(seen.has(e))return;seen.add(e);if(seen.size>10000)throw Error('Storage observation limit');
  if(nil(e))return;
  const special=text(e,'specialChestType')||text(e,'SpecialChestType');
  const globalId=text(e,'GlobalInventoryId')||text(e,'globalInventoryId');
  if(kind==='placed'&&(globalId==='JunimoChests'||(!globalId&&special==='JunimoChest')))hasJunimoChest=true;
  // Read a shared inventory only from its single canonical list.
  const localKind=!special||['None','0','BigChest'].includes(special);
  const typed=xsi(e,'type');
  const localOwner=kind==='placed'||kind==='fridge'?text(e,'playerChest')==='true':true;
  if((typed&&typed!=='Chest')||!localKind||!localOwner||text(e,'isGlobalInventory')==='true'||globalId||text(e,'giftbox')==='true'||text(e,'giftboxIsStarterGift')==='true'){skippedContainers++;return}
  const b=readBackpack(e);if(!b){skippedContainers++;return}
  containers++;unmapped+=b.unmapped;
  for(const stack of b.stacks)addStack(stack);
 }
 function scan(loc:SaveElement,depth=0){
  if(seenLocations.has(loc)||nil(loc))return;
  if(depth>16||seenLocations.size>=10000)throw Error('Location observation limit');
  seenLocations.add(loc);
  for(const e of child(loc,'objects')?.children??[]){
   if(e.localName!=='item')continue;const obj=child(child(e,'value'),'Object');if(!obj||nil(obj))continue;
   if(xsi(obj,'type')==='Chest'){take(obj,'placed');continue}
   const held=child(obj,'heldObject');
   if(held&&!nil(held)&&xsi(held,'type')==='Chest'){
    const id=text(obj,'itemId')||text(obj,'parentSheetIndex');
    if((!xsi(obj,'type')||xsi(obj,'type')==='Object')&&(id==='(BC)165'||(id==='165'&&text(obj,'bigCraftable')==='true')))take(held,'auto-grabber');
    else skippedContainers++;
   }else if(supportedExtraSources&&held&&!nil(held)&&text(obj,'readyForHarvest')==='true'&&text(obj,'minutesUntilReady')==='0'){
    const id=observedObjectItem(text(obj,'itemId')||text(obj,'parentSheetIndex'),text(obj,'bigCraftable'),xsi(obj,'type')??'');
    if(id?.startsWith('machine-')||id==='bee-house'){
     const stack=readSavedObjectStack(held,true);
     if(stack){if(readyMachineOutputs>=10000)throw Error('Machine storage observation limit');readyMachineOutputs++;addStack(stack)}
     else unmapped++;
    }
   }
  }
  const f=child(loc,'fridge');
  if(f&&!nil(f)){
   if(['FarmHouse','Cabin','IslandFarmHouse'].includes(xsi(loc,'type')??'')||['FarmHouse','Cabin','IslandFarmHouse'].includes(text(loc,'name')))take(f,'fridge');
   else skippedContainers++;
  }
  for(const b of child(loc,'buildings')?.children??[]){
   if(b.localName!=='Building'||nil(b))continue;
   for(const c of child(b,'buildingChests')?.children??[]){
    if(c.localName==='Chest'||xsi(c,'type')==='Chest')take(c,'building');
    else if(!nil(c))skippedContainers++;
   }
   const indoors=child(b,'indoors');if(indoors&&!nil(indoors)){const nested=child(indoors,'GameLocation');scan(nested??indoors,depth+1)}
  }
 }
 try{for(const loc of locations.children)if(loc.localName==='GameLocation')scan(loc);if(supportedExtraSources&&hasJunimoChest)takeJunimoInventory();return containers||skippedContainers||readyMachineOutputs||sharedInventories?decodeStorage({scope:'recognized-location-storage',containers,skippedContainers,unmapped,stacks:[...records.values()],...(supportedExtraSources?{sharedInventories,readyMachineOutputs}:{})}):undefined}catch{return undefined}
}
export function storageMaterials(storage:StorageObservation,names:readonly string[]){const wanted=new Set(names),out:Record<string,number>=Object.create(null);for(const s of decodeStorage(storage).stacks){const name=backpackName(s.id)!;if(wanted.has(name))out[name]=(out[name]??0)+s.quantity}return out}
