(function(root){
 'use strict';
 const MAX_BYTES=6*1024*1024,CHUNK_CHARACTERS=50000,MAX_CHUNKS=128;
 function encode(state){const json=JSON.stringify(state);if(typeof json!=='string')throw Error('Dados inválidos.');if(new TextEncoder().encode(json).length>MAX_BYTES)throw Error('A base excedeu o limite desta versão. Exporte os dados antes de continuar.');return json}
 function chunks(json){const result=[];let part='',count=0;for(const c of json){part+=c;if(++count===CHUNK_CHARACTERS){result.push(part);part='';count=0}}if(part)result.push(part);if(result.length>MAX_CHUNKS)throw Error('Quantidade de blocos excedida.');return result}
 function conflict(){const e=Error('Os dados foram alterados em outro dispositivo. Exporte suas alterações pendentes antes de recarregar.');e.code='sync/conflict';return e}
 function create(options){
  const {transport,storage,uid}=options,key='marques-firebase-pending:'+uid,cacheKey='marques-firebase-cache:'+uid;
  let revision=0,confirmed=null,pending=null,ready=false,blocked=false,working=null,status='loading';
  function emit(value,error){status=value;options.onStatus?.({status,error,pending:!!pending,revision})}
  function persist(){if(pending)storage.setItem(key,JSON.stringify({baseRevision:revision,json:pending}));else storage.removeItem(key)}
  async function open(seed){const remote=await transport.load();revision=remote.revision;confirmed=remote.json;const raw=storage.getItem(key);if(raw){let saved;try{saved=JSON.parse(raw);JSON.parse(saved.json)}catch{throw Error('Há dados pendentes locais inválidos. Preserve o navegador antes de continuar.')}pending=saved.json;if(remote.json===pending){pending=null;persist()}else if(saved.baseRevision!==revision){blocked=true;emit('conflict',conflict());throw conflict()}}ready=true;if(pending){await flush()}else{confirmed=confirmed??encode(seed);storage.setItem(cacheKey,confirmed);emit('saved')}return JSON.parse(confirmed)}
  function save(state){if(!ready||blocked)throw Error('A sincronização está bloqueada. Confira o aviso no topo da tela.');const json=encode(state);chunks(json);if(json===(pending??confirmed))return;const previous=pending;pending=json;try{persist();storage.setItem(cacheKey,json)}catch(error){pending=previous;try{persist()}catch{}throw Error('Não foi possível guardar as alterações neste navegador.')}emit('pending')}
  async function flush(){if(working)return working;if(blocked)throw conflict();working=(async()=>{while(pending!==null){const target=pending;emit('saving');try{const nextRevision=await transport.write({expectedRevision:revision,json:target,chunks:chunks(target)});revision=nextRevision;confirmed=target;if(pending===target)pending=null;persist();storage.setItem(cacheKey,pending??confirmed)}catch(error){blocked=true;emit(error.code==='sync/conflict'?'conflict':'error',error);throw error}}emit('saved')})().finally(()=>{working=null});return working}
  async function retry(){if(status==='conflict')throw conflict();blocked=false;return flush()}
  function accepted(){return JSON.parse(pending??confirmed)}
  function pendingData(){const saved=storage.getItem(key);return saved?JSON.parse(JSON.parse(saved).json):null}
  function archiveAndClear(){const value=storage.getItem(key);if(value)storage.setItem(key+':archive:'+Date.now(),value);storage.removeItem(key);pending=null}
  function invalidate(){blocked=true;emit('conflict',conflict())}
  return {open,save,flush,retry,accepted,pendingData,archiveAndClear,invalidate,cacheKey,hasPending:()=>pending!==null,getStatus:()=>status,getRevision:()=>revision};
 }
 const api={create,encode,chunks,conflict,MAX_BYTES,MAX_CHUNKS};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.MarquesSync=api;
})(typeof window!=='undefined'?window:globalThis);
