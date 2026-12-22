const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8'),ctx=vm.createContext({encodeURIComponent});
vm.runInContext(read('src/modules/implementacion/compartir-activacion.js'),ctx);
const title='Cambio & aprendizaje',body='¡Hola!\nAcción #1 + revisión.';
for(const provider of ['whatsapp','gmail','outlook']){
 const result=ctx.acShareTarget(provider,title,body),url=new URL(result.url);
 assert.equal(result.copy,false);
 if(provider==='whatsapp')assert.equal(url.searchParams.get('text'),title+'\n\n'+body);
 else{assert.equal(url.searchParams.get(provider==='gmail'?'su':'subject'),title);assert.equal(url.searchParams.get('body'),body);}
}
assert.equal(ctx.acShareTarget('teams',title,body).url,'https://teams.microsoft.com/');
assert.equal(ctx.acShareTarget('teams',title,body).copy,true);
assert.equal(ctx.acShareTarget('gmail',title,'á'.repeat(5000)).copy,true);
assert.equal(ctx.acShareTarget('unknown',title,body),null);
for(const phone of ['300 123 4567','+57 300 123 4567','573001234567']){
 const target=ctx.acShareTarget('whatsapp',title,body,phone);
 assert.equal(new URL(target.url).pathname,'/573001234567');
 assert.equal(new URL(target.url).searchParams.get('text'),title+'\n\n'+body);
}
assert.equal(ctx.acSharePhone('+1 (202) 555-0100'),'12025550100');
assert.equal(ctx.acSharePhone('300'),null);
assert.equal(ctx.acSharePhone('https://evil.com/3'),null);
assert.equal(ctx.acShareTarget('whatsapp',title,body,'nope'),null);
assert.equal(ctx.acShareTarget('whatsapp',title,'á'.repeat(5000),'3001234567').url,'https://wa.me/573001234567');
assert.match(ctx.acIntegrationsHTML(),/Modo de prueba/);
assert.match(ctx.acIntegrationsHTML(),/producción aún no están conectadas/);
assert.match(read('src/modules/implementacion/compartir-activacion.js'),/hacerlo-whatsapp-test/);
const base='src/modules/implementacion/';
for(const [path,handler] of [['centro-activacion.js','cacShareDraft'],['movilizacion-estudio.js','mobShareForm'],['estudio-contenidos.js','csShareResource'],['practica-enlaces.js','hlaLinksShare']]){
 const code=read(base+path);assert.match(code,new RegExp('onclick="'+handler+'\\('));assert.match(code,/acShareOpen\(/);
}
assert.match(read(base+'laboratorio-adaptativo.js'),/onclick="hlaLinksOpen\(/);
assert.match(read(base+'practica-enlaces.js'),/Abre este enlace: '\+l.url/);
assert.match(read(base+'estudio-media.js'),/csRememberExport\(s,d,blob,name\)/);
assert.match(read(base+'estudio-contenidos.js'),/csRememberExport\(s,d,b,name\)/);
assert.match(read('index.html'),/compartir-activacion\.js/);
console.log('Compartir activación: canales, codificación, mensajes largos, archivos e integración OK');
