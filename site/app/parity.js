'use strict';
(()=>{
function clusterLayout(ids,entities,groupOrder){
 const groups=[...new Set([...groupOrder,...ids.map(id=>entities.get(id).group??'Other')])].filter(g=>ids.some(id=>(entities.get(id).group??'Other')===g));
 const cols=Math.min(3,Math.max(1,groups.length)),panelW=390,gap=30,pad=24,positions=new Map(),panels=[],heights=Array(cols).fill(pad);
 for(const g of groups){const j=heights.indexOf(Math.min(...heights)),y=heights[j],x=pad+j*(panelW+gap),members=ids.filter(id=>(entities.get(id).group??'Other')===g),h=68+Math.ceil(members.length/3)*116;panels.push({g,x,y,w:panelW,h,n:members.length});members.forEach((id,k)=>positions.set(id,{x:x+65+(k%3)*130,y:y+82+Math.floor(k/3)*116}));heights[j]+=h+gap;}
 return {positions,panels,w:cols*panelW+(cols-1)*gap+pad*2,h:Math.max(280,Math.max(...heights)-gap+pad)};
}
function glossaryNorm(s){return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');}
function glossarySound(s){return glossaryNorm(s).replace(/ph/g,'f').replace(/ch|kh|ck|qu/g,'k').replace(/c(?=[iey])/g,'s').replace(/c/g,'k').replace(/(.)\1+/g,'$1').replace(/[aeiouy]/g,'');}
function glossaryDistance(a,b){let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next;}return row[b.length];}
function glossaryScore(e,query,approx,hints={}){const q=glossaryNorm(query);if(!q)return 0;const primary=[e.name,...e.variants].map(glossaryNorm);if(primary.includes(q))return 0;if(primary.some(t=>t.startsWith(q)))return 1;if(primary.some(t=>t.includes(q)))return 2;if(approx){if((hints[e.name]??[]).map(glossaryNorm).includes(q))return 3;const words=[...primary,...e.name.split(/[\s()]+/).map(glossaryNorm)].filter(Boolean);if(q.length>=3&&words.some(t=>glossaryDistance(q,t)<=(q.length>=7?2:1)))return 4;const sound=glossarySound(q);if(q.length>=4&&sound.length>=2&&words.some(t=>glossarySound(t)===sound))return 5;}if(glossaryNorm(e.definition).includes(q))return 6;return Infinity;}
function sectionEntries(model,module,key,query="",category=""){
 const norm=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const categoryKey={specimens:"catalogue-category",lore:"lore-category",places:"location-type"}[key];
 const entries=[...new Set(module.sections[key]??[])].map(id=>model.entities.get(id)).filter(Boolean).map(e=>({id:e.id,category:module.module==='elantris'&&['artifacts','groups'].includes(key)?e.type.replace(/-/g,' '):key==="characters"?e.group??"":categoryKey?e.facts.find(f=>f.key===categoryKey)?.value??"":"",text:norm([e.name,e.role,e.description,...e.aliases,...e.details.map(f=>f.value),...e.facts.filter(f=>f.key==='legacy-search-keyword').map(f=>f.value)].join(" "))}));
 const categories=[...new Set(entries.map(e=>e.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"en"));
 const q=norm(query).trim().split(/\s+/).filter(Boolean);
 return {categories,ids:entries.filter(e=>(!category||category===e.category)&&q.every(word=>e.text.includes(word))).map(e=>e.id),total:entries.length};
}
function radialLayout(ids,selected){
 const others=ids.filter(id=>id!==selected),positions=new Map(),rings=[];let cursor=0,r=175;
 while(cursor<others.length){const capacity=Math.max(1,Math.floor(2*Math.PI*r/125));const members=others.slice(cursor,cursor+capacity);rings.push({r,members});cursor+=members.length;r+=145;}
 const size=Math.max(600,2*((rings.at(-1)?.r??0)+105)),center=size/2;
 positions.set(selected,{x:center,y:center});
 for(const ring of rings)ring.members.forEach((id,i)=>{const angle=-Math.PI/2+2*Math.PI*i/ring.members.length;positions.set(id,{x:center+ring.r*Math.cos(angle),y:center+ring.r*Math.sin(angle)});});
 return {positions,panels:[],w:size,h:size};
}
window.CosmericaParity=Object.freeze({clusterLayout,glossaryScore,sectionEntries,radialLayout});
})();
