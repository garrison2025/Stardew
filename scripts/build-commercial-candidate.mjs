import assert from 'node:assert/strict';
import {cpSync,existsSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {resolve,join,relative} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const root=resolve('.'),output=join(root,'dist-commercial-candidate');
const stage=mkdtempSync(join(root,'.commercial-stage-'));
const read=p=>readFileSync(join(stage,p),'utf8');
const write=(p,s)=>writeFileSync(join(stage,p),s);
function edit(p,from,to){const s=read(p);assert.ok(s.includes(from),'Candidate source drift: '+p+' '+from.slice(0,70));write(p,s.replace(from,to))}
function json(p,fn){const data=JSON.parse(read(p));fn(data);write(p,JSON.stringify(data,null,2)+'\n')}
try{
 for(const p of ['src','public','package.json','astro.config.mjs','tsconfig.json'])cpSync(join(root,p),join(stage,p),{recursive:true});
 symlinkSync(join(root,'node_modules'),join(stage,'node_modules'),process.platform==='win32'?'junction':'dir');
 const base=read('src/lib/builtin-farm-preview.ts');
 const masks=JSON.parse(base.match(/const MASKS=(\[[\s\S]*?\]);/)?.[1]??'null');
 assert.equal(masks?.length,8,'Expected original eight mask records for exclusion audit');
 const geom=read('src/lib/map-model.ts');
 const patches=[...geom.matchAll(/base:'([0-7]{30,})'/g)].map(x=>x[1]);assert.equal(patches.length,4);
 // The actual data module is replaced before bundling: no old mask or starter coordinate code is present in the staging tree.
 write('src/lib/builtin-farm-preview.ts',"import type {FarmMap,Plan,Placed,Season} from './map-model.ts';\nexport const BUILTIN_FARMS:{id:string;name:string;w:number;h:number}[]=[];\nexport function builtinFarmMap(_id:string):FarmMap{throw Error('Built-in precise terrain is not distributed in this candidate. Import your own terrain locally.');}\nexport function starterFarmObjects(_id:string):Placed[]{throw Error('Built-in starter positions are not distributed in this candidate.');}\nexport function builtinFarmPlan(id:string,_season:Season,_withStarter=false):Plan{builtinFarmMap(id);throw Error('Built-in terrain unavailable');}\n");
 edit('src/lib/map-model.ts',geom.slice(geom.indexOf('// Pinned Starplan greenhouse-dirt property transition.'),geom.indexOf('export function moveSelection')), "export function applyGreenhouseGroundTransition(_before:Plan,after:Plan):Plan{return after;}\n");
 edit('src/lib/map-model.ts',"if(e&&!(map.id==='local-starplan-6'&&map.restrictions.source==='local-restriction-mask'&&o.itemId==='game-farmhouse'&&o.x===59&&o.y===12&&p.x===64&&p.y===16&&map.restrictions.access[p.y*map.w+p.x]==='C'&&map.restrictions.build[p.y*map.w+p.x]==='N'&&map.restrictions.till[p.y*map.w+p.x]==='N'))return e","if(e)return e");
 write('src/lib/reference-scenery.ts',"import type {FarmMap} from './map-model.ts';\nexport function referenceScenery(map:FarmMap):FarmMap{return map;}\n");
 edit('src/lib/layout-presets.ts',"import {builtinFarmPlan} from './builtin-farm-preview.ts';","import {FARM_TEMPLATE_LINKS} from './farm-templates.ts';");
 edit('src/lib/layout-presets.ts',"const plan=builtinFarmPlan('local-starplan-'+p.farm,season,true);","const plan={...newPlan(FARM_TEMPLATE_LINKS[p.farm].id),season};");
 edit('src/lib/layout-presets.ts',"Retain the starter coop and fences, add barn, silo and small irrigated field.","Practice placing a barn, silo and small irrigated field.");
 edit('src/lib/layout-presets.ts',"Keep starter coop; add modeled livestock buildings and production markers.","Practice placing livestock buildings and production markers.");
 edit('src/ui/LayoutGallery.tsx',"import {BUILTIN_FARMS} from '../lib/builtin-farm-preview';","import {FARM_TEMPLATE_LINKS} from '../lib/farm-templates';");
 edit('src/ui/LayoutGallery.tsx',"mapId:BUILTIN_FARMS[e.farm].id,group:BUILTIN_FARMS[e.farm].name","mapId:FARM_TEMPLATE_LINKS[e.farm].id,group:FARM_TEMPLATE_LINKS[e.farm].farm+' practice'");
 edit('src/ui/MapStudio.tsx',"const starterPlan = () => builtinFarmPlan(STANDARD_FARM, 'spring', true);","const starterPlan = () => demoPlan('orchard');");
 edit('src/ui/MapStudio.tsx',"const STANDARD_FARM = 'local-starplan-0';\n","");
 edit('src/ui/MapStudio.tsx','Eight vanilla terrain reference previews with original schematic art. Base restriction flags sourced from <a href={STARPLAN_REFERENCE_DIR} target="_blank" rel="noreferrer">Starplan</a>; game patch, dynamic occupancy and commercial rights are unverified. No original game artwork.','Eight original practice landscapes. Exact game terrain and starter positions are not distributed here. Import your own local game-derived grid in the private workspace.');
 edit('src/ui/MapStudio.tsx','saveGrid?.reference&&!saveGrid.exceedsReference&&<label><input type="checkbox" checked={useBuiltinTerrain}','BUILTIN_FARMS.length>0&&saveGrid?.reference&&!saveGrid.exceedsReference&&<label><input type="checkbox" checked={useBuiltinTerrain}');
 edit('src/ui/MapStudio.tsx','Sixteen editable examples: twelve farm-reference designs (including beginner, decorative, livestock and high-throughput layouts) and four original practice layouts. Loading replaces the scene; Undo restores it. Reference examples keep starter markers, not actual owned buildings or exact game maps.','Sixteen editable practice examples, including beginner, decorative, livestock and production layouts. All use independently drawn practice terrain, not the exact game maps or starter coordinates. Loading replaces the scene; Undo restores it.');
 edit('src/ui/MapStudio.tsx','<a href={STARPLAN_REFERENCE_DIR} target="_blank" rel="noreferrer">View the eight external reference files</a> (download locally; no automatic fetch).','Use data obtained from your own game and confirm its version.');
 // Keep the import formats and identity checks for user-provided data; do not fetch any terrain assets.
 edit('src/ui/MapStudio.tsx','referenceFarmMismatch,STARPLAN_REFERENCE_DIR','referenceFarmMismatch');
 // Keep farm-name comparison and independent practice links, remove all pinned mask counting UI.
 write('src/ui/FarmCompareRule.tsx',readFileSync(join(root,'scripts/commercial-candidate/FarmCompareRule.tsx'),'utf8'));
 edit('src/ui/FarmCompareRoute.tsx','Every layout is an editable reference, not an optimal or exact game layout.','Every layout uses original practice terrain, not actual game maps or starter locations.');
 edit('src/ui/FarmCompareRoute.tsx','<p>{p.note}</p>','<p>Editable practice scenario for this farm type; verify actual terrain and placement in your game.</p>');
 json('src/config/pages.json',p=>{for(const x of p){if(x.path==='/'){x.description='Plan a Stardew Valley farm with eight original practice maps, 16 editable layout ideas, sprinkler and scarecrow coverage, construction budgets and local terrain import.';x.guideText='Choose one of eight original practice landscapes or 16 editable practice examples. Check irrigation, coverage and building costs. Import your own terrain in the private workspace for game-specific placement.'}if(x.path==='/farm-comparison/'){x.description='Compare all eight Stardew Valley farm types, reference estimates and original practice layouts. Choose a farm for crops, fishing or livestock.';x.guideText='Compare eight named farm types and numerical reference estimates. Open an original practice layout for each type. Exact tile masks and starter positions are not included.'}}});
 json('src/config/tool-guides.json',g=>{g[''].steps[0]=['Choose a practice map','Start on Orchard valley or choose another original landscape. For exact terrain, import your own game-derived data in the private workspace.'];g[''].steps[1][1]='Place crops, buildings and paths, inspect coverage, and use undo, selection or move tools.';g[''].faq=g[''].faq.map(([q,a])=>[q,q==='Are these the exact game maps?'?'No. All included maps are independently drawn practice maps. Import your own game-derived data locally for exact terrain.':q.includes('layout ideas')?'Choose one of sixteen original practice examples.':q.includes('share my farm layout')?'Share original practice layouts or export local JSON for private terrain. Existing pinned terrain share codes require the free reference build.':a]);g['farm-comparison'].steps=[['Compare farm types','Select two farms to compare published numerical estimates and their characteristics.'],['Explore practice diagrams','The diagrams illustrate original practice landscapes, not actual terrain flags.'],['Open an editable layout','Open a practice map or farm-themed example.']];g['farm-comparison'].faq=g['farm-comparison'].faq.filter(([q])=>!q.includes('different from the terrain-mask')).map(([q,a])=>[q,q.includes('exact farm maps')?'No. These are original practice layouts. Use your own game-derived terrain locally.':q.includes('compare a Hill-top')?'Yes. Compare the characteristics and open a farm-themed original practice example.':a])});
 json('src/config/tool-evidence.json',e=>{e.tools[''].limitations='Original practice maps only; actual terrain is supplied locally by the player. Exact game collision and dynamic objects are not verified.';e.tools['farm-comparison'].limitations='Published numerical reference estimates and original practice layouts, not exact tile masks or measured available land.'});
 edit('src/pages/licenses.astro','<h2>Separate terrain reference</h2>','<h2>Excluded terrain reference</h2>');
 const lic=read('src/pages/licenses.astro');const start=lic.indexOf('<h2>Excluded terrain reference</h2>'),end=lic.indexOf('<h2>Rights concerns</h2>',start);assert.ok(start>=0&&end>start);write('src/pages/licenses.astro',lic.slice(0,start)+'<h2>Excluded terrain reference</h2><p>This ad-free candidate does not distribute the pinned Starplan tile masks, initial positions or special base-ground patches. Original practice maps and player-supplied local imports remain available. Other game-dependent numerical datasets and the brand/domain still require scope-specific review. This candidate is not commercial clearance.</p>\n'+lic.slice(end));
 edit('src/pages/about.astro','The eight built-in terrain references use functional restriction flags from the pinned Starplan reference and independently drawn artwork.','The eight original practice landscapes use independent artwork. This candidate excludes built-in game-derived terrain masks and starter positions.');
 edit('src/pages/about.astro','The project documents game-derived terrain sources separately; commercial use of that reference data is not yet cleared.','The project excludes the disputed terrain data from this candidate; other game-dependent content still requires review.');
 const env={...process.env,PUBLIC_FREE_REFERENCE_RELEASE:'0',PUBLIC_APPROVED_RELEASE:'0'};
 const build=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['run','build:preview'],{cwd:stage,env,stdio:'inherit'});assert.equal(build.status,0,'Candidate build failed');
 const dist=join(stage,'dist'),pages=JSON.parse(read('src/config/pages.json'));
 function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(dir,e.name)):[join(dir,e.name)])}
 const files=walk(dist),textFiles=files.filter(p=>/\.(?:html|js|css|json|txt|map|svg)$/.test(p));
 // Search for representative long interior fragments at multiple offsets; detect accidental bundled source/serialized terrain.
 const signatures=masks.flatMap(m=>[0,Math.floor(m.length/3),Math.floor(m.length*2/3),m.length-120].map(i=>m.slice(i,i+120))).filter(s=>new Set(s).size>3);
 assert.ok(signatures.length>=8);
 for(const f of textFiles){const s=readFileSync(f,'utf8');for(const sig of [...signatures,...patches])assert.ok(!s.includes(sig),'Excluded terrain signature in '+relative(dist,f))}
 for(const p of pages){for(const prefix of ['', 'workspace/']){const h=readFileSync(join(dist,prefix,p.slug,'index.html'),'utf8');assert.match(h,/<meta name="robots" content="noindex,nofollow"/i);assert.ok(h.includes(p.h1));}}
 assert.ok(!existsSync(join(dist,'sitemap.xml')),'Candidate must not publish a sitemap');
 assert.match(readFileSync(join(dist,'_headers'),'utf8'),/X-Robots-Tag: noindex, nofollow/);
 rmSync(output,{recursive:true,force:true});cpSync(dist,output,{recursive:true});
 const report={profile:'independent-terrain-candidate',publicPages:pages.length,workspacePages:pages.length,maskRecordsExcluded:masks.length,groundPatchesExcluded:patches.length,signaturesChecked:signatures.length+patches.length,filesScanned:textFiles.length,originalMaskSourceSha256:createHash('sha256').update(base).digest('hex'),indexing:false,ads:false,rightsApproved:false,limits:'Signature and source replacement audit of named terrain pack; other game-derived data and trademark rights not cleared. No production deployment.'};
 writeFileSync(join(output,'candidate-audit.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{rmSync(stage,{recursive:true,force:true})}
