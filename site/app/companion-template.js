'use strict';
(()=>{
const defaults={characters:'Characters',groups:'Factions & groups',places:'World & locations',lore:'Lore',ranks:'Ranks',professions:'Professions',specimens:'Bestiary & artifacts',glossary:'Glossary',graph:'Relationships',events:'Chronology',magic:'Magic systems',cultures:'Cultures',artifacts:'Artifacts'};
const presets={
 'white-sand':{theme:'taldain',description:'Explore the migrated entries at your selected reading checkpoint.',sections:Object.keys(defaults).slice(0,9).map(key=>({key,label:defaults[key],renderer:({places:'white-sand-atlas',graph:'network',glossary:'glossary',ranks:'ribbon-ranks'})[key]??'cards'}))}
};
function configuration(m){
 const preset=presets[m.module],custom=Array.isArray(m.template?.sections)?m.template.sections:null;
 const requested=preset?.sections??custom??Object.keys(m.sections).map(key=>({key,label:defaults[key]??key.replace(/-/g,' '),renderer:key==='glossary'?'glossary':'cards'}));
 const available=preset?requested:[...requested.filter(s=>s&&typeof s.key==='string'&&(s.key!=='terms'||!Object.hasOwn(m.sections,'glossary'))).map(s=>s.key==='places'?{...s,renderer:'geography-directory'}:s.key==='graph'?{...s,renderer:'directed-network'}:s),...(Object.hasOwn(m.sections,'glossary')&&!requested.some(s=>s?.key==='glossary')?[{key:'glossary',label:'Glossary',renderer:'glossary'}]:[]),...(Object.hasOwn(m.sections,'graph')&&!requested.some(s=>s?.key==='graph')?[{key:'graph',label:'Relationships',renderer:'directed-network'}]:[])];
 if(m.module==='elantris'&&m.sections.aons?.length&&!available.some(s=>s.key==='aons'))available.splice(Math.max(0,available.findIndex(s=>s.key==='magic')+1),0,{key:'aons',label:'Aon encyclopedia',renderer:'cards'});
 const seen=new Set(),sections=[];
 for(const s of available){if(!s||typeof s.key!=='string'||!Object.hasOwn(m.sections,s.key)||seen.has(s.key))continue;seen.add(s.key);const supported=preset?new Set(['cards','white-sand-atlas','network','glossary','ribbon-ranks']):new Set(['cards','glossary','geography-directory','directed-network']);let renderer=supported.has(s.renderer)?s.renderer:'cards';if(s.key==='glossary')renderer='glossary';else if(renderer==='glossary')renderer='cards';if(m.module==='elantris'&&s.key==='lore')renderer='relative-timeline';sections.push({key:s.key,label:typeof s.label==='string'&&s.label.trim()?s.label:defaults[s.key]??s.key,renderer});}
 return {theme:preset?.theme??(m.module==='elantris'?'sel':'default'),description:preset?.description??(m.module==='elantris'?'Explore the people, places, magic and history documented at your reading checkpoint.':'Explore entries available at your selected reading checkpoint.'),sections};
}
function resolve(model,workId,invalid=false){if(invalid)return null;const m=workId===undefined?model.modules[0]:model.modules.find(x=>x.workId===workId);if(!m||!model.entities.has(m.workId))return null;const config=configuration(m);return {module:m,config};}
function selectSection(config,requested){return config.sections.find(s=>s.key===requested)??config.sections[0]??null;}
function companionHref(workId){return '#companion/'+workId;}
function editionsFor(model,workId){return model.editions.filter(e=>!workId||e.workId===workId);}
// C07.9g.4c: exact legacy fact-presentation adapter, projected inputs only.
const narrativeFields=[['description','Additional details'],['appearance','Appearance'],['background','Background'],['rank','Rank and office'],['geography','Geography'],['history','History'],['event-time','Event timing'],['culture','Culture'],['language','Language'],['lore','Knowledge and lore']];
function factPresentation(e){
 if(!/^[a-z-]+:elantris-/.test(e.id))return {kind:'fields',rows:e.details.map(f=>({label:f.key.replace(/-/g,' '),value:String(f.value)}))};
 // Preserve accepted state-aware historical placement, exact order and
 // per-group value deduplication. No new unknown-field or reveal policy.
 const details=Object.hasOwn(e,'primaryArt')?e.details.map(f=>['description','appearance'].includes(f.key)?{...f,key:'history'}:f):e.details;
 return {kind:'groups',rows:narrativeFields.map(([key,label])=>({label,values:[...new Set(details.filter(f=>f.key===key).map(f=>String(f.value)))]})).filter(g=>g.values.length)};
}
window.CosmericaCompanion=Object.freeze({configuration,resolve,selectSection,companionHref,editionsFor,factPresentation});
})();
