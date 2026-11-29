import test from 'node:test';import assert from 'node:assert/strict';import {decodeFarmArchive} from '../src/lib/workspace-archive.ts';
const backup={schema:1,createdAt:'2026-11-29T00:00:00Z',records:{}};
const a={id:'default',name:'Default farm',backup},b={id:'12345678-1234-1234-1234-123456789abc',name:'Second farm',backup};
const wrap=(profiles:unknown[])=>JSON.stringify({format:'field-farm-profile-archive',schema:1,profiles});
test('archive validates every registered farm without merging records',()=>{const p=decodeFarmArchive(wrap([a,b]));assert.deepEqual(p.map(x=>x.name),['Default farm','Second farm']);assert.throws(()=>decodeFarmArchive(wrap([b])));assert.throws(()=>decodeFarmArchive(wrap([a,b,b])));assert.throws(()=>decodeFarmArchive(wrap([a,{...b,backup:{...backup,records:{unknown:1}}}])));});
