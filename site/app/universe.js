'use strict';
(()=>{
const categories=[{"id":"worlds","label":"Worlds","types":["world"]},{"id":"locations","label":"Locations","types":["location"]},{"id":"characters","label":"Characters","types":["character"]},{"id":"factions","label":"Factions","types":["faction"]},{"id":"cultures","label":"Cultures","types":["culture"]},{"id":"magic","label":"Magic systems","types":["magic-system"]},{"id":"creatures","label":"Creatures","types":["creature"]},{"id":"flora","label":"Flora","types":["flora"]},{"id":"artifacts","label":"Artifacts","types":["artifact"]},{"id":"chronology","label":"Chronology","types":["event"]},{"id":"concepts","label":"Concepts","types":["concept"]},{"id":"literature","label":"Literary works & series","types":["work","series"]}];
function parseRoute(hash){
 const parts=String(hash??"").replace(/^#/,"").split("/");
 if(parts.length===1&&parts[0]==="explore")return {route:"search"};
 if(parts.length===1&&["library","universe","companion","search","reading-journey"].includes(parts[0]))return {route:parts[0]};
 if(parts.length===3&&parts[0]==="glossary"&&/^work:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(parts[1])&&/^[a-z][a-z0-9-]*:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(parts[2]))return {route:"glossary",workId:parts[1],id:parts[2]};
 if(parts.length===2&&parts[0]==="companion"&&/^work:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(parts[1]))return {route:"companion",workId:parts[1]};
 if(parts.length===2&&parts[0]==="universe"&&categories.some(c=>c.id===parts[1]))return {route:"universe",category:parts[1]};
 if(parts.length===2&&parts[0]==="entity"&&/^[a-z][a-z0-9-]*:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(parts[1]))return {route:"entity",id:parts[1]};
 return parts[0]==="glossary"?{route:"glossary"}:parts[0]==="companion"?{route:"companion",invalid:true}:{route:parts[0]==="entity"?"entity":"library"};
}
function browse(model){
 const compare=(a,b)=>a.name.localeCompare(b.name,"en")||a.id.localeCompare(b.id,"en");
 return categories.map(c=>({...c,entries:[...model.entities.values()].filter(e=>c.types.includes(e.type)).sort(compare)}));
}
function entityPage(model,id){
 const e=model.entities.get(id);if(!e)return null;
 const category=categories.find(c=>c.types.includes(e.type));
 const groups=new Map();
 for(const l of e.links){const target=model.entities.get(l.targetId);if(!target)continue;const c=categories.find(c=>c.types.includes(target.type));if(!c)continue;if(!groups.has(c.id))groups.set(c.id,{id:c.id,label:c.label,entries:[]});groups.get(c.id).entries.push({targetId:target.id,name:target.name,type:l.type,description:l.description,direction:l.direction});}
 const companions=model.modules.filter(m=>m.workId===id||Object.entries(m.sections).some(([k,entries])=>k!=="glossary"&&entries.includes(id))||m.sections.glossary?.some(g=>g.id===id)).map(m=>({id:m.workId,name:model.entities.get(m.workId)?.name})).filter(w=>w.name);
 return {entity:e,category,related:categories.flatMap(c=>groups.has(c.id)?[groups.get(c.id)]:[]),companions};
}
window.CosmericaUniverse=Object.freeze({parseRoute,browse,entityPage});
})();
