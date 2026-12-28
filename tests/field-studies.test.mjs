import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fieldNotes} from '../src/lib/field-studies.ts';
test('All public tools have distinct notes and reproducible examples',()=>{
 const notes=JSON.parse(readFileSync('src/config/pages.json','utf8')).map(p=>fieldNotes(p.slug));
 assert.equal(new Set(notes).size,16);
 for(const html of notes)assert.doesNotMatch(html,/undefined|NaN|Infinity/);
 const layouts=fieldNotes(''),studies=fieldNotes('crop-calculator');
 assert.equal((layouts.match(/<svg /g)||[]).length,16);
 assert.equal(new Set([...layouts.matchAll(/href="\/\?example=([\w-]+)/g)].map(m=>m[1])).size,16);
 assert.match(layouts,/96\/96 watered/);
 assert.equal((studies.match(/<article /g)||[]).length,10);
 for(const gold of ['520g per tile','700g per tile','1,900g total','1,400g total','1,220g net'])assert.ok(studies.includes(gold));
});
