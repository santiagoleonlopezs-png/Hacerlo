function audPersonAudienceIds(person) {
 const ids = [person?.audienceId, ...(person?.additionalAudienceIds || [])];
 return [...new Set(ids.filter(Boolean).map(String))];
}
function audPersonAudienceLabel(x, person) {
 const ids = audPersonAudienceIds(person);
 return (x.audiences || []).filter(a => ids.includes(String(a.id))).map(a => a.name).join(', ') || 'Sin audiencia';
}

// Grupos de audiencia: segmentación adicional, nunca modifica la audiencia de una persona.
function audGroups(x){return Array.isArray(x?.audienceGroupsV1)?x.audienceGroupsV1:[];}
function audGroupIds(record){return [...new Set((Array.isArray(record?.audienceGroupIds)?record.audienceGroupIds:[]).filter(Boolean).map(String))];}
function audGroupMembers(x,group){
 if(!group)return [];
 const members=new Set((Array.isArray(group.personIds)?group.personIds:[]).map(String));
 const parent=String(group.audienceId||'');
 return (x.audiencePeople||[]).filter(p=>members.has(String(p.id))&&(!parent||audPersonAudienceIds(p).includes(parent)));
}
function audGroupScope(x,ids){
 const chosen=audGroups(x).filter(g=>ids.includes(String(g.id))),valid=new Set((x.audiences||[]).map(a=>String(a.id)));
 return [...new Set(chosen.flatMap(g=>(g.audienceId?[g.audienceId]:audGroupMembers(x,g).flatMap(audPersonAudienceIds)).filter(Boolean).map(String)))].filter(id=>valid.has(id));
}
function audGroupPeople(x,ids){
 const people=new Map();
 audGroups(x).filter(g=>ids.includes(String(g.id))).forEach(g=>audGroupMembers(x,g).forEach(p=>people.set(String(p.id),p)));
 return [...people.values()];
}
function audGroupNames(x,ids){
 return ids.map(id=>audGroups(x).find(g=>String(g.id)===id)?.name||'Grupo no disponible');
}
function audGroupValid(x,ids){return ids.length>0&&ids.every(id=>audGroups(x).some(g=>String(g.id)===id&&(!g.audienceId||(x.audiences||[]).some(a=>String(a.id)===String(g.audienceId)))))&&audGroupScope(x,ids).length>0;}
function audGroupLabel(x,g){return g.name+' · '+(g.audienceId?(x.audiences||[]).find(a=>String(a.id)===String(g.audienceId))?.name||'Audiencia no disponible':'Interaudiencias');}
function audGroupChangeMembers(x,id,personIds,remove=false){
 const g=audGroups(x).find(g=>String(g.id)===String(id));if(!g)throw Error('El grupo ya no está disponible.');
 const selected=new Set(personIds.map(String)),eligible=(x.audiencePeople||[]).filter(p=>selected.has(String(p.id))&&(!g.audienceId||audPersonAudienceIds(p).includes(String(g.audienceId))));
 if(!remove&&eligible.length!==selected.size)throw Error('Hay personas seleccionadas que no pertenecen a la audiencia de este grupo. Ajusta la selección o crea un grupo interaudiencias.');
 const members=new Set((g.personIds||[]).map(String));
 if(remove)selected.forEach(id=>members.delete(id));else eligible.forEach(p=>members.add(String(p.id)));
 g.personIds=[...members];return g;
}


// Celulares de contacto: formato internacional, sin inferir otro país.
// Conserva vacío como vacío y devuelve null si el dato no es válido.
function audContactPhone(value){
 const raw=String(value??'').trim();if(!raw)return '';
 if(!/^\+?[\d\s().-]+$/.test(raw))return null;
 const digits=raw.replace(/\D/g,'');
 if(!raw.startsWith('+')&&/^3\d{9}$/.test(digits))return '57'+digits;
 if(!raw.startsWith('+')&&/^573\d{9}$/.test(digits))return digits;
 return raw.startsWith('+')&&/^[1-9]\d{7,14}$/.test(digits)?digits:null;
}
