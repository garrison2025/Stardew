// Deployed public tool result checks, using known regression fixtures, not user saves.
import {chromium} from 'playwright';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const identity=JSON.parse(await readFile('src/config/site-identity.json','utf8'));
const origin=identity.canonicalOrigin,revision=process.argv[2];assert.match(revision??'',/^[0-9a-f]{40}$/);
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
await context.addInitScript(()=>{try{sessionStorage.setItem('ff-social-bar-dismissed','yes')}catch{}});
await mkdir('live-mobile-evidence',{recursive:true});
const results=[];
const checks={
 '/bundles/':async page=>{
  await page.getByRole('button',{name:/Pantry/}).click();
  await page.getByLabel('Search bundle items').fill('Quality Crops');
  const q=page.getByRole('article',{name:'Quality Crops Bundle',exact:true});
  await q.getByLabel('Quantity Parsnip quality:0',{exact:true}).fill('4');
  assert.equal(await q.locator('.bundle-count').textContent(),'0 / 3');
  for(const id of ['Parsnip quality:0','Melon quality:1','Pumpkin quality:2'])await q.getByLabel('Donate '+id,{exact:true}).check();
  await q.getByText('Complete',{exact:true}).waitFor();assert.equal(await q.locator('.bundle-count').textContent(),'3 / 3');
 },
 '/museum/':async page=>{
  await page.getByText('Museum display layout · arrange a practice collection',{exact:true}).click();
  await page.getByRole('button',{name:'Group artifacts and minerals',exact:true}).click();await page.getByText(/95 planned positions/).waitFor();
  await page.getByLabel('Search museum items').fill('Ancient Seed');
  await page.getByLabel('Museum progress Ancient Seed',{exact:true}).selectOption('donated');
  await page.getByRole('button',{name:/Show rewards/}).click();
  await page.locator('.museum-rewards .eligible').filter({hasText:'Ancient Seeds + recipe'}).waitFor();
 },
 '/predictor/':async page=>{
  await page.getByRole('button',{name:'Calculate next 20 openings'}).click();
  assert.equal(await page.getByRole('table',{name:'Alternate outcomes for opening the selected container at each index'}).locator('tbody tr').count(),20);
  for(const [section,button,table,count] of [['Golden Coconut openings','Predict Golden Coconuts','Golden Coconut predictions',20],['Mystery Box rewards','Predict Mystery Boxes','Mystery Box predictions',20],['Special mine floors','Predict special mine floors','Special mine floor predictions',28],['Forge enchantment predictions','Predict enchantments','Forge enchantment predictions',20],['Prize Ticket rewards','Predict Prize Tickets','Prize Ticket predictions',40],['Bookseller dates and seeded offers','Predict Bookseller visits','Bookseller predictions',2]]){
   await page.getByText(section,{exact:true}).click();await page.getByRole('button',{name:button,exact:true}).click();
   assert.equal(await page.getByRole('table',{name:table,exact:true}).locator('tbody tr').count(),count);
  }
 },
 '/tracker/':async page=>{
  assert.equal(await page.locator('input[type=file]').count(),0);
  assert.equal(await page.getByRole('link',{name:'Open private save workspace',exact:true}).getAttribute('href'),identity.isolatedWorkspaceOrigin+'/workspace/tracker/');
 },
 '/crop-calculator/':async page=>{
  await page.getByRole('button',{name:'summer',exact:true}).click();
  await page.getByLabel('Planting day',{exact:true}).fill('13');
  await page.getByRole('button',{name:'Optimize planting',exact:true}).click();
  assert.equal(await page.locator('.seasonal-crops').getByText('Net profit',{exact:true}).count(),1);
  await page.getByLabel('Economy jars',{exact:true}).fill('10');
  await page.getByText('Added processing value',{exact:true}).waitFor();
  await page.getByText('Daily cash flow and inventory',{exact:false}).click();
  await page.locator('.farm-economy table tbody tr').first().waitFor();
  await page.getByRole('button',{name:'Compare three strategies',exact:true}).click();
  await page.getByRole('rowheader',{name:'Current plan · sell raw',exact:true}).waitFor();
  await page.getByRole('rowheader',{name:'Current plan · process',exact:true}).waitFor();
  const protectedPlanner=page.getByRole('region',{name:'Protected crop profit planner'});
  await protectedPlanner.getByLabel('Crop',{exact:true}).selectOption('ancient-fruit');
  await protectedPlanner.getByLabel('Available seeds',{exact:true}).fill('1');
  await protectedPlanner.getByText('6,600g',{exact:true}).first().waitFor();
 },
 '/fair-calculator/':async page=>{
  await page.getByLabel('Actual sale price slot 1',{exact:true}).fill('400');
  await page.getByText('14 base + -7 slot points + 0 category points + 6 item points.',{exact:true}).waitFor();
  await page.getByText('Find the best nine-slot Grange display',{exact:true}).click();
  await page.getByLabel('Candidate name 1',{exact:true}).fill('Example crop');
  await page.getByLabel('Candidate value 1',{exact:true}).fill('400');
  await page.getByLabel('Candidate quantity 1',{exact:true}).fill('9');
  await page.getByRole('button',{name:'Optimize fair display',exact:true}).click();
  await page.getByText('Best candidate score: 82',{exact:true}).waitFor();
 },
 '/fishing/':async page=>{
  await page.getByLabel('Fish',{exact:true}).selectOption('Goby');await page.getByText('150g per fish · 150g total',{exact:true}).waitFor();
  await page.getByLabel('Fishing profession',{exact:true}).selectOption('2');
  await page.getByLabel('Fish quality',{exact:true}).selectOption('3');
  await page.getByText('450g per fish · 450g total',{exact:true}).waitFor();
 },
 '/perfection/':async page=>{
  await page.getByLabel('Produce & forage shipped completed',{exact:true}).fill('77');
  await page.getByLabel('Perfection waivers',{exact:true}).fill('1');
  await page.getByText('8.50–93.50%',{exact:true}).waitFor();
  await page.getByText('Multiplayer perfection calculator',{exact:true}).click();
  await page.getByText('Host / Player 1 · 0 recorded goals',{exact:true}).click();
  await page.getByLabel('Host / Player 1 — Fish caught',{exact:true}).fill('36');
  await page.getByText('Player 2 · 0 recorded goals',{exact:true}).click();
  await page.getByLabel('Player 2 — Fish caught',{exact:true}).fill('72');
  await page.getByText('Combined reference score: 10.00–100.00%',{exact:true}).waitFor();
 },
 '/crafting/':async page=>{
  await page.getByRole('button',{name:'Show all matching items',exact:true}).click();
  assert.equal(await page.locator('.collection-tool .museum-item').count(),149);
  await page.getByLabel('Search collection items').fill('Magic Bait');
  await page.getByLabel('Progress Magic Bait',{exact:true}).selectOption('done');
  assert.equal(await page.getByLabel('Progress Magic Bait',{exact:true}).inputValue(),'done');
 },
 '/shipping/':async page=>{
  await page.getByRole('button',{name:'Show all matching items',exact:true}).click();
  assert.equal(await page.locator('.collection-tool .museum-item').count(),154);
  await page.getByRole('button',{name:'Show first 32 items',exact:true}).click();
  assert.equal(await page.locator('.collection-tool .museum-item').count(),32);
 },
 '/cooking/':async page=>{
  await page.getByRole('button',{name:'Show all matching items',exact:true}).click();
  assert.equal(await page.locator('.collection-tool .museum-item').count(),81);
  await page.getByLabel('Search collection items').fill('Omelet');
  await page.getByLabel('Batches Omelet',{exact:true}).fill('3');
  await page.getByText('Inventory and unit costs (2)',{exact:true}).click();
  await page.getByLabel('Stock Egg',{exact:true}).fill('1');
  await page.getByLabel('Unit value Egg',{exact:true}).fill('50');
  await page.getByLabel('Unit value Milk',{exact:true}).fill('100');
  await page.getByText('Incomplete stock',{exact:true}).waitFor();
  await page.getByLabel('Stock Milk',{exact:true}).fill('0');
  await page.getByText('400g',{exact:true}).waitFor();
 },
 '/golden-walnuts/':async page=>{
  await page.getByText('Known walnut tile coordinates',{exact:true}).click();
  await page.getByRole('img',{name:'Reference walnut coordinate plot',exact:true}).waitFor();
  await page.getByLabel('Walnut count fishing',{exact:true}).fill('3');
  assert.equal(await page.locator('.walnut-tracker .bundle-summary strong').first().textContent(),'3 / 130');
  await page.getByLabel('No parrot hint only',{exact:true}).check();await page.getByLabel('Collect banana',{exact:true}).check();
  assert.equal(await page.locator('.walnut-tracker .bundle-summary strong').first().textContent(),'6 / 130');
 },
 '/farm-comparison/':async page=>{
  assert.equal(await page.getByRole('table',{name:'Reference starter capacity comparison'}).locator('tbody tr').count(),8);
  await page.getByLabel('Sort starter capacity',{exact:true}).selectOption('freeBuild');
  await page.getByLabel('Map reference layer',{exact:true}).selectOption('till');
  await page.getByRole('img',{name:'Standard till terrain restriction reference, not official artwork',exact:true}).waitFor();
 },
 '/grandpa-calculator/':async page=>{
  await page.getByLabel('Lifetime earnings (g)',{exact:true}).fill('1000000');await page.getByText('7 / 21',{exact:true}).waitFor();
 },
 '/skills/':async page=>{
  await page.getByLabel('Farming XP',{exact:true}).fill('15000');await page.getByText('Farming · Level 10',{exact:true}).waitFor();
 }
};
try{
 for(const [path,verify] of Object.entries(checks)){
  const page=await context.newPage();page.setDefaultTimeout(12000);const errors=[],external=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',r=>{const u=new URL(r.url());if(/^https?:$/.test(u.protocol)&&u.origin!==origin)external.push(r.url())});
  try{
   const r=await page.goto(origin+path,{waitUntil:'load',timeout:30000});assert.equal(r.status(),200);
   assert.equal(await page.locator('meta[name="build-revision"]').getAttribute('content'),revision);
   await page.waitForFunction(()=>!document.querySelector('astro-island[ssr]'));
   await verify(page);await page.waitForLoadState('networkidle');
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   results.push({path,passed:true});console.log(JSON.stringify(results.at(-1)));
  }catch(e){results.push({path,passed:false,error:String(e),errors,external});console.error(JSON.stringify(results.at(-1)));await page.screenshot({path:'live-mobile-evidence/tool-'+path.replaceAll('/','')+'-failure.png'}).catch(()=>{});}
  finally{await page.close()}
 }
}finally{await browser.close();await writeFile('live-mobile-evidence/tool-results.json',JSON.stringify({origin,revision,results},null,2))}
assert.equal(results.length,15);assert.ok(results.every(r=>r.passed),'One or more deployed tool interaction checks failed');
