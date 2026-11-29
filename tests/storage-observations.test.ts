import test from 'node:test';import assert from 'node:assert/strict';import {parseSave} from '../src/lib/save-parser-core.ts';import {decodeStorage,storageMaterials} from '../src/lib/storage-observations.ts';import {observationsOf} from '../src/lib/save-observations.ts';import {saveMergeUpdates} from '../src/lib/save-merge.ts';
const items='<items><Item xsi:type="Object"><itemId>184</itemId><quality>0</quality><stack>3</stack></Item></items>';
const chest='<Object xsi:type="Chest"><playerChest>true</playerChest>'+items+'</Object>';
const obj=(v:string)=>'<item><value>'+v+'</value></item>';
const xml='<SaveGame xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><gameVersion>1.6.15</gameVersion><player>'+items+'</player><locations><GameLocation><name>Farm</name><objects>'+obj(chest)+obj(chest.replace('<playerChest>','<specialChestType>JunimoChest</specialChestType><playerChest>'))+obj('<Object><heldObject>'+chest+'</heldObject></Object>')+'</objects><buildings><Building><indoors><objects>'+obj(chest)+'</objects></indoors></Building></buildings></GameLocation><GameLocation><name>FarmHouse</name><fridge><playerChest>true</playerChest>'+items+'</fridge></GameLocation></locations></SaveGame>';
test('ordinary chests and fridge separate from player inventory, exclude linked and machine stock',()=>{const p=parseSave(xml).progress!,s=p.storage!;assert.equal(p.backpack?.stacks[0].quantity,3);assert.equal(s.containers,3);assert.equal(s.skippedContainers,1);assert.deepEqual(s.stacks,[{id:'184',quality:0,quantity:9}]);assert.deepEqual({...storageMaterials(s,['Milk','Any milk'])},{Milk:9});assert.deepEqual(observationsOf(p).storage,s);assert.ok(Object.hasOwn(saveMergeUpdates(p),'save-observations-v1'));assert.throws(()=>decodeStorage({...s,stacks:[...s.stacks,...s.stacks]}));assert.equal(parseSave(xml.replace('1.6.15','1.7.0')).progress,undefined)});

const root=(body:string)=>'<SaveGame xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><gameVersion>1.6.15</gameVersion><player>'+items+'</player><locations>'+body+'</locations></SaveGame>';
const big='<Object xsi:type="Chest"><playerChest>true</playerChest><specialChestType>BigChest</specialChestType>'+items+'</Object>';
const auto='<Object><itemId>165</itemId><bigCraftable>true</bigCraftable><heldObject xsi:type="Chest"><playerChest>false</playerChest>'+items+'</heldObject></Object>';
const building='<Building><buildingChests><Chest>'+items+'</Chest><Chest xsi:nil="true"/></buildingChests><indoors xsi:nil="true"/></Building>';
test('explicit local big chest, auto grabber and building chest roots counted once',()=>{
 const result=parseSave(root('<GameLocation xsi:type="Farm"><name>Farm</name><objects>'+obj(big)+obj(auto)+'</objects><buildings>'+building+'</buildings></GameLocation>')).progress!;
 assert.equal(result.storage?.containers,3);assert.equal(result.storage?.skippedContainers,0);assert.equal(result.storage?.stacks[0].quantity,9);assert.equal(result.backpack?.stacks[0].quantity,3);
});
test('global, shipping, gift, wrong machine and unrelated fridge are not usable stock',()=>{
 const bad=[big.replace('BigChest','JunimoChest'),big.replace('BigChest','MiniShippingBin'),big.replace('<playerChest>','<globalInventoryId><string>test</string></globalInventoryId><playerChest>'),big.replace('<playerChest>','<giftbox>true</giftbox><playerChest>'),auto.replace('<itemId>165','<itemId>166')];
 const result=parseSave(root('<GameLocation><name>Farm</name><objects>'+bad.map(obj).join('')+'</objects><fridge><playerChest>true</playerChest>'+items+'</fridge></GameLocation>')).progress!.storage!;
 assert.equal(result.containers,0);assert.equal(result.skippedContainers,6);assert.deepEqual(result.stacks,[]);
});
test('typed island or cabin fridge recognized and unknown machine not traversed',()=>{
 const result=parseSave(root('<GameLocation xsi:type="IslandFarmHouse"><name>IslandHouse</name><fridge><playerChest>true</playerChest>'+items+'</fridge></GameLocation><GameLocation xsi:type="Cabin"><fridge><playerChest>true</playerChest>'+items+'</fridge></GameLocation>')).progress!.storage!;
 assert.equal(result.containers,2);assert.equal(result.stacks[0].quantity,6);
});

test('saved tree trunks, grass and debris map to separate editable planning markers',()=>{
 const fixture=root('<GameLocation xsi:type="Farm"><name>Farm</name><objects><item><key><Vector2><X>1</X><Y>1</Y></Vector2></key><value><Object><itemId>675</itemId><bigCraftable>false</bigCraftable></Object></value></item></objects><terrainFeatures><item><key><Vector2><X>2</X><Y>2</Y></Vector2></key><value><TerrainFeature xsi:type="Tree"/></value></item><item><key><Vector2><X>3</X><Y>3</Y></Vector2></key><value><TerrainFeature xsi:type="Grass"/></value></item></terrainFeatures></GameLocation>');
 assert.deepEqual(parseSave(fixture).records.map(r=>r.itemId),['observed-weeds','observed-tree','observed-grass']);
});

test('large bushes and resource clumps retain saved anchors; mismatched or unknown records stay unmapped',()=>{
 const fixture=root('<GameLocation xsi:type="Farm"><name>Farm</name><largeTerrainFeatures><LargeTerrainFeature xsi:type="Bush"><tilePosition><X>2</X><Y>3</Y></tilePosition><size>2</size></LargeTerrainFeature><LargeTerrainFeature xsi:type="Bush"><tilePosition><X>6</X><Y>3</Y></tilePosition><size>9</size></LargeTerrainFeature></largeTerrainFeatures><resourceClumps><ResourceClump><width>2</width><height>2</height><parentSheetIndex>600</parentSheetIndex><tile><X>8</X><Y>4</Y></tile></ResourceClump><ResourceClump><width>1</width><height>2</height><parentSheetIndex>602</parentSheetIndex><tile><X>11</X><Y>4</Y></tile></ResourceClump></resourceClumps></GameLocation>');
 const r=parseSave(fixture).records;assert.deepEqual(r.map(x=>[x.itemId,x.x,x.y]),[['observed-bush-large',2,3],[null,6,3],['observed-stump',8,4],[null,11,4]]);
});

test('Meadowlands uses its literal saved farm ID rather than the runtime additional-farm slot',()=>{
 const body='<GameLocation xsi:type="Farm"><name>Farm</name></GameLocation>';
 for(const [id,expected] of [['MeadowlandsFarm',7],['0',0],['6',6],['7',null],['CustomFarm',null]] as const){
  const xml=root(body).replace('<player>','<whichFarm>'+id+'</whichFarm><player>');assert.equal(parseSave(xml).farmType,expected);
 }
});

test('one canonical Junimo inventory is counted once, even with multiple connected chests',()=>{
 const linked=big.replace('<specialChestType>BigChest</specialChestType>','<GlobalInventoryId>JunimoChests</GlobalInventoryId>');
 const ground='<GameLocation><name>Farm</name><objects>'+obj(linked)+obj(linked)+'</objects></GameLocation>';
 const shared='<item><key><string>JunimoChests</string></key><value><ArrayOfItem>'+items.replace(/^<items>|<\/items>$/g,'')+'</ArrayOfItem></value></item>';
 const candidate=root(ground).replace('</SaveGame>','<globalInventories>'+shared+'</globalInventories></SaveGame>');
 const storage=parseSave(candidate).progress!.storage!;
 assert.equal(storage.sharedInventories,1);
 assert.equal(storage.containers,0);
 assert.equal(storage.skippedContainers,2);
 assert.deepEqual({...storageMaterials(storage,['Milk'])},{Milk:3});
 assert.equal(parseSave(candidate.replace(shared,shared+shared)).progress!.storage!.stacks.length,0);
 assert.equal(parseSave(candidate.replace('1.6.15','1.6.8')).progress!.storage!.stacks.length,0);
});
test('ready products are counted in recognized machines, excluding in-progress and unknown machines',()=>{
 const machine=(id:string,ready:boolean,minutes:number)=>'<Object><itemId>'+id+'</itemId><bigCraftable>true</bigCraftable><readyForHarvest>'+ready+'</readyForHarvest><minutesUntilReady>'+minutes+'</minutesUntilReady><heldObject><itemId>424</itemId><quality>2</quality><stack>2</stack></heldObject></Object>';
 const ground='<GameLocation><name>Farm</name><objects>'+obj(machine('16',true,0))+obj(machine('16',false,25))+obj(machine('9979',true,0))+'</objects></GameLocation>';
 const storage=parseSave(root(ground)).progress!.storage!;
 assert.equal(storage.readyMachineOutputs,1);
 assert.deepEqual(storage.stacks,[{id:'424',quality:2,quantity:2}]);
 assert.deepEqual({...storageMaterials(storage,['Cheese'])},{Cheese:2});
});
