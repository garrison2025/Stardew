import test from 'node:test';import assert from 'node:assert/strict';import {compareBackupRecords} from '../src/lib/backup-comparison.ts';
test('migration comparison ignores JSON object ordering but not array order or missing data',()=>{
 assert.deepEqual(compareBackupRecords({a:{y:2,x:1}},{a:{x:1,y:2}}),{matches:true,missing:[],extra:[],changed:[]});
 assert.deepEqual(compareBackupRecords({a:[1,2],b:0},{a:[2,1],c:0}),{matches:false,missing:['b'],extra:['c'],changed:['a']});
 assert.equal(compareBackupRecords({a:0},{a:null}).matches,false);
});
test('restored scene library permits only monotone internal revision advance',()=>{
 const source={'scene-book-v1':{schema:1,revision:4,active:'a',projects:[{id:'a',versions:[{plan:{objects:[1,2]}}]}]},'scene-plan-v2':{objects:[1,2]}};
 const current=structuredClone(source);current['scene-book-v1'].revision=9;
 assert.equal(compareBackupRecords(source,current).matches,true);
 current['scene-book-v1'].revision=3;assert.equal(compareBackupRecords(source,current).matches,false);
 current['scene-book-v1'].revision=9;current['scene-book-v1'].projects[0].versions[0].plan.objects.reverse();
 assert.deepEqual(compareBackupRecords(source,current).changed,['scene-book-v1']);
 current['scene-book-v1'].projects[0].versions[0].plan.objects.reverse();current['scene-plan-v2'].objects.push(3);
 assert.deepEqual(compareBackupRecords(source,current).changed,['scene-plan-v2']);
 assert.equal(compareBackupRecords({other:{revision:4}},{other:{revision:9}}).matches,false);
});
