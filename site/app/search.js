'use strict';
(()=>{
// The index accepts a reader-facing projection, never a canonical bundle.
const norm=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
const uniq=xs=>[...new Set(xs.filter(x=>typeof x==='string'&&x.trim()))];
const splitTokens=s=>s.split(' ').filter(Boolean);
const compare=(a,b)=>a<b?-1:a>b?1:0;
const href=id=>'#entity/'+id;
const clip=s=>s.length>180?s.slice(0,177).trimEnd()+'…':s;
function distance(a,b){
 if(Math.abs(a.length-b.length)>2)return Infinity;
 let row=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next;}
 return row[b.length];
}
function buildIndex(model){
 const entities=model.entities,worksByEntity=new Map(),docs=[];
 const addWork=(id,workId)=>{if(!entities.has(id)||!entities.has(workId))return;if(!worksByEntity.has(id))worksByEntity.set(id,new Set());worksByEntity.get(id).add(workId);};
 for(const w of model.works)addWork(w.id,w.id);
 for(const m of model.modules){addWork(m.workId,m.workId);for(const [key,items] of Object.entries(m.sections))for(const item of items)addWork(key==='glossary'?item.id:item,m.workId);}
 const workIds=id=>[...(worksByEntity.get(id)??[])].sort(compare);
 function add(d){
  const names=uniq([d.title,...d.aliases]),body=uniq(d.body),normNames=names.map(norm),normBody=body.map(norm);
  docs.push({...d,aliases:uniq(d.aliases),body,names,normNames,normBody,sortTitle:norm(d.title),nameTokens:uniq(normNames.flatMap(splitTokens)),bodyTokens:uniq(normBody.flatMap(splitTokens))});
 }
 for(const e of entities.values()){
  const keywords=e.facts.filter(f=>f.key==='legacy-search-keyword'&&typeof f.value==='string').map(f=>f.value);
  add({kind:'entity',key:JSON.stringify(['entity',e.id]),targetId:e.id,href:href(e.id),type:e.type,title:e.name,aliases:e.aliases,workIds:workIds(e.id),description:e.description||e.role||'',body:[e.role,e.description,e.group,e.state?.label,...e.details.map(f=>Object.hasOwn(e,'primaryArt')&&['description','appearance'].includes(f.key)?'Historical information: '+String(f.value):String(f.value)),...keywords,...e.art.flatMap(a=>[a.title,a.caption,a.stateLabel])]});
 }
 for(const m of model.modules){if(!entities.has(m.workId))continue;
  for(const g of m.sections.glossary??[]){if(!entities.has(g.id))continue;
   add({kind:'glossary',key:JSON.stringify(['glossary',m.workId,g.id,g.name]),targetId:g.id,href:href(g.id),type:'glossary',title:g.name,aliases:g.variants,workIds:[m.workId],description:g.definition,body:[g.category,g.definition]});
  }
 }
 const seen=new Set();
 for(const e of entities.values())for(const l of e.links){
  const target=entities.get(l.targetId);if(!target||l.direction!=='outgoing')continue;
  const key=JSON.stringify(['relationship',e.id,target.id,l.type,l.description??'']);if(seen.has(key))continue;seen.add(key);
  add({kind:'relationship',key,targetId:e.id,relatedId:target.id,href:href(e.id),type:'relationship',title:e.name+' — '+target.name,aliases:[],workIds:workIds(e.id).filter(w=>workIds(target.id).includes(w)),description:l.description||l.type,body:[l.type,l.description]});
 }
 // No raw fact keys, source URLs, asset paths, legacy mappings or hidden counts are searchable.
 const unique=new Map(docs.map(d=>[d.key,d]));
 return [...unique.values()].sort((a,b)=>compare(a.sortTitle,b.sortTitle)||compare(a.key,b.key));
}
function eligible(d,options){
 return (!options.kind||d.kind===options.kind)&&(!options.type||d.type===options.type)&&(!options.workId||d.workIds.includes(options.workId));
}
function score(d,q,words,fuzzy){
 if(d.normNames[0]===q)return 1000;
 if(d.normNames.slice(1).includes(q))return 950;
 if(d.normNames.some(n=>n.startsWith(q)))return 850;
 if(d.normNames.some(n=>n.includes(q)))return 750;
 const match=(w,ts)=>ts.some(t=>t===w||w.length>=2&&t.startsWith(w));
 if(words.every(w=>match(w,d.nameTokens)))return 650;
 if(words.every(w=>match(w,d.nameTokens)||match(w,d.bodyTokens)))return d.normBody.some(v=>v.includes(q))?550:450;
 if(fuzzy&&words.length<=5&&words.every(w=>match(w,d.nameTokens)||w.length>=4&&d.nameTokens.some(t=>distance(w,t)<=(w.length>=7?2:1))))return 350;
 return 0;
}
function result(d,rank,q){
 const snippet=d.normNames.some(n=>n.includes(q))?d.description:d.body[d.normBody.findIndex(v=>v.includes(q))]??d.description;
 return {kind:d.kind,type:d.type,title:d.title,targetId:d.targetId,...(d.relatedId?{relatedId:d.relatedId}:{}),href:d.href,workIds:[...d.workIds],snippet:clip(snippet??''),score:rank};
}
const bounded=(n,fallback,max)=>Number.isSafeInteger(n)&&n>=0?Math.min(n,max):fallback;
function query(index,input,options={}){
 const q=norm(String(input??'').slice(0,240)),words=splitTokens(q),limit=bounded(options.limit,30,100),offset=bounded(options.offset,0,1000000);
 if(!words.length)return {total:0,facets:{},results:[]};
 const matches=index.filter(d=>eligible(d,options)).map(d=>({d,rank:score(d,q,words,options.fuzzy===true)})).filter(x=>x.rank>0).sort((a,b)=>b.rank-a.rank||compare(a.d.sortTitle,b.d.sortTitle)||compare(a.d.key,b.d.key));
 const facets={};for(const {d} of matches)facets[d.type]=(facets[d.type]??0)+1;
 return {total:matches.length,facets,results:matches.slice(offset,offset+limit).map(({d,rank})=>result(d,rank,q))};
}
function suggest(index,input,options={}){
 const q=norm(String(input??'').slice(0,240));if(!q)return [];
 const found=new Map();
 for(const d of index){if(d.kind==='relationship'||!eligible(d,options))continue;
  for(const [i,name] of d.names.entries()){const n=d.normNames[i];if(!n.startsWith(q))continue;const key=JSON.stringify([d.targetId,n]),rank=n===q?2:1,entry={label:name,title:d.title,targetId:d.targetId,href:d.href,type:d.type,kind:d.kind,rank,sortLabel:n};const previous=found.get(key);if(!previous||previous.kind==='glossary'&&d.kind==='entity')found.set(key,entry);}
 }
 return [...found.values()].sort((a,b)=>b.rank-a.rank||compare(a.sortLabel,b.sortLabel)||compare(a.targetId,b.targetId)).slice(0,bounded(options.limit,8,30)).map(({rank,sortLabel,...v})=>v);
}
function create(model){let current=model,index=null;
 const ready=()=>index??(index=buildIndex(current));
 // Never retain the previous projection's index on checkpoint/consent change.
 return Object.freeze({replace(next){index=null;current=next;},query:(input,options)=>query(ready(),input,options),suggest:(input,options)=>suggest(ready(),input,options)});
}
window.CosmericaSearch=Object.freeze({buildIndex,query,suggest,create});
})();
