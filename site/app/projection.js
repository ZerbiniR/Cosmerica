'use strict';
(()=>{
// Shared reveal policy: only exact canonical edition/checkpoint pairs count.
function createPolicy(editions,profile={},options={}){
 const consent=options&&Object.hasOwn(options,'widerCosmere')&&options.widerCosmere===true;
 const known=new Map(),ambiguous=new Set(),encountered=new Set();
 for(const e of Array.isArray(editions)?editions:[]){
 if(!e||typeof e.id!=='string')continue;
 if(encountered.has(e.id)){ambiguous.add(e.id);continue;}encountered.add(e.id);
 if(!Array.isArray(e.checkpoints))continue;
 const checkpoints=new Map(),orders=new Set();let valid=true;
 for(const c of e.checkpoints){if(!c||typeof c.id!=='string'||!Number.isSafeInteger(c.order)||c.order<0||checkpoints.has(c.id)||orders.has(c.order)){valid=false;break;}checkpoints.set(c.id,c.order);orders.add(c.order);}
 if(valid&&orders.has(0))known.set(e.id,checkpoints);
 }
 for(const id of ambiguous)known.delete(id);
 const progress=new Map();
 if(profile&&typeof profile==='object'&&!Array.isArray(profile))for(const [id,checkpoints] of known){if(!Object.hasOwn(profile,id))continue;const cp=profile[id];if(typeof cp==='string'&&checkpoints.has(cp))progress.set(id,checkpoints.get(cp));}
 function allows(rule){
 if(!rule||!Array.isArray(rule.alternatives))return false;
 if(rule.mode==='public')return rule.alternatives.length===0;
 if(rule.mode==='wider-cosmere'&&!consent)return false;
 if(!['restricted','wider-cosmere'].includes(rule.mode)||!rule.alternatives.length)return false;
 return rule.alternatives.some(clause=>{
 if(!Array.isArray(clause)||!clause.length)return false;const used=new Set();
 return clause.every(x=>{if(!x||typeof x.editionId!=='string'||typeof x.checkpointId!=='string'||used.has(x.editionId))return false;used.add(x.editionId);const need=known.get(x.editionId)?.get(x.checkpointId),current=progress.get(x.editionId);return need!==undefined&&current!==undefined&&current>=need;});
 });
 }
 return Object.freeze({allows,seen:p=>allows(p?.reveal)});
}
function allowed(rule,profile,editions,options={}){return createPolicy(editions,profile,options).allows(rule);}

// Reviewed, edition-specific presentation adapter. Canonical facts remain unchanged.
const STATE_CONFIGS=Object.freeze([{"entityId":"character:elantris-raoden","editionId":"edition:elantris-2015","physicalStates":[{"id":"fallen","checkpointId":"checkpoint:elantris-2015-ch01","requiredFacts":["fact:elantris-raoden-condition-095","fact:elantris-raoden-appearance-094"],"label":"After the Shaod","description":"Confined in Elantris after the Shaod; grey hair and dark facial patches.","primaryAssetId":"asset:elantris-raoden-opening"},{"id":"appearance-unconfirmed","checkpointId":"checkpoint:elantris-2015-ch61","requiredFacts":["fact:elantris-history-restoration-358","fact:elantris-raoden-condition-095"],"label":"Appearance not yet confirmed","description":"Elantris has been restored. The portrait shows Raoden’s last documented appearance before the restoration.","primaryAssetId":null,"lastKnownAssetId":"asset:elantris-raoden-opening"},{"id":"radiant","checkpointId":"checkpoint:elantris-2015-ch63","requiredFacts":["fact:elantris-raoden-restored-portrait-113"],"label":"Radiant Elantrian","description":"Raoden is depicted with silver skin in the final chapter.","primaryAssetId":"asset:elantris-raoden-radiant"}],"roleStates":[{"id":"prince","checkpointId":"checkpoint:elantris-2015-ch01","requiredFacts":["fact:elantris-raoden-001"],"label":"Crown prince of Arelon"},{"id":"title-uncertain","checkpointId":"checkpoint:elantris-2015-ch43","requiredFacts":["fact:elantris-raoden-001","fact:elantris-history-iadon-death-342"],"label":null},{"id":"coronation","checkpointId":"checkpoint:elantris-2015-ch57","requiredFacts":["fact:elantris-history-raoden-coronation-352"],"label":"Coronation proceedings observed"},{"id":"ruler","checkpointId":"checkpoint:elantris-2015-end","requiredFacts":["fact:elantris-raoden-reign-114"],"label":"Ruler of Arelon"}],"portraitHistory":[{"id":"human","chronology":0,"checkpointId":"checkpoint:elantris-2015-ch01","requiredFacts":["fact:elantris-raoden-appearance-094"],"label":"Before the Shaod","assetId":"asset:elantris-raoden-human"},{"id":"fallen","chronology":1,"checkpointId":"checkpoint:elantris-2015-ch01","requiredFacts":["fact:elantris-raoden-condition-095","fact:elantris-raoden-appearance-094"],"label":"After the Shaod","assetId":"asset:elantris-raoden-opening"},{"id":"radiant","chronology":2,"checkpointId":"checkpoint:elantris-2015-ch63","requiredFacts":["fact:elantris-raoden-restored-portrait-113"],"label":"Radiant Elantrian","assetId":"asset:elantris-raoden-radiant"}]}]);
function applyEntityState(e,config,edition,policy,safeFacts,artById){
 const neutral=()=>{e.description='';e.role='';e.primaryArt=null;e.state=null;e.art=[];e.details=e.facts.filter(f=>['description','appearance','lore','background','history','geography','rank','language','culture','event-time'].includes(f.key));};
 const ranks=new Map(edition?.checkpoints?.map(c=>[c.id,c.order])??[]);
 const valid=rows=>Array.isArray(rows)&&rows.length>0&&rows.every(r=>r&&ranks.has(r.checkpointId)&&Array.isArray(r.requiredFacts)&&r.requiredFacts.length>0&&r.requiredFacts.every(id=>typeof id==='string'))&&new Set(rows.map(r=>r.id)).size===rows.length;
 const ordered=rows=>valid(rows)&&new Set(rows.map(r=>ranks.get(r.checkpointId))).size===rows.length;
 if(!edition||edition.id!==config.editionId||!ordered(config.physicalStates)||!ordered(config.roleStates)||!valid(config.portraitHistory)||new Set(config.portraitHistory.map(r=>r.chronology)).size!==config.portraitHistory.length){neutral();return;}
 const eligible=r=>policy.allows({mode:'restricted',alternatives:[[{editionId:config.editionId,checkpointId:r.checkpointId}]]})&&r.requiredFacts.every(id=>safeFacts.has(id));
 // Do not fall back to a superseded state when the latest boundary is reached but its evidence is missing.
 const current=rows=>{const latest=[...rows].sort((a,b)=>ranks.get(b.checkpointId)-ranks.get(a.checkpointId)).find(r=>policy.allows({mode:'restricted',alternatives:[[{editionId:config.editionId,checkpointId:r.checkpointId}]]}));return latest&&eligible(latest)?latest:null;};
 const physical=current(config.physicalStates),role=current(config.roleStates);
 const gallery=[];for(const state of [...config.portraitHistory].sort((a,b)=>a.chronology-b.chronology)){const a=artById.get(state.assetId);if(a&&eligible(state))gallery.push({id:state.assetId,art:{...a,stateLabel:state.label}});}
 e.art=gallery.map(x=>x.art);
 e.primaryArt=gallery.find(x=>x.id===(physical?.primaryAssetId??physical?.lastKnownAssetId))?.art??null;
 e.role=role?.label??'';
 e.description=physical?.description??'';
 e.state=physical?{label:physical.label,...(physical.lastKnownAssetId&&e.primaryArt?{lastKnown:true}:{})}:null;
 // Historical facts keep their original content; presentation distinguishes former identity and appearance.
 e.details=e.facts.filter(f=>['description','appearance','lore','background','history','geography','rank','language','culture','event-time'].includes(f.key)&&!(f.key==='description'&&f.value===e.description));
}
function primaryArt(e){return Object.hasOwn(e,'primaryArt')?e.primaryArt:e.art[0]??null;}

function project(data,profile={},options={}){
 const b=data.bundle,policy=createPolicy(b.editions,profile,options),seen=policy.seen,entities=new Map(b.entities.filter(e=>seen(e.label.provenance)).map(e=>[e.id,{id:e.id,type:e.type,name:e.label.text,aliases:e.aliases.filter(a=>seen(a.provenance)).map(a=>a.text),facts:[],links:[],art:[]}]));
 const safeFacts=new Map(),factsByEntity=new Map(),variantsByPrefix=new Map(),relationshipsBySource=new Map(),sourceMap=new Map(b.sources.map(s=>[s.id,s])),edges=[];
 const referenceList=ids=>[...new Set(ids)].map(id=>sourceMap.get(id)).filter(s=>s?.url&&s.url.startsWith("https://")).map(s=>({url:s.url,label:s.url.startsWith("https://coppermind.net/")?"Coppermind reference":s.url.startsWith("https://www.brandonsanderson.com/")?"Official reference":"External reference"})).filter((s,i,a)=>a.findIndex(x=>x.url===s.url)===i);
 const mapping=new Map(b.legacyMappings.map(m=>[m.module+"|"+m.collection+"|"+m.legacyKey,m.targetId]));
 const activeGroups=new Set(),visibleAssets=new Map(),stateArtwork=new Map();
 const add=(map,key,value)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(value);};
 const referenceKeys=new Set(['description','role','location-type','lore-category','office-title','glossary-definition','catalogue-category','ribbon-range']);
 for(const r of b.relationships)add(relationshipsBySource,r.fromId,r);
 for(const f of b.facts){if(!entities.has(f.entityId)||!seen(f.provenance))continue;const v=f.value;if(v.entityId&&!entities.has(v.entityId))continue;const value=v.entityId?entities.get(v.entityId).name:v.text??v.number??v.boolean;const safe={id:f.id,key:f.key,value,source:f};safeFacts.set(f.id,safe);add(factsByEntity,f.entityId,safe);if(f.id.includes('-glossary-'))for(let i=f.id.indexOf('-variant-');i>=0;i=f.id.indexOf('-variant-',i+9))add(variantsByPrefix,f.id.slice(0,i+9),safe);entities.get(f.entityId).facts.push({key:f.key,value});}
 const val=(e,k)=>e.facts.find(f=>f.key===k)?.value;
 const present=(e,keys)=>keys.map(k=>val(e,k)).find(v=>v!==undefined);
 for(const e of entities.values()){
   e.description=present(e,["description","volume-one-description","opening-description","glossary-definition","glossary-opening-definition"])??"";
   e.role=present(e,["role","volume-one-role","opening-role"])??"";
   e.group=val(e,"gallery-group");
   if(e.type==="character"&&e.group)activeGroups.add(e.group);
   e.references=referenceList((factsByEntity.get(e.id)??[]).filter(f=>referenceKeys.has(f.key)).flatMap(f=>f.source.provenance.sourceIds));
   // Private edition locators: only neutral, audited locator formats from already visible facts.
   const locators=[...new Set((factsByEntity.get(e.id)??[]).flatMap(f=>f.source.provenance.sourceIds))].map(id=>sourceMap.get(id)).filter(s=>s&&!s.url&&typeof s.citation==='string'&&/^(?:(?:Chapter \d+|Prologue|Epilogue), nonempty paragraph ordinal\(s\) [\d, ]+|Edition listing|Setting metadata)$/.test(s.locator??'')).map(s=>({citation:s.citation,locator:s.locator}));
   if(locators.length)e.privateReferences=locators;
   // Restrict rendering to reviewed presentation fields. Internal migration keys, source locators, raw rows and variant duplicates never reach the DOM.
   e.details=e.facts.filter(f=>["volume-one-rank","location-type","region","subtitle","catalogue-category","lore-category","office-title","sash-color","ribbon-range","minimum-ribbons","maximum-ribbons","maximum-unbounded","origin","aff","appearance","skills","rank","lore"].includes(f.key));
   // Expanded fields are already spoiler-filtered. Do not expose raw records or artwork metadata.
   if(/^[a-z-]+:elantris-/.test(e.id))e.details=e.facts.filter(f=>['description','appearance','lore','background','history','geography','rank','language','culture','event-time'].includes(f.key)&&!(f.key==='description'&&f.value===e.description));
 }
 const linkTypes=new Set(["within","setting","associated-person","associated-location","associated-group","representative","council-profession","catalogue-location","catalogue-glossary-link","glossary-related-term","gallery-group-association"]);
 const edgeIds=new Set(b.legacyMappings.filter(m=>m.collection==="edges").map(m=>m.targetId));
 for(const r of b.relationships){if(!seen(r.provenance)||!entities.has(r.fromId)||!entities.has(r.toId)||(!linkTypes.has(r.type)&&!edgeIds.has(r.id)&&r.id.startsWith("relationship:white-sand-")))continue;let type=r.type.replace(/-/g," "),description="";
 if(edgeIds.has(r.id)){const key=r.id.replace("relationship:","fact:");const label=safeFacts.get(key+"-type");if(!label)continue;type=label.value;description=safeFacts.get(key+"-description")?.value??"";edges.push({fromId:r.fromId,toId:r.toId,type,description});}
 for(const [from,to,direction] of [[r.fromId,r.toId,"outgoing"],[r.toId,r.fromId,"incoming"]]){const e=entities.get(from);if(!e.links.some(l=>l.targetId===to&&l.type===type&&l.description===description&&l.direction===direction))e.links.push({targetId:to,name:entities.get(to).name,type,description,direction});}
 }
 for(const a of b.assets){if(!seen(a.provenance)||!a.entityIds.length||!a.entityIds.every(id=>entities.has(id)))continue;
 if(!/^assets\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(a.path))continue;
 visibleAssets.set(a.id,a);
 // Legacy gallery rule: a group plate appears only if at least one member is visible.
 if(a.id.startsWith("asset:white-sand-maps-"))continue;
 if(a.id.startsWith("asset:white-sand-factions-")&&!a.entityIds.some(id=>activeGroups.has(entities.get(id).name)))continue;
 if(!/^assets\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(a.path))continue;
 for(const id of a.entityIds){const e=entities.get(id);const sourceIds=new Set(a.provenance.sourceIds);const matching=k=>(factsByEntity.get(id)??[]).find(f=>f.key===k&&f.source.provenance.sourceIds.some(s=>sourceIds.has(s)))?.value;
 const projected={path:a.path,title:matching("artwork-title")??e.name,caption:matching("artwork-caption")??(seen(a.caption.provenance)?a.caption.text:""),alt:e.name};e.art.push(projected);if(STATE_CONFIGS.some(c=>c.entityId===id)){if(!stateArtwork.has(id))stateArtwork.set(id,new Map());stateArtwork.get(id).set(a.id,projected);}}
 }
 // Preserve the previously approved historical city thumbnail; recovered plates extend its gallery without introducing a new narrative state.
 const city=entities.get('location:elantris-elantris-city');if(city){const order=['assets/elantris/environments/radiant-elantris.webp','assets/elantris/environments/fallen-elantris.webp','assets/elantris/environments/elantris-architectural-study.webp'];const rank=a=>{const i=order.indexOf(a.path);return i<0?order.length:i;};city.art.sort((a,b)=>rank(a)-rank(b));}
 for(const config of STATE_CONFIGS){const e=entities.get(config.entityId);if(e)applyEntityState(e,config,b.editions.find(ed=>ed.id===config.editionId),policy,safeFacts,stateArtwork.get(e.id)??new Map());}
 const map=mapping;
 const modules=data.modules.filter(m=>entities.has(m.workId)).map(m=>{
 const sections={};for(const [collection,keys] of Object.entries(m.order??{})){
 if(collection==="glossary"){sections[collection]=keys.flatMap(key=>{const id=map.get(m.module+"|glossary|"+key),e=entities.get(id),prefix="fact:"+m.module+"-glossary-"+key+"-";const get=k=>safeFacts.get(prefix+k)?.value;const term=get("term");if(!e||term===undefined)return [];const cat=get("opening-category")??get("category");const definition=get("definition")??get("volume-one-definition")??get("opening-definition")??"";const name=cat==="People"?e.name:term,variants=cat==="People"?e.aliases:(variantsByPrefix.get(prefix+'variant-')??[]).map(f=>f.value);
 const nav=[];for(let i=0;i<100;i++){const k=prefix+"nav-"+i,kind=safeFacts.get(k+"-kind"),label=safeFacts.get(k+"-label"),target=safeFacts.get(k+"-target");if(!kind||!label||!target)continue;const targetId=target.source.value.entityId;if(targetId&&entities.has(targetId))nav.push({kind:kind.value,label:entities.get(targetId).type==="character"?entities.get(targetId).name:label.value,targetId});else if(kind.value==="lore")nav.push({kind:"lore",label:label.value,category:target.value});}
 const related=[];for(const r of relationshipsBySource.get(id)??[]){if(!r.id.startsWith("relationship:"+m.module+"-glossary-related-"+key+"-")||!seen(r.provenance)||!entities.has(r.toId))continue;const rf=safeFacts.get(r.id.replace("relationship:","fact:")+"-label");if(rf)related.push({targetId:r.toId,label:entities.get(r.toId).type==="character"?entities.get(r.toId).name:rf.value});}
 const definitionFact=["definition","volume-one-definition","opening-definition"].map(k=>safeFacts.get(prefix+k)).find(Boolean);
 const references=cat==="People"&&!safeFacts.has(prefix+"definition")?[]:referenceList(definitionFact?.source.provenance.sourceIds??[]);
 return [{id,name,category:cat,definition,variants,nav,related,references}];});}
 else sections[collection]=keys.map(k=>map.get(m.module+"|"+collection+"|"+k)).filter(id=>entities.has(id));
 }
 // New modules may reference canonical IDs directly, without a legacy extraction adapter.
 for(const [key,ids] of Object.entries(m.entitySections??{})){
 if(!/^[a-z][a-z0-9-]*$/.test(key)||key==='glossary'||Object.hasOwn(sections,key)||!Array.isArray(ids))continue;
 sections[key]=[...new Set(ids.filter(item=>item&&typeof item==='object'&&typeof item.entityId==='string'&&entities.has(item.entityId)&&seen(item.provenance)).map(item=>item.entityId))];
 }
 // Derive generic adapters from gated canonical memberships only, never raw module labels or ungated relationships.
 const canonicalModule=m.module!=='white-sand'&&!!m.entitySections&&Array.isArray(m.template?.sections);
 let genericEdges=[];
 if(canonicalModule){
   const members=new Set(Object.values(sections).flat().filter(id=>typeof id==='string'&&entities.has(id)));
   genericEdges=[...members].flatMap(id=>entities.get(id).links.filter(l=>l.direction==='outgoing'&&members.has(l.targetId)).map(l=>({fromId:id,toId:l.targetId,type:l.type,description:l.description})));
   if(Object.hasOwn(sections,'terms')){
     const aons=m.module==='elantris'?sections.terms.filter(id=>entities.get(id).type==='concept'&&/^Aon [A-Z][a-z]+$/.test(entities.get(id).name)):[];
     if(aons.length)sections.aons=aons;
     const aonSet=new Set(aons);
     sections.glossary=sections.terms.map(id=>entities.get(id)).filter(e=>e.description).map(e=>({id:e.id,name:e.name,category:aonSet.has(e.id)?'Aons':'Terms & concepts',definition:e.description,variants:e.aliases,nav:[],related:e.links.filter(l=>members.has(l.targetId)).map(l=>({targetId:l.targetId,label:l.name})),references:e.references}));
   }
   if(genericEdges.length)sections.graph=[...new Set(genericEdges.flatMap(e=>[e.fromId,e.toId]))];
 }
 if(m.module==='white-sand'){sections.groups=(sections.groups??[]).filter(id=>activeGroups.has(entities.get(id).name));sections.graph=sections.characters??[];}
 // Static visual layers may depict all mapped places. Hide a layer if any required place is hidden.
 const atlasReady=m.module==='white-sand'&&m.atlas&&entities.has('world:taldain')&&entities.has('location:taldain-dayside')&&m.atlas.points.every(([key])=>entities.has(map.get(m.module+"|places|"+key)));
 const mapAsset=visibleAssets.get('asset:white-sand-maps-original-dayside');
 const atlas=atlasReady?{svg:m.atlas.svg,bounds:m.atlas.bounds,reference:mapAsset?.path===m.atlas.reference?mapAsset.path:null,points:m.atlas.points.flatMap(([key,x,y])=>{const id=map.get(m.module+"|places|"+key),e=entities.get(id);return e?[{key,id,x,y,name:e.name,kind:key==="nortallon"?"region":(["Capital","Port","City","Settlement"].includes(val(e,"location-type"))?"city":val(e,"location-type")==="Nation"?"region":"terrain")}]:[];})}:null;
 const mapViews={};
 const glossaryHints=Object.fromEntries((sections.glossary??[]).map(g=>[g.name,[...new Set(entities.get(g.id).facts.filter(f=>f.key==='legacy-search-hint'&&typeof f.value==='string').map(f=>f.value))]]));
 const groupMeta=Object.fromEntries((sections.groups??[]).map(id=>entities.get(id).name).flatMap(name=>{const color=m.groupMeta?.[name]?.color;return /^#[0-9a-f]{6}$/i.test(color??'')?[[name,{color}]]:[];}));
 const rankColors=Object.fromEntries((m.order?.ranks??[]).map((k,i)=>[map.get(m.module+"|ranks|"+k),m.rankColors?.[i]]).filter(([id,color])=>entities.has(id)&&/^#[0-9a-f]{6}$/i.test(color??"")));
 const placeKeys=Object.fromEntries((m.order?.places??[]).flatMap(key=>{const id=map.get(m.module+"|places|"+key);return entities.has(id)?[[key,id]]:[];}));
 return {workId:m.workId,module:m.module,template:m.template,sections,atlas,mapViews,placeKeys,rankColors,groupMeta,glossaryHints,edges:canonicalModule?genericEdges:edges.filter(e=>(sections.graph??[]).includes(e.fromId)&&(sections.graph??[]).includes(e.toId))};});
 return {entities,modules,works:data.works.filter(w=>entities.has(w.id)),editions:b.editions.filter(e=>entities.has(e.workId)).map(e=>({id:e.id,workId:e.workId,label:e.label,checkpoints:e.checkpoints.map(c=>({id:c.id,order:c.order,label:c.label}))}))};
}
window.CosmericaProjection=Object.freeze({project,allowed,createPolicy,primaryArt});
})();
