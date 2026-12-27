const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={csToken:a=>a.id};
vm.createContext(ctx);
for(const p of ['src/core/personas-audiencias.js','src/modules/implementacion/centro-dashboard.js'])vm.runInContext(fs.readFileSync(p,'utf8'),ctx);
const calc=vm.runInContext('activationDashboard.summarize',ctx);
const x={audiencePeople:[{id:'1',code:'ab',audienceId:'a'},{id:'2',audienceId:'b'}],audienceGroupsV1:[{id:'g',personIds:['1','2']}],actions:[{id:'l',dimension:'Aprendizaje'}]};
const date='2025-01-15',mail={contact_ids:['1'],recipient_count:1,delivered_count:1,accepted_count:1,status:'sent',submitted_at:date,kind:'reconocimiento'};
const data={mail:[mail,mail,{...mail,status:'failed'},{...mail,status:'scheduled',scheduled_for:'2099-01-01'}],
 sessions:[{kind:'session',data:{date,key:'l',attendance:true,marks:{1:'yes',2:'no',3:'yes'}}}],
 routes:[{id:'route',definition:{identityMode:'code',passing:60},published_at:date,rows:[{participant:'AB',started_at:date,finished_at:date,answers:[true,false].map(correct=>({kind:'quiz',correct}))}]}]};
const m=calc(x,data);
assert.equal(m.cards[0][1],4);assert.equal(m.cards[1][1],1);assert.equal(m.cards[2][1],'50 %');assert.equal(m.cards[3][1],'50 %');
assert.equal(m.comm[4][1],2);assert.equal(m.learn[3][1],0);
assert.equal(m.months.get('2025-01').join(','),'2,2');
assert.equal(calc(x,data,{group:'g'}).learn[0][1],2);
assert.equal(calc(x,data,{group:'g',audience:'a'}).cards[2][1],'100 %');
assert.equal(calc(x,data,{audience:'b'}).comm[0][1],0);
assert.equal(calc(x,data,{from:'2025-02-01'}).events.length,0);
assert.equal(calc(x,{}).cards[0][1],null);
data.routes[0].rows[0].answers=[];
assert.equal(calc(x,data).cards[3][1],null);
console.log('Centro: segmentación, fechas, alcance único y evaluaciones OK');
