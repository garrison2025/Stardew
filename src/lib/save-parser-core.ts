import {readQuestObservations} from './save-quests.ts';
import {readProfessions} from './save-professions.ts';
import {readStorage} from './storage-observations.ts';
import {readWalnutObservation} from './walnut-observations.ts';
import {readBackpack} from './backpack-observations.ts';
import {readPlayerStat} from './save-stats.ts';
import {readMonsterCounts} from './monster-goals.ts';
import {readSaveMilestones} from './save-milestones.ts';
import {CART_SEASONS,type CartStart,type CartSeason} from './cart-forecast.ts';
import {saveFingerprint} from './save-binding.ts';
import {readBundleDefinition, type SaveBundle} from './save-bundles.ts';
import type {GeodeInput} from './geode-prediction.ts';
import {parseSaveXml, MAX_SAVE_BYTES, type SaveElement} from './save-xml.ts';
import {SEASONS,type Season} from './map-model.ts';
import {parseVanillaFarmType,buildingItem,observedObjectItem,observedBushItem,observedClumpItem,supportedVersion,type FarmRecord,type SaveSnapshot,type MachineObservation,type IndoorMachineObservation} from './save-model.ts';
import {normalizeSkillXp,normalizeCrafting,normalizeObjectCollection,safeCount,type SaveProgress,type NamedCount} from './save-progress.ts';
const child=(el:SaveElement|undefined|null,name:string)=>el?Array.from(el.children).find(c=>c.localName===name):undefined;
const text=(el:SaveElement|undefined|null,name:string)=>child(el,name)?.textContent?.trim()??'';
const num=(s:string):number|null=>/^-?\d+$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):null;
const xsi=(el:SaveElement|undefined|null,key:string)=>el?.getAttributeNS('http://www.w3.org/2001/XMLSchema-instance',key)??el?.getAttribute('xsi:'+key)??'';
// The three saved fields are independent observations. Do not infer missing flags or retain product data.
function observeMachine(o:SaveElement):MachineObservation{
 const single=(name:string)=>{const nodes=o.children.filter(c=>c.localName===name);return nodes.length===1?nodes[0]:undefined};
 const held=single('heldObject'),timer=single('minutesUntilReady'),flag=single('readyForHarvest');
 const minutes=timer&&!timer.children.length?num(timer.textContent.trim()):null;
 const validMinutes=minutes!==null&&minutes>=-1&&minutes<=10000000?minutes:null;
 const ready=flag&&!flag.children.length?flag.textContent.trim():'';
 const nil=held?xsi(held,'nil'):'';
 const empty=!!held&&['true','1'].includes(nil)&&!held.children.length&&!held.textContent.trim();
 const filled=!!held&&['','false','0'].includes(nil)&&held.children.length>0;
 let state:MachineObservation['state']='unknown';
 if(filled&&ready==='true'&&validMinutes===0)state='ready';
 else if(filled&&ready==='false'&&validMinutes!==null&&validMinutes>0)state='processing';
 else if(empty&&ready==='false'&&(validMinutes===-1||validMinutes===0))state='empty';
 return {state,minutes:validMinutes};
}
function point(el:SaveElement|undefined){return {x:num(text(el,'X')),y:num(text(el,'Y'))}}
function dictionary(el:SaveElement|undefined){return Array.from(el?.children??[]).filter(e=>e.localName==='item')}
function readBundles(root: SaveElement): SaveBundle[] | undefined {
 const locations = Array.from(child(root, 'locations')?.children ?? []);
 const centers = locations.filter(el => el.localName === 'GameLocation' && text(el, 'name') === 'CommunityCenter');
 const definitions = child(root, 'bundleData');
 if (!definitions || centers.length !== 1 || definitions.children.length > 100) return undefined;
 const records = new Map<number, boolean[] | null>();
 for (const entry of dictionary(child(centers[0], 'bundles'))) {
  const id = num(text(child(entry, 'key'), 'int'));
  const row = child(child(entry, 'value'), 'ArrayOfBoolean');
  if (id === null || !row || row.children.length > 48) continue;
  const values = Array.from(row.children).map(el => el.localName === 'boolean' ? el.textContent?.trim() : '');
  records.set(id, records.has(id) || !values.every(v => v === 'true' || v === 'false') ? null : values.map(v => v === 'true'));
 }
 const result = new Map<number, SaveBundle | null>();
 for (const entry of dictionary(definitions)) {
  const key = text(child(entry, 'key'), 'string'), value = text(child(entry, 'value'), 'string');
  const id = num(key.split('/')[1] ?? '');
  if (id === null || value.length > 6000) continue;
  result.set(id, result.has(id) ? null : readBundleDefinition(key, value, records.get(id) ?? undefined));
 }
 const recognized = [...result.values()].filter((bundle): bundle is SaveBundle => bundle !== null);
 return recognized.length ? recognized : undefined;
}
function readGeodeFields(root: SaveElement, player: SaveElement | undefined): GeodeInput | undefined {
 const gameId = text(root, 'uniqueIDForThisGame'), playerId = text(player, 'UniqueMultiplayerID');
 const legacy = text(root, 'useLegacyRandom');
 const openedRows = dictionary(child(child(player, 'stats'), 'Values')).filter(row => text(child(row, 'key'), 'string') === 'geodesCracked');
 const openedNode = child(openedRows[0], 'value');
 const opened = safeCount(num(text(openedNode, 'unsignedInt') || text(openedNode, 'int')), 1000000);
 const depth = safeCount(num(text(player, 'deepestMineLevel')));
 const orders = child(root, 'specialOrders');
 if (!/^\d{1,20}$/.test(gameId) || !/^-?\d{1,20}$/.test(playerId) || BigInt(gameId) >= 1n << 64n || BigInt(playerId) < -(1n << 63n) || BigInt(playerId) >= 1n << 64n || openedRows.length !== 1 || opened === null || depth === null || !['true', 'false'].includes(legacy) || !orders || xsi(orders, 'nil') === 'true') return undefined;
 const qiBeans = Array.from(orders.children).some(order => order.localName === 'SpecialOrder' && /\bDROP_QI_BEANS\b/.test(text(order, 'specialRule')));
 const timesEnchanted=safeCount(readPlayerStat(player,'timesEnchanted'),1000000);
 const ticketPrizesClaimed=safeCount(readPlayerStat(player,'ticketPrizesClaimed'),1000000);
 // Upstream pinned Predictor blob f84c2b30a32a04c3485ddabfba2be57cb0cde596 reads MysteryBoxesOpened per farmer.
 const mysteryBoxesOpened=safeCount(readPlayerStat(player,'MysteryBoxesOpened'),1000000);
 return {gameId, playerId, opened, mineLevel: Math.min(depth, 120), legacy: legacy === 'true', qiBeans,...(timesEnchanted!==null?{timesEnchanted}:{}),...(ticketPrizesClaimed!==null?{ticketPrizesClaimed}:{}),...(mysteryBoxesOpened!==null?{mysteryBoxesOpened}:{})};
}
function readProgress(root:SaveElement,player:SaveElement|undefined,shared=true):SaveProgress{
 const warnings:string[]=[];
 const read=(el:SaveElement|undefined,name:string,max=1000000000)=>safeCount(num(text(el,name)),max);
 const xpNode=child(player,'experiencePoints'),xp=xpNode?normalizeSkillXp(Array.from(xpNode.children).map(e=>e.localName==='int'?num(e.textContent?.trim()??''):null)):null;
 if(!xp)warnings.push('Skill XP absent or unsupported.');
 function rows(name:string):NamedCount[]|null{const el=child(player,name);if(!el||xsi(el,'nil')==='true')return null;const result:NamedCount[]=[];const seen=new Set<string>();if(el.children.length>2000)return null;for(const entry of Array.from(el.children)){if(entry.localName!=='item')return null;const k=text(child(entry,'key'),'string'),v=num(text(child(entry,'value'),'int'));if(!k||k.length>160||seen.has(k)||v===null||v<0)return null;seen.add(k);result.push({name:k,count:v})}return result}
 const crafts=rows('craftingRecipes'),cooking=rows('cookingRecipes');let crafting:SaveProgress['crafting']=null;
 if(crafts)try{crafting=normalizeCrafting(crafts)}catch{warnings.push('Crafting keys are ambiguous.')}
 if(!crafting)warnings.push('Crafting dictionary absent or unsupported.');
 const collections:NonNullable<SaveProgress['collections']>={};
 function objectRows(parent:SaveElement|undefined,name:string,array=false,museum=false):NamedCount[]|null{const el=child(parent,name);if(!el||xsi(el,'nil')==='true'||el.children.length>2000)return null;const result:NamedCount[]=[];for(const entry of Array.from(el.children)){if(entry.localName!=='item')return null;const key=child(entry,'key'),value=child(entry,'value'),k=museum?(text(value,'string')||text(value,'int')):(text(key,'string')||text(key,'int')),count=museum?1:array?num(text(child(value,'ArrayOfInt'),'int')):num(text(value,'int'));if(!k||k.length>160||count===null||count<0)return null;result.push({name:k,count})}return result}
 const observed=[['shipping',objectRows(player,'basicShipped')],['fishing',objectRows(player,'fishCaught',true)],['cooking',objectRows(player,'recipesCooked')]] as const;
 for(const [kind,rows] of observed){if(rows)collections[kind]=normalizeObjectCollection(kind,rows);else warnings.push(kind+' records absent or unsupported.')}
 if(shared){
 const museums=Array.from(child(root,'locations')?.children??[]).filter(e=>e.localName==='GameLocation'&&text(e,'name')==='ArchaeologyHouse');const donations=objectRows(museums.length===1?museums[0]:undefined,'museumPieces',false,true);if(donations)collections.museum=normalizeObjectCollection('museum',donations);else warnings.push('Museum donation dictionary absent or unsupported.');
 }
 const walnutsFound=shared?read(root,'goldenWalnutsFound',130):null,walnutsBalance=shared?read(root,'goldenWalnuts',130):null;
 if(shared&&(walnutsFound===null||walnutsBalance===null))warnings.push('Walnut counters absent or outside standard range.');
 if(walnutsFound!==null&&walnutsBalance!==null&&walnutsBalance>walnutsFound)warnings.push('Walnut balance exceeds lifetime count; inspect the save in game.');
 if(shared&&Array.from(child(root,'farmhands')?.children??[]).some(e=>e.localName==='Farmer'))warnings.push('Farmhand observations are shown separately. Shared counters and tracker merges are attached to the host view.');
 const monsterKills=readMonsterCounts(player);
 if(!monsterKills)warnings.push('Specific monster kill dictionary absent or unsupported.');
 const backpack=readBackpack(player);if(!backpack)warnings.push('Player backpack absent or unsupported.');
 return {quests:readQuestObservations(root,player,shared),professions:readProfessions(player),walnutTasks:shared?readWalnutObservation(root):undefined,masteryXp:safeCount(readPlayerStat(player,'MasteryExp')),backpack,stepsTaken:readPlayerStat(player,'stepsTaken'),monsterKills,milestones:readSaveMilestones(root,player,shared),xp,money:read(player,'money'),lifetimeEarnings:read(player,'totalMoneyEarned'),walnutsFound,walnutsBalance,crafting,learnedCooking:cooking?.length??null,collections,warnings}
}
function parseMainSave(xml: string) {
 const {root,fields}=parseSaveXml(xml);
 const player = child(root, 'player'), version = (text(root, 'gameVersion') || text(player, 'gameVersion') || 'Unknown').slice(0, 40);
 return {root, fields, player, version};
}
function inspectSaveRoot({root, fields, player, version}:ReturnType<typeof parseMainSave>):SaveSnapshot{
 const rawSeason=text(root,'currentSeason').toLowerCase(),seasonText=rawSeason==='fall'?'autumn':rawSeason,season=SEASONS.includes(seasonText as Season)?seasonText as Season:null;
 const farmLocations=Array.from(child(root,'locations')?.children??[]).filter(e=>e.localName==='GameLocation'&&text(e,'name')==='Farm');
 const farm=farmLocations.length===1?farmLocations[0]:undefined;
 const records:FarmRecord[]=[];
 const snapshot:SaveSnapshot={version,farmType:parseVanillaFarmType(text(root,'whichFarm')),year:num(text(root,'year')),day:num(text(root,'dayOfMonth')),season,fields,records,farmFound:!!farm};
 if(supportedVersion(version)) {
  snapshot.progress=readProgress(root,player);
  snapshot.progress.storage=readStorage(root);
  if(!snapshot.progress.storage)snapshot.progress.warnings.push('Recognized location storage absent or unsupported.');
  const bundles = readBundles(root);
  if (bundles) snapshot.progress.bundles = bundles;
  const hostId = text(player, 'UniqueMultiplayerID');
  const ids = new Set([hostId]);
  snapshot.farmhands = [];
  for (const member of Array.from(child(root, 'farmhands')?.children ?? []).slice(0,32)) {
   const id = text(member, 'UniqueMultiplayerID');
   if (member.localName !== 'Farmer' || !/^-?\d{1,20}$/.test(id) || id === '0' || ids.has(id)) continue;
   if (!text(member, 'name') && !text(member, 'userID')) continue;
   ids.add(id);
   snapshot.farmhands.push(readProgress(root, member, false));
  }
 }
 if(!supportedVersion(version)||!farm)return snapshot;
 const indoorMachines:IndoorMachineObservation[]=[];
 for(const b of Array.from(child(farm,'buildings')?.children??[])){
 const buildingIndex=records.length;
 const itemId=buildingItem(text(b,'buildingType'));records.push({kind:'building',itemId,x:num(text(b,'tileX')),y:num(text(b,'tileY')),width:num(text(b,'tilesWide'))??undefined,height:num(text(b,'tilesHigh'))??undefined,...(!itemId?{reason:'Unmapped building type'}:{})});
 // Only directly linked instanced interiors, not top-level locations or non-instanced aliases.
 if(!itemId||b.localName!=='Building'||['true','1'].includes(xsi(b,'nil')))continue;
 const interiors=b.children.filter(e=>e.localName==='indoors');
 if(interiors.length!==1||['true','1'].includes(xsi(interiors[0],'nil'))||text(b,'nonInstancedIndoorsName'))continue;
 const inner=interiors[0],wrapped=inner.children.filter(e=>e.localName==='GameLocation');
 if(wrapped.length>1||(wrapped.length===1&&child(inner,'objects')))continue;
 const loc=wrapped[0]??inner;
 if(['true','1'].includes(xsi(loc,'nil')))continue;
 const dictionaries=loc.children.filter(e=>e.localName==='objects');
 if(dictionaries.length!==1||['true','1'].includes(xsi(dictionaries[0],'nil')))continue;
 for(const entry of dictionary(dictionaries[0])){
  const o=child(child(entry,'value'),'Object');if(!o||['true','1'].includes(xsi(o,'nil')))continue;
  const id=observedObjectItem(text(o,'itemId')||text(o,'parentSheetIndex'),text(o,'bigCraftable'),xsi(o,'type'));
  if(!id||(!id.startsWith('machine-')&&id!=='bee-house'))continue;
  if(indoorMachines.length>=20000)throw Error('Too many indoor machine observations.');
  indoorMachines.push({buildingIndex,buildingItemId:itemId,buildingX:records[buildingIndex].x,buildingY:records[buildingIndex].y,itemId:id,...point(child(child(entry,'key'),'Vector2')),machine:observeMachine(o)});
 }
 }
 if(indoorMachines.length)snapshot.indoorMachines=indoorMachines;
 for(const entry of dictionary(child(farm,'objects'))){
 const keyPoint=point(child(child(entry,'key'),'Vector2')),o=child(child(entry,'value'),'Object');
 const id=text(o,'itemId')||text(o,'parentSheetIndex'),big=text(o,'bigCraftable');
 const itemId=o&&xsi(o,'nil')!=='true'?observedObjectItem(id,big,xsi(o,'type')):null;
 // Base sprinkler geometry only. A nonempty attachment is not interpreted.
 // Recognized production machines retain placement and bounded transient observations, never the held product payload.
 const geometryOnlyMachine=!!itemId&&(itemId.startsWith('machine-')||itemId==='bee-house');
 const hasAttachment=itemId!=='chest'&&!geometryOnlyMachine&&['heldObject','attachments'].some(key=>{const attachment=child(o,key);return !!attachment&&xsi(attachment,'nil')!=='true'&&(attachment.children.length>0||!!attachment.textContent?.trim())});
 records.push({kind:'object',itemId:hasAttachment?null:itemId,...keyPoint,...(geometryOnlyMachine&&o?{machine:observeMachine(o)}:{}),...(hasAttachment?{reason:'Attachment or held object not mapped'}:!itemId?{reason:'Unmapped placed object'}:{})});
 }
 for(const entry of dictionary(child(farm,'terrainFeatures'))){
 const coords=point(child(child(entry,'key'),'Vector2')),feature=child(child(entry,'value'),'TerrainFeature'),crop=child(feature,'crop');
 const planted=xsi(feature,'type')==='HoeDirt'&&!!crop&&xsi(crop,'nil')!=='true'&&crop.children.length>0;
 const type=xsi(feature,'type');const itemId=planted?'seedling':type==='Tree'?'observed-tree':type==='Grass'?'observed-grass':null;
 records.push({kind:'terrain',itemId,...coords,...(!itemId?{reason:'Unmapped terrain feature'}:{})});
 }
 for(const e of child(farm,'largeTerrainFeatures')?.children??[]){
  if(xsi(e,'nil')==='true'||xsi(e,'nil')==='1')continue;
  const itemId=e.localName==='LargeTerrainFeature'&&xsi(e,'type')==='Bush'?observedBushItem(num(text(e,'size'))):null;
  records.push({kind:'terrain',itemId,...point(child(e,'tilePosition')),...(!itemId?{reason:'Unmapped large terrain feature'}:{})});
 }
 for(const e of child(farm,'resourceClumps')?.children??[]){
  if(xsi(e,'nil')==='true'||xsi(e,'nil')==='1')continue;
  const itemId=e.localName==='ResourceClump'&&(!xsi(e,'type')||xsi(e,'type')==='ResourceClump')?observedClumpItem(num(text(e,'parentSheetIndex')),num(text(e,'width')),num(text(e,'height'))):null;
  records.push({kind:'terrain',itemId,...point(child(e,'tile')),...(!itemId?{reason:'Unknown or mismatched resource clump'}:{})});
 }
 if(records.length>20000)throw Error('Too many farm records.');
 return snapshot;
}
export async function readGeodeSave(file: File) {
 const {root, player, version} = parseMainSave(await readSaveText(file));
 if (version !== '1.6.15') throw Error('Automatic prefill requires a save reporting game version 1.6.15.');
 const fields = readGeodeFields(root, player);
 if (!fields) throw Error('The required main-player RNG fields are missing or unsupported. Confirm the values in game and enter them manually.');
 return fields;
}
export async function readCartSave(file: File): Promise<CartStart> {
 const {root, version} = parseMainSave(await readSaveText(file));
 if (version !== '1.6.15') throw Error('Cart save prefill requires game version 1.6.15.');
 const gameId = text(root, 'uniqueIDForThisGame'), legacy = text(root, 'useLegacyRandom');
 const year = num(text(root, 'year')), day = num(text(root, 'dayOfMonth'));
 const rawSeason = text(root, 'currentSeason').toLowerCase();
 const season = (rawSeason === 'fall' ? 'autumn' : rawSeason) as CartSeason;
 if (!gameId || !['true','false'].includes(legacy) || year === null || year < 1 || year > 100 || day === null || day < 1 || day > 28 || !CART_SEASONS.includes(season)) throw Error('The save does not contain all required cart fields.');
 return {gameId, legacy: legacy === 'true', year, day, season};
}
async function readSaveText(file: File) {
 if(file.size>MAX_SAVE_BYTES)throw Error('File exceeds 50 MiB limit.');
 try{return new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}
 catch{throw Error('Choose a readable UTF-8 main SaveGame file.')}
}
export function parseSave(xml: string): SaveSnapshot { return inspectSaveRoot(parseMainSave(xml)); }
export async function readSave(file: File) {
 const parsed = parseMainSave(await readSaveText(file));
 const snapshot = inspectSaveRoot(parsed);
 if (snapshot.progress) snapshot.fingerprint = await saveFingerprint(text(parsed.root, 'uniqueIDForThisGame'), text(parsed.player, 'UniqueMultiplayerID'));
 return snapshot;
}
