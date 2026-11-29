// Reference selection rules adapted from MIT Stardew Predictor blob f84c2b30a32a04c3485ddabfba2be57cb0cde596.
// Independent fixture outputs are captured from the original upstream functions.
import {hashWords,random,identifier,type GeodeInput} from './geode-prediction.ts';
const MAX=2147483647;
const part=(id:string,signed=false)=>Number(identifier(id,signed)%BigInt(MAX));
function seed(legacy:boolean,a:number,b=0,c=0,d=0,e=0){const v=[a,b,c,d,e].map(x=>x%MAX);return legacy?Math.floor(v.reduce((x,y)=>x+y,0)%MAX):hashWords(v[0],v[1],v[2],v[3],v[4]);}
function range(opened:number,count:number){if(!Number.isSafeInteger(opened)||opened<0||opened>1000000||!Number.isSafeInteger(count)||count<1||count>100)throw Error('Enter a previous count of 0–1,000,000 and a horizon of 1–100.')}
export const FORGE_TOOLS=['Weapon','Pickaxe','Axe','Hoe','Watering Can','Fishing Rod','Pan'] as const;
const enchantments=[['Artful','Bug Killer','Vampiric','Crusader','Haymaker'],['Powerful','Efficient','Swift'],['Powerful','Shaving','Efficient','Swift'],['Reaching','Generous','Archaeologist','Efficient','Swift'],['Reaching','Bottomless','Efficient'],['Master','Auto Hook','Preserving','Efficient'],['Reaching','Generous','Archaeologist','Fisher']];
export function predictEnchantments(input:GeodeInput,opened:number,count:number){
 range(opened,count);const game=part(input.gameId),player=part(input.playerId,true);
 return Array.from({length:count},(_,i)=>{const opening=opened+i+1,roll=random(seed(input.legacy,opening-1,game,player))();
 return {opening,choices:enchantments.map(list=>{const a=Math.floor(roll*list.length),b=Math.floor(roll*(list.length-1)),c=Math.floor(roll*(list.length-2));return [list[a],list[b<a?b:b+1],list[c<b?c:c+2]]})};
 });
}
const skillBooks=["Stardew Valley Almanac","Bait And Bobber","Woodcutter's Weekly","Mining Monthly","Combat Quarterly"];
const plants=['House Plant (1)','House Plant (2)','House Plant (3)'];
function numericGame(id:string){const n=Number(identifier(id));if(!Number.isSafeInteger(n))throw Error('This reference model requires a game ID within the exact numeric range.');return n}
export function predictPrizes(input:GeodeInput,opened:number,count:number){
 range(opened,count);const game=numericGame(input.gameId),roll=random(seed(input.legacy,part(input.gameId),part(input.playerId,true)))(),pick=(a:string[])=>a[Math.floor(roll*a.length)],half=roll<.5;
 return Array.from({length:count},(_,i)=>{const opening=opened+i+1,level=opening-1,r=(name:string,quantity=1)=>({opening,name,quantity});
 switch(level){
 case 0:return r('Raccoon Seeds',12);case 1:return r(half?'Peach Sapling':'Orange Sapling');case 2:return r(half?'Mixed Seeds':'Mixed Flower Seeds',half?10:15);case 3:return r('Mystery Box',3);case 4:case 15:return r('Stardrop Tea');case 5:return r('Blue Pinstripe Bed');case 6:return r(pick(['Quality Sprinkler','Preserves Jar','Mushroom Log']),4);case 7:return r(half?'Apple Sapling':'Pomegranate Sapling');case 8:return r('Friendship 101');case 9:return r(pick(['Cherry Bomb','Bomb','Mega Bomb']),[20,12,6][Math.floor(roll*3)]);case 10:return r('Sports Cap');case 11:return r(half?'Fish Smoker':'Dehydrator');case 12:return r(half?'Artifact Trove':'Mystery Box',4);case 13:return r(pick(plants));case 14:return r(pick(skillBooks));case 16:return r('Cow Decal');case 17:return r('Omni Geode',8);case 18:return r(half?'Bee House':'Keg',4);case 19:return r('Diamond',5);case 20:return r('Mystery Box',5);case 21:return r('Magic Rock Candy');
 default:{const rng=random(seed(input.legacy,game,level-level%9)),n=(m:number)=>Math.floor(rng()*m);
 switch(level%9){case 0:return r('Mystery Box',5);case 1:return r('Fairy Dust',1+n(2));case 2:return r(['Iridium Bar','Spicy Eel','Triple Shot Espresso','Crab Cakes','Artifact Trove'][n(5)],5);case 3:return r(plants[n(3)]);case 4:return r('Stardrop Tea');case 5:return r('Treasure Chest');case 6:return r('Iridium Sprinkler');case 7:return r(['Fancy House Plant (1)','Fancy House Plant (2)','Fancy House Plant (3)','Pig Painting'][n(4)]);default:return n(2)===0?r('Bomb',15):r('Mega Bomb',8);}
 }}
 });
}
const days=[[11,12,21,22,25],[9,12,18,25,27],[4,7,8,9,12,19,22,25],[5,11,12,19,22,24]];
const rareBooks=["The Alleyway Buffet","The Art O' Crabbing","Dwarvish Safety Manual","Jewels Of The Sea","Raccoon Journal","Woody's Secret","Jack Be Nimble, Jack Be Thick","Friendship 101","Monster Compendium","Mapping Cave Systems","Treasure Appraisal Guide"];
// Unsigned upstream XXH32 string hashes for the four stable shop keys, captured independently.
const shopHashes=[1625623026,-1544030538,1818799037,-294150685];
export function predictBookseller(gameId:string,legacy:boolean,year:number,season:number){
 if(!Number.isSafeInteger(year)||year<1||year>100||!Number.isInteger(season)||season<0||season>3)throw Error('Choose a year from 1 to 100 and a season.');
 const game=numericGame(gameId),possible=days[season],i=Math.floor(random(seed(legacy,year*11,game,season))()*possible.length);
 return [possible[i],possible[Math.floor((i+possible.length/2)%possible.length)]].sort((a,b)=>a-b).map(day=>{
  const absolute=(year-1)*112+season*28+day,rng=random(seed(legacy,absolute,game/2)),left=[...skillBooks],offers:{name:string;price:number}[]=[],add=(name:string,price:number)=>offers.push({name,price}),take=()=>left.splice(Math.floor(rng()*left.length),1)[0];
  const roll=(slot:number)=>random(seed(legacy,shopHashes[slot],game,absolute))();
  if(roll(0)<.25)add('Book Of Stars',15000);if(roll(1)<.6)add(take(),10000);if(roll(2)<.8)add(take(),8000);add(take(),5000);
  if(year>=3)add(rareBooks[Math.floor(rng()*rareBooks.length)],20000);if(roll(3)<.33)add("Woodcutter's Weekly",8000);
  return {day,offers};
 });
}
