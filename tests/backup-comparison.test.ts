import test from 'node:test';import assert from 'node:assert/strict';import {compareBackupRecords} from '../src/lib/backup-comparison.ts';
test('migration comparison ignores JSON object ordering but not array order or missing data',()=>{
 assert.deepEqual(compareBackupRecords({a:{y:2,x:1}},{a:{x:1,y:2}}),{matches:true,missing:[],extra:[],changed:[]});
 assert.deepEqual(compareBackupRecords({a:[1,2],b:0},{a:[2,1],c:0}),{matches:false,missing:['b'],extra:['c'],changed:['a']});
 assert.equal(compareBackupRecords({a:0},{a:null}).matches,false);
});