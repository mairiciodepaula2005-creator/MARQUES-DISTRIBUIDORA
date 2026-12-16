const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const folder=__dirname,nodes={},listeners={},loaded=[];
function storage(){const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}}
let context;
function element(tag='div'){return {tagName:tag.toUpperCase(),value:'',innerHTML:'',textContent:'',hidden:false,type:'',style:{},dataset:{},options:[{}],fields:{},classList:{add(){},remove(){},toggle(){return true}},setAttribute(){},focus(){},close(){},showModal(){},reset(){this.fields={};for(const key of ['accessPassword','accessConfirm'])if(nodes[key])nodes[key].value=''},querySelector(){return element('button')},prepend(){},appendChild(node){if(node.id)nodes[node.id]=node;if(node.tagName==='SCRIPT'){loaded.push(node.src);queueMicrotask(()=>{try{vm.runInContext(fs.readFileSync(path.join(folder,node.src.split('?')[0]),'utf8'),context);node.onload()}catch(error){console.error(error);node.onerror()}})}}}}
const document={readyState:'complete',hidden:false,documentElement:{dataset:{authState:'locked'}},body:element('body'),getElementById(id){if(id==='logoutSystem'&&!nodes[id])return null;if(!nodes[id]){nodes[id]=element();if(id==='product')nodes[id].value='0';if(id==='qty')nodes[id].value='1'}return nodes[id]},createElement:element,querySelector(selector){if(selector==='.top-right')return document.getElementById('topRight');return element()},querySelectorAll(){return []},addEventListener(){}};
const sandbox={console,Date,Intl,URL,TextEncoder,Uint8Array,crypto:webcrypto,document,localStorage:storage(),sessionStorage:storage(),setInterval(){},setTimeout(){},scrollTo(){},addEventListener(type,listener){(listeners[type]||=[]).push(listener)},dispatchEvent(event){for(const listener of listeners[event.type]||[])listener(event)},CustomEvent:class{constructor(type){this.type=type}},FormData:class{constructor(form){return new Map(Object.entries(form.fields))}},confirm(){return true}};
sandbox.window=sandbox;context=vm.createContext(sandbox);
async function main(){
 for(const file of ['acesso-engine.js','acesso-local.js'])vm.runInContext(fs.readFileSync(path.join(folder,file),'utf8'),context);
 assert.equal(loaded.length,0);assert.equal(document.documentElement.dataset.authState,'locked');
 document.getElementById('accessPassword').value='Senha ficticia teste 2026!';document.getElementById('accessConfirm').value='Senha ficticia teste 2026!';
 await document.getElementById('accessForm').onsubmit.call(document.getElementById('accessForm'),{preventDefault(){}});
 assert.equal(document.documentElement.dataset.authState,'open');assert.equal(loaded.length,4);assert.equal(document.getElementById('accessScreen').hidden,true);
 vm.runInContext("go('Configurações')",context);assert.ok(document.getElementById('view').innerHTML.includes('changeAccessPassword'));
 const form=document.getElementById('changeAccessPassword');form.fields={currentPassword:'Senha ficticia teste 2026!',newPassword:'Nova senha ficticia teste 2026!',confirmPassword:'Nova senha ficticia teste 2026!'};
 await vm.runInContext('changeLocalAccessPassword',context)({preventDefault(){},target:form});
 assert.equal(document.getElementById('passwordChangeSuccess').hidden,false);assert.equal(sandbox.MarquesAccess.isAuthenticated(),true);
 sandbox.MarquesAccess.logout();assert.equal(document.documentElement.dataset.authState,'locked');
 document.getElementById('accessPassword').value='Senha ficticia teste 2026!';
 await document.getElementById('accessForm').onsubmit.call(document.getElementById('accessForm'),{preventDefault(){}});
 assert.equal(document.documentElement.dataset.authState,'locked');assert.ok(document.getElementById('accessError').textContent.includes('incorreta'));
 document.getElementById('accessPassword').value='Nova senha ficticia teste 2026!';
 await document.getElementById('accessForm').onsubmit.call(document.getElementById('accessForm'),{preventDefault(){}});
 assert.equal(document.documentElement.dataset.authState,'open');assert.equal(loaded.length,4);
 assert.ok(!vm.runInContext('JSON.stringify(db)',context).includes('senha ficticia'));
 console.log('OK aplicação só carrega após entrada, Configurações troca senha, logout oculta painel, senha antiga falha e nova entra.');
 console.log('Integração validada em DOM simulado; nenhum dado ou senha real foi alterado.');
}
main().catch(error=>{console.error(error);process.exitCode=1});
