(function(root){
 'use strict';
 const PASSWORD_KEY='marques-access-v1',SESSION_KEY='marques-access-session-v1',ATTEMPT_KEY='marques-access-attempts-v1';
 const ITERATIONS=600000,SESSION_MS=8*60*60*1000;
 function createEngine(options){
  const local=options.local,session=options.session,crypto=options.crypto,clock=options.now||Date.now;
  const encoder=new (options.TextEncoder||TextEncoder)();
  const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const unhex=value=>Uint8Array.from(value.match(/.{2}/g)||[],v=>parseInt(v,16));
  const random=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
  function credential(){const raw=local.getItem(PASSWORD_KEY);if(!raw)return null;let c;try{c=JSON.parse(raw)}catch{throw Error('Os dados locais de acesso estão inválidos. Nenhum cadastro foi apagado.')}if(c.version!==1||c.iterations!==ITERATIONS||!c.id||!/^[a-f0-9]{32}$/.test(c.salt)||!/^[a-f0-9]{64}$/.test(c.hash))throw Error('Os dados locais de acesso estão inválidos.');return c}
  function validatePassword(password){if(typeof password!=='string'||[...password].length<10)throw Error('Use uma senha com pelo menos 10 caracteres.');if([...password].length>256)throw Error('Use uma senha de até 256 caracteres.')}
  async function derive(password,salt){if(!crypto?.subtle)throw Error('Abra o sistema no Chrome ou em um endereço HTTPS para usar o acesso por senha.');const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:unhex(salt),iterations:ITERATIONS,hash:'SHA-256'},key,256))}
  async function verify(password,c){const actual=await derive(password,c.salt),expected=unhex(c.hash);let mismatch=actual.length^expected.length;for(let i=0;i<actual.length;i++)mismatch|=actual[i]^(expected[i]||0);return mismatch===0}
  function readAttempts(){try{return JSON.parse(session.getItem(ATTEMPT_KEY)||'{}')||{}}catch{return {}}}
  function checkAttempts(){const state=readAttempts();if(state.until>clock())throw Error('Muitas tentativas. Aguarde '+Math.ceil((state.until-clock())/1000)+' segundos para tentar novamente.')}
  function failure(){const previous=readAttempts();const count=previous.until&&previous.until<=clock()?1:(previous.count||0)+1;session.setItem(ATTEMPT_KEY,JSON.stringify({count,until:count>=5?clock()+30000:0}))}
  function startSession(c){session.setItem(SESSION_KEY,JSON.stringify({credentialId:c.id,expiresAt:clock()+SESSION_MS}));session.removeItem(ATTEMPT_KEY)}
  function saveCredential(c){const previous=local.getItem(PASSWORD_KEY);try{local.setItem(PASSWORD_KEY,JSON.stringify(c));startSession(c)}catch(error){try{if(previous===null)local.removeItem(PASSWORD_KEY);else local.setItem(PASSWORD_KEY,previous)}catch{}throw Error('Não foi possível salvar o acesso neste navegador. Confira o armazenamento disponível.')}}
  function authenticated(){try{const c=credential(),s=JSON.parse(session.getItem(SESSION_KEY)||'null');return !!(c&&s&&s.credentialId===c.id&&s.expiresAt>clock())}catch{return false}}
  async function setup(password,confirmation){if(credential())throw Error('Já existe uma senha configurada.');validatePassword(password);if(password!==confirmation)throw Error('As senhas não conferem.');const salt=random();const c={version:1,id:random(),salt,iterations:ITERATIONS,hash:hex(await derive(password,salt))};if(credential())throw Error('Uma senha foi configurada em outra aba. Atualize a página.');saveCredential(c)}
  async function login(password){checkAttempts();const c=credential();if(!c)throw Error('Configure a senha no primeiro acesso.');if(typeof password!=='string'||password.length>1024)throw Error('Senha inválida.');const ok=await verify(password,c);if(credential()?.id!==c.id)throw Error('A senha foi alterada em outra aba. Tente novamente.');if(!ok){failure();throw Error('Senha incorreta.')}startSession(c)}
  async function changePassword(current,password,confirmation){if(!authenticated())throw Error('Entre novamente para alterar sua senha.');checkAttempts();const c=credential();if(!await verify(current,c)){failure();throw Error('A senha atual está incorreta.')}validatePassword(password);if(password!==confirmation)throw Error('As novas senhas não conferem.');const salt=random(),next={version:1,id:random(),salt,iterations:ITERATIONS,hash:hex(await derive(password,salt))};if(credential()?.id!==c.id)throw Error('A senha foi alterada em outra aba. Entre novamente.');saveCredential(next)}
  function logout(){session.removeItem(SESSION_KEY)}
  return {configured:()=>!!credential(),authenticated,setup,login,changePassword,logout,credentialKey:PASSWORD_KEY};
 }
 if(typeof module==='object'&&module.exports)module.exports={createEngine,ITERATIONS};else root.MarquesAuthEngine={createEngine};
})(typeof window!=='undefined'?window:globalThis);
