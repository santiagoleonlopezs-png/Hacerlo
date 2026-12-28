const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{JSDOM}=require('jsdom');
const token='a'.repeat(64),url='https://app.hacerlofc.com/recurso.html#'+token;
const wait=()=>new Promise(resolve=>setTimeout(resolve,10));
(async()=>{
 const dom=new JSDOM('<main id="resource-root"></main>',{runScripts:'dangerously',url}),w=dom.window,d=w.document,requests=[];
 w.AbortSignal.timeout=()=>undefined;
 w.fetch=async(_,opts)=>{const b=JSON.parse(opts.body);requests.push(b);
 const response=b.action==='open'?{revision:'rev',resource:{kind:'capsuleQuiz',title:'<img src=x>',summary:'Objetivo',sections:[{heading:'Bloque',body:'<script>mal</script>'}],questions:[{question:'¿Qué haces?',options:['A','B']}]}}:b.action==='answer'?{correct:true,feedback:'<img src=x>Correcto'}:{completed:true};return {ok:true,json:async()=>response};};
 const script=d.createElement('script');script.textContent=fs.readFileSync('src/modules/implementacion/recurso-publico.js','utf8');d.body.append(script);await wait();
 assert.equal(d.querySelector('h1').textContent,'<img src=x>');assert.equal(d.querySelector('img'),null);assert.equal(d.querySelector('.hr-block p').textContent,'<script>mal</script>');
 d.querySelector('#resource-complete').click();assert.match(d.querySelector('#resource-status').textContent,/Responde/);
 d.querySelector('input[type=radio]').checked=true;d.querySelector('form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await wait();assert.match(d.querySelector('.hr-feedback').textContent,/Correcto/);assert.equal(d.querySelector('img'),null);
 d.querySelector('#resource-complete').click();await wait();assert.match(d.querySelector('#resource-status').textContent,/registrada/);assert.deepEqual(requests.map(r=>r.action),['open','answer','complete']);w.close();
 // Administrator: publish only after consent and confirmed save, reuse URL and preserve sharing channel dialog.
 const r={id:'r1',updatedAt:'rev',kind:'guide',content:{title:'Guía'}},x={_cloudId:'cloud',temporary:false},row={action:{id:'a',contentStudioV1:[r]},open:false},s={id:'r1',ref:'a',key:'key',dirty:false,busy:false};
 const calls=[],shares=[];let approved=false,synced=true,active=false;
 const ctx={console,csUI:s,csVideoJob:null,current:()=>x,csGet:()=>s,csKey:()=>s.key,csRow:()=>row,csResources:a=>a.contentStudioV1,csEsc:v=>String(v??''),csRefresh:()=>{},document:{querySelector:()=>null},confirm:()=>approved,confirmCloudSave:async()=>({ok:synced}),acShareOpen:data=>shares.push(data)};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('src/modules/implementacion/recurso-enlace.js','utf8'),ctx);
 ctx.csLinkRequest=async b=>{calls.push(b.action);if(b.action==='publish'){assert.equal(b.revision,'rev');active=true;}if(b.action==='revoke')active=false;return active?{active:true,revision:'rev',url,stats:{opens:2,completed:1}}:{active:false};};
 await ctx.csShareLink();assert.deepEqual(calls,['status']);assert.equal(shares.length,0);
 approved=true;await ctx.csShareLink();assert.deepEqual(calls,['status','status','publish']);assert.match(shares[0].body,/#a{64}$/);
 await ctx.csShareLink();assert.equal(calls.at(-1),'status');assert.equal(calls.filter(c=>c==='publish').length,1);assert.match(ctx.csResourceLinkHTML(s),/2 aperturas/);
 await ctx.csRevokeLink();assert.equal(calls.at(-1),'revoke');assert.equal(s.resourceLinkInfo.active,false);
 synced=false;await ctx.csShareLink();assert.equal(calls.at(-1),'revoke');assert.match(s.resourceLinkNotice,/guardado/);
 console.log('P2 DOM: acceso independiente, escape HTML, pregunta, confirmación, publicación, reuso y revocación del enlace OK.');
})().catch(e=>{console.error(e);process.exitCode=1;});
