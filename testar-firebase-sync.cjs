const assert=require('node:assert/strict');
const {create,chunks,encode,conflict}=require('./firebase-sync.js');
function memory(){const values=new Map();return {values,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)}}
function remote(){let value={revision:0,json:null},offline=false;return {load:async()=>({...value}),write:async ({expectedRevision,json,chunks:parts})=>{if(offline){const e=Error('offline');e.code='unavailable';throw e}if(expectedRevision!==value.revision)throw conflict();assert.equal(parts.join(''),json);value={revision:value.revision+1,json};return value.revision},value:()=>({...value}),offline:v=>{offline=v}}}
async function main(){
 const text=JSON.stringify({text:'🔥💧'.repeat(60000)}),parts=chunks(text);assert.equal(parts.join(''),text);for(const part of parts)assert.ok(!/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/.test(part));
 assert.throws(()=>encode({huge:'x'.repeat(7*1024*1024)}),/excedeu/);
 console.log('OK blocos Unicode e limites de tamanho');
 const storage=memory();storage.setItem('marques-demo-v1','dados antigos preservados');const transport=remote(),a=create({transport,storage,uid:'conta-a'});assert.deepEqual(await a.open({sales:[]}),{sales:[]});a.save({sales:[1]});assert.equal(a.getStatus(),'pending');await a.flush();assert.equal(transport.value().revision,1);assert.equal(a.hasPending(),false);assert.equal(storage.getItem('marques-demo-v1'),'dados antigos preservados');
 const b=create({transport:remote(),storage,uid:'conta-b'});assert.deepEqual(await b.open({sales:[]}),{sales:[]});assert.notEqual(a.cacheKey,b.cacheKey);
 console.log('OK gravação, confirmação remota e separação de contas/cache antigo');
 const shared=remote(),left=create({transport:shared,storage:memory(),uid:'u'}),right=create({transport:shared,storage:memory(),uid:'u'});await left.open({sales:[]});await right.open({sales:[]});left.save({sales:['A']});await left.flush();right.save({sales:['B']});await assert.rejects(right.flush(),e=>e.code==='sync/conflict');assert.deepEqual(JSON.parse(shared.value().json),{sales:['A']});assert.deepEqual(right.pendingData(),{sales:['B']});
 console.log('OK concorrência não sobrescreve dados de outro dispositivo');
 transport.offline(true);a.save({sales:[1,2]});await assert.rejects(a.flush(),/offline/);assert.deepEqual(a.pendingData(),{sales:[1,2]});assert.throws(()=>a.save({sales:[3]}),/bloqueada/);transport.offline(false);await a.retry();assert.deepEqual(JSON.parse(transport.value().json),{sales:[1,2]});
 console.log('OK falha de rede preserva pendências e permite nova tentativa');
 const writeStore=remote();let release;const gate=new Promise(resolve=>release=resolve);let first=true;const queued=create({transport:{load:writeStore.load,write:async p=>{if(first){first=false;await gate}return writeStore.write(p)}},storage:memory(),uid:'q'});await queued.open({n:0});queued.save({n:1});const saving=queued.flush();queued.save({n:2});release();await saving;assert.deepEqual(JSON.parse(writeStore.value().json),{n:2});assert.equal(writeStore.value().revision,2);
 console.log('OK alterações durante um envio são serializadas');
 const disk=memory(),unknown=remote();let failOnce=true;const interrupted=create({storage:disk,uid:'r',transport:{load:unknown.load,write:async p=>{const revision=await unknown.write(p);if(failOnce){failOnce=false;throw Error('resposta perdida')}return revision}}});await interrupted.open({n:0});interrupted.save({n:1});await assert.rejects(interrupted.flush(),/resposta perdida/);const resumed=create({storage:disk,uid:'r',transport:unknown});assert.deepEqual(await resumed.open({n:0}),{n:1});assert.equal(resumed.hasPending(),false);assert.equal(unknown.value().revision,1);
 console.log('OK retomada reconhece envio confirmado cuja resposta foi perdida');
 const previous=disk.getItem(resumed.cacheKey);disk.setItem=()=>{throw Error('quota')};assert.throws(()=>resumed.save({n:9}),/guardar/);assert.deepEqual(resumed.accepted(),{n:1});assert.equal(disk.getItem(resumed.cacheKey),previous);
 console.log('OK falha de armazenamento não descarta dados confirmados');
}
main().catch(error=>{console.error(error);process.exitCode=1});
