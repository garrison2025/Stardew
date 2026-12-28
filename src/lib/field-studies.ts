import {LAYOUT_PRESETS,REFERENCE_LAYOUT_PRESETS,loadLayoutExample,layoutReferenceSummary} from './layout-presets.ts';
import {dimensions,itemById,type Plan} from './map-model.ts';
import {optimizeSeason,cycles,type SeasonInput} from './season-crops.ts';
import {protectedPlan,PROTECTED_CROPS} from './protected-crops.ts';
import {annualRotation,annualDay} from './annual-rotation.ts';
import {estimateProcessing,GAME_DAY_PROCESSING_MINUTES} from './processing.ts';
import {cropById} from './crop-data.ts';

const gold=(n:number)=>n.toLocaleString('en-US')+'g';
const cases={
 'ref-standard':'Extend on the side opposite the shed. First duplicate one block and check the route from the door to both machines.',
 'ref-riverland':'Keep a continuous bank free for casting. If the path pinches at a bridge, move storage before sacrificing a watered plot.',
 'ref-forest':'Mark a route through the trees before adding a second machine. A clear door matters more than a shorter straight-line distance.',
 'ref-hilltop':'Reserve the mining approach. Carry a test load from the ore area to the furnace before widening the crop bed.',
 'ref-wilderness':'Keep a direct return path to the house for evening harvests. This diagram cannot predict monster spawns.',
 'ref-four-corners':'Give each player a block and agree on one drop-off point. Walk both routes before committing to a central store.',
 'ref-beach':'Inspect the soil under each sprinkler. Moving an intact block onto sand can remove its practical benefit even when the pattern fits.',
 'ref-meadowlands':'Keep the starter coop exit clear. Fence a grazing route before fitting a second bed next to the buildings.',
 'ref-beginner':'If you lack a sprinkler, count these markers as daily watering work. Keep the centre open for the later upgrade.',
 'ref-animal':'Separate the morning animal route from harvesting. Test the gate from both sides before buying another building.',
 'ref-profit':'Time one harvest circuit. Double the plots only if your machines can absorb the larger harvest before the next picking.',
 'ref-garden':'Use the paths as sight lines. Put taller decorations behind the harvest row and check the front edge for hidden markers.',
 'crop-blocks':'Compare one quadrant with all four. Remove a single sprinkler to see how many crops would need hand watering.',
 'ranch':'Walk from the barn to the coop without entering the crop patch. Keep grazing space outside the sprinkler square.',
 'river-workshop':'Treat water as a walking constraint. Compare a store beside the pond with one beside the mill before extending the path.',
 'woodland-retreat':'Keep the well accessible while you widen the garden. Move the flower border first if the path becomes a dead end.'
};
const presets=[...REFERENCE_LAYOUT_PRESETS,...LAYOUT_PRESETS];
function measure(p:typeof presets[number]){
 const plan=loadLayoutExample(p.id,'spring');
 const cost=layoutReferenceSummary({...plan,objects:plan.objects.filter(o=>!o.id.startsWith('starter-'))});
 return {p,plan,cost,...layoutReferenceSummary(plan)};
}
// Group same-color footprints into SVG paths so diagrams remain small and work without scripts.
function diagram(plan:Plan){
 const paths:Record<string,string>={};
 for(const o of plan.objects){
  const item=itemById.get(o.itemId)!;
  const color=item.category==='Crops'?'#448252':item.category==='Buildings'?'#aa5429':o.itemId.includes('sprinkler')?'#246bb4':'#665875';
  const {w,h}=dimensions(o);
  paths[color]=(paths[color]||'')+'M'+o.x+' '+o.y+'h'+w+'v'+h+'h-'+w+'z';
 }
 const x=Math.max(0,Math.min(...plan.objects.map(o=>o.x))-2),y=Math.max(0,Math.min(...plan.objects.map(o=>o.y))-2);
 const w=Math.max(...plan.objects.map(o=>o.x+dimensions(o).w))-x+2,h=Math.max(...plan.objects.map(o=>o.y+dimensions(o).h))-y+2;
 return '<svg aria-hidden="true" viewBox="'+[x,y,w,h].join(' ')+'">'+Object.entries(paths).map(([fill,d])=>'<path stroke="#fff9e8" stroke-width=".08" fill="'+fill+'" d="'+d+'"/>').join('')+'</svg>';
}
function contents(label:string,links:string[]){
 return '<details class="ff-index"><summary>'+label+'</summary><nav aria-label="'+label+'">'+links.join('')+'</nav></details>';
}
function layouts(){
 const index=contents('Jump to a layout',presets.map(p=>'<a href="#design-'+p.id+'">'+p.name+'</a>'));
 return `<h3 id="layouts">Farm layouts · 12 reference designs and 4 practice designs</h3><p>These overhead diagrams show placed objects only. Green marks crops, blue sprinklers, rust buildings and purple other objects. Open the editor for terrain, paths, editable placement and PNG export. Coverage counts planted markers, not all tillable land. Prices exclude starter objects, machinery, upgrades and seeds.</p>${index}<div class="ff-grid">`+presets.map(measure).map(({p,plan,cost,crops,watered,protected:safe})=>
 `<article id="design-${p.id}"><small>${'stage' in p?p.stage:'Practice terrain'}</small><h4>${p.name}</h4>${diagram(plan)}<p>${p.note}</p><b>${watered}/${crops} watered · ${safe}/${crops} guarded</b><p>Added buildings · ${cost.priced} priced at ${gold(cost.gold)} total, ${cost.unpriced} unpriced. ${Object.entries(cost.materials).map(([m,n])=>n+' '+m).join(' · ')}</p><p>${cases[p.id]}</p><a href="/?example=${p.id}">Preview in editor</a> · <a href="/crop-calculator/?example=${p.id}&amp;season=spring">Plan crops</a><a class="ff-back" href="#layouts">↑ Layout index</a></article>`).join('')+'</div>';
}
function studies(){
 const links:string[]=[];
 const card=(id:string,title:string,body:string,lesson:string,url:string,label:string)=>{
  links.push('<a href="#'+id+'">'+title+'</a>');
  return `<article id="${id}"><h4><a href="#${id}">${title}</a></h4>${body}<p>${lesson}</p><a href="${url}">${label} →</a><a class="ff-back" href="#studies">↑ Study index</a></article>`;
 };
 function field(season:SeasonInput['season'],plots:number,budget:number,start=1){
  const r=optimizeSeason({season,plots,budget,start,replant:true,strawberry:false,trellis:false});
  return `<p><b>${gold(r.profit)} net</b> · ${season} ${start}, ${plots} tiles, ${gold(budget)} available. ${gold(r.revenue)} sales less ${gold(r.spent)} seeds. ${r.allocation.map(({tiles,cycle:c})=>tiles+' × '+c.crop.name+' (pick '+c.days.join(', ')+')').join(' + ')}. ${r.unused} idle.</p>`;
 }
 function summer(id:string){
  const c=cropById.get(id)!,r=cycles(c,1,true,{season:'summer'}).at(-1)!;
  return `<p>${c.name} · days ${r.days.join(', ')}. ${r.days.length*c.yield} × ${gold(c.price)} less ${gold(r.cost)} seeds = <b>${gold(r.profit)} per tile</b>.</p>`;
 }
 function indoor(id:string,plots:number){
  const c=PROTECTED_CROPS.find(c=>c.id===id)!;
  const q=protectedPlan(c,{site:'greenhouse',plots,days:112,budget:500000,stock:10000,seedCost:c.seed,quality:0,tiller:false,margin:100,growth:{fertilizer:'none',agriculturist:false,irrigated:false,cost:0},replant:true});
  return `<p>${plots} × ${c.name} · first pick day ${q.days[0]}, ${q.harvests} harvests. ${gold(q.revenue)} less ${gold(q.cost)} = <b>${gold(q.profit)} net</b>.</p>`;
 }
 function machine(kegs:number){
  const r=estimateProcessing({crop:'blueberry',stock:20,minutes:28*GAME_DAY_PROCESSING_MINUTES,quality:0,artisan:false,tiller:false,kegs,jars:1-kegs,pickup:'morning'});
  return `<p>One ${kegs?'keg':'jar'} · ${r.processed} processed, ${r.remaining} sold raw. <b>${gold(r.totalRevenue)} total</b> (+${gold(r.increment)} over raw).</p>`;
 }
 const year=annualRotation({start:1,plots:1,budget:1000,winterSeeds:0,quality:0,tiller:false,year2:false,oasis:false,trellis:false,strawberryStock:false});
 const farms=presets.slice(0,8).map(measure);
 const advanced='#advanced-crop-tools',seasonal='#planting-plan';
 const cards=[
 card('spring','Year one · is an early start worth it?',field('spring',20,1000)+field('spring',20,1000,13),'The same seed reserve can produce the same return on different areas. Starting late needs more watering space because fewer plantings fit per tile.',seasonal,'Change planting day'),
 card('summer','Blueberries or Starfruit?',summer('blueberry')+summer('starfruit'),'Summer 1 with Oasis access. Starfruit wins on space here, but requires two seed purchases. Compare the seed reserve before scaling up.', '#crop-rankings','Compare summer crops'),
 card('fruit','Ancient Fruit or Starfruit under glass?',indoor('ancient-fruit',1)+indoor('starfruit',1),'112 days from seed with 500,000g available. Owned Ancient Seeds cost zero here. Subtract their opportunity cost and consider how long you can wait for the first sale.','#protected-crops','Test protected crops'),
 card('processing','A keg or a jar for 20 blueberries?',machine(1)+machine(0),'Start with the fruit in storage. Collect each morning for 28 days. Faster turnover gives the jar more chances to add value. Repeat with a scarcer fruit before building a shed.',advanced,'Explore processing'),
 card('greenhouse','How much is a greenhouse tile worth?',indoor('starfruit',116)+indoor('starfruit',120),'112 days, 500,000g, unlimited shop access. The second case is an upper bound with no equipment on soil. Divide the difference by four to price one recovered tile before moving sprinklers.','#protected-crops','Set usable soil'),
 card('hundred','Summer · filling 100 tiles',field('summer',100,8000)+field('summer',100,2000),'The smaller reserve leaves land idle. Spend on seeds before expanding the field when capital is the binding limit.',seasonal,'Set summer budget'),
 card('reserve','Spring · what does another 1,600g buy?',field('spring',20,400)+field('spring',20,2000),'Separate rows of the same crop represent different harvest schedules. Count the seed purchases, not just occupied tiles.',seasonal,'Try a different reserve'),
 card('iridium','Four iridium sprinklers · what fits?',field('summer',measure(presets.find(p=>p.id==='crop-blocks')!).watered,8000),'Each 5 × 5 block loses its centre to equipment. Four blocks therefore hold 96 crops on 100 squares. Leave extra space for paths outside them.','/?example=crop-blocks','Inspect the four blocks'),
 card('maps','Do eight farm layouts earn the same?',farms.map(f=>'<p>'+f.p.name+' · '+f.watered+' watered → '+gold(f.watered*(cropById.get('parsnip')!.price-cropById.get('parsnip')!.seed))+'</p>').join(''),'One spring parsnip harvest per watered marker, with enough seed money. This measures the starter design only. It leaves fishing, animals and unused land out of the comparison.','/#layouts','Compare footprints'),
 card('rotation','Year one · a single tile across seasons',`<p>Spring 1, 1,000g reserved, no winter seeds. ${year.allocation[0].steps.map(s=>annualDay(s.plant)+' · '+cropById.get(s.crop)!.name).join(' → ')}.</p><p>${gold(year.revenue)} less ${gold(year.spent)} = <b>${gold(year.profit)} net</b>.</p>`,'Mark the last harvest before buying the next packet. Waiting a few days can align the final regrowth with the season boundary.',advanced,'Explore annual rotation')
 ];
 const index=contents('Jump to a comparison',links);
 return '<h3 id="studies">Ten decisions from the crop planner</h3><p>PC 1.6.15 reference · normal quality, fixed yields, daily watering, same-day replanting, no professions or fertilizer. Seasonal plans reserve all seed purchases up front through day 28, excluding festival, Oasis, trellis and year-two seeds unless specified. Net excludes labor and equipment. Change one input at a time to test the trade-off.</p>'+index+'<div class="ff-grid">'+cards.join('')+'</div>';
}

// Editorial copy and trusted, build-time model output only. No URL or save data.
const notes:Record<string,[string,string]>={
 '':['When should you move a building?','Duplicate your scene before moving a barn. Keep the door approach clear and walk from the house to the barn, then to storage. If the shorter path costs a watered crop, compare that crop’s seasonal return with the time saved each morning.'],
 bundles:['Take a delivery list, not a shopping list','For a bundle that accepts a subset, count open slots first. If two items are donated and three are required, carry just one valid missing item. Check quality before selling the rest. On a remixed farm, compare the actual slots before using a standard checklist.'],
 museum:['Resolve a missing donation','Check the item name in the collection and the museum separately. A found artifact may still be in a chest. When the two Strange Dolls appear, verify their colors separately. Rearranging the practice room cannot change your donation count.'],
 predictor:['Calibrate before spending geodes','Use a known opening at Clint’s as a control. Record the container and the number already opened, then compare the next two outcomes in order. If the first matches and the next does not, check intervening openings and game version. Never treat a match as proof for every container.'],
 tracker:['Audit the last few entries','Start with a nearly complete category. Write down the names still missing, check your farm, then review the category again. Unread fields are unknown. They should never erase a manual checkmark.'],
 'crop-calculator':['Why the largest harvest can lose','Hold the tile count fixed, lower the seed reserve and compare unplanted tiles. Then compare the same plan with only one machine. Selling the overflow raw prevents an imaginary backlog of finished goods from inflating the result.'],
 'fair-calculator':['Is variety worth a cheaper entry?','Keep eight entries fixed. Swap only the ninth from a repeated category to a new one. Compare the category gain against any lost item points using the displayed quality and sale price. If the score ties, keep the rarer item at home.'],
 fishing:['Plan a single outing','Pick the fish with the narrowest weather and time window first. Intersect that window with the second fish at the same location. If the windows do not overlap, schedule two stops and allow for walking instead of relying on the season filter alone.'],
 perfection:['Separate a missing record from a missing task','Choose one incomplete category and compare its numerator with the game. If the save lacks that field, record the in-game result separately. Change only that category to see its effect before committing resources to a large purchase.'],
 crafting:['Budget a batch from existing stock','Compare the material list for one craft with three. For a line requiring five per craft and seven already owned, gather eight more. Deduct inventory once from the combined total. Check unlock status separately from the crafted flag.'],
 shipping:['Check before processing the last item','Find the raw crop in Full Shipment before turning the entire harvest into artisan goods. Reserve one missing entry for the shipping bin and confirm it after the overnight update. A processed product has a different identity.'],
 cooking:['Avoid counting an ingredient twice','If two dishes use the same intermediate, total both requirements first. With one prepared portion on hand and two needed, expand the ingredients for just one more. Reserve any fish needed for a named recipe before filling flexible slots.'],
 'golden-walnuts':['Reconcile the island by area','Pick a single region and mark only sources you can confirm. Separate a one-time dig location from repeatable activities with caps. Compare the remaining count with the in-game hint before sweeping another region.'],
 'farm-comparison':['Compare equal workloads','Place the same sprinkler block on two maps, then reserve a path and a building entrance on both. Compare the watered markers that survive those constraints. A larger terrain count alone cannot tell you which farm is quicker to tend.'],
 'grandpa-calculator':['Test a borderline evaluation','Write down the baseline candle result. Toggle one achievable milestone, then restore it before trying the next. Keep restoration and ceremony separate. If neither changes the candle count alone, test the combination before spending gold.'],
 skills:['Reconcile experience and professions','Compare the recorded XP with the next threshold. A 300 XP gap at an assumed 25 XP per action needs 12 actions. Change the estimate if your activities vary. Review profession choices separately from raw XP.']
};
export function fieldNotes(slug:string){
 const [title,copy]=notes[slug];
 return `<nav aria-label="Field guides"><a href="/#layouts">Farm layouts</a><a href="/crop-calculator/#studies">Profit studies</a><a href="/about/#methods">Data &amp; methods</a></nav><h3>${title}</h3><p>${copy}</p>`+(slug===''?layouts():slug==='crop-calculator'?studies():'');
}
