'use strict';
(()=>{
const KEY='cosmerica.reading-profile.v1',VERSION=1;
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function sanitize(value,editions){
 const out=Object.create(null);if(!record(value))return out;
 for(const edition of editions){if(!Object.hasOwn(value,edition.id))continue;const checkpoint=value[edition.id];if(typeof checkpoint==='string'&&edition.checkpoints.some(c=>c.id===checkpoint))out[edition.id]=checkpoint;}
 return out;
}
function decode(raw,editions){
 if(raw===null||raw===undefined)return {profile:sanitize({},editions),state:'empty'};
 try{const doc=JSON.parse(raw);if(!record(doc)||doc.version!==VERSION||!record(doc.progress))throw Error('Invalid profile');
 const profile=sanitize(doc.progress,editions);return {profile,state:Object.keys(profile).length===Object.keys(doc.progress).length?'loaded':'repaired'};
 }catch{return {profile:sanitize({},editions),state:'invalid'};}
}
function encode(profile,editions){return JSON.stringify({version:VERSION,progress:sanitize(profile,editions)});}
function create(editions,getStorage){
 let storage=null,current=sanitize({},editions),state='empty',persistent=false;
 try{storage=getStorage();const loaded=decode(storage.getItem(KEY),editions);current=loaded.profile;state=loaded.state;persistent=true;}catch{state='unavailable';}
 function snapshot(){return {profile:sanitize(current,editions),state,persistent};}
 function persist(){
  try{if(!storage)throw Error('Unavailable');storage.setItem(KEY,encode(current,editions));persistent=true;state='saved';}
  catch{persistent=false;state='unavailable';try{storage?.removeItem(KEY);}catch{/* Best effort; previously saved progress may survive a write failure. */}}
  return snapshot();
 }
 function set(editionId,checkpointId){const edition=editions.find(e=>e.id===editionId);if(!edition?.checkpoints.some(c=>c.id===checkpointId))return snapshot();current[editionId]=checkpointId;return persist();}
 function reset(){current=sanitize({},editions);return persist();}
 function refresh(){if(!persistent||!storage)return snapshot();try{const loaded=decode(storage.getItem(KEY),editions);current=loaded.profile;state=loaded.state;}catch{current=sanitize({},editions);persistent=false;state='unavailable';}return snapshot();}
 return Object.freeze({snapshot,set,reset,refresh});
}

const MILESTONES=Object.freeze([{"checkpointId":"checkpoint:elantris-2015-start","order":0,"safeLabel":"Before reading","revealedLabel":"Not started","cue":"Before the prologue."},{"checkpointId":"checkpoint:elantris-2015-ch03","order":4,"safeLabel":"Opening chapters","revealedLabel":"The three protagonists","cue":"Raoden is confined in Elantris; Sarene's arrival and Hrathen's mission establish the opening conflict."},{"checkpointId":"checkpoint:elantris-2015-ch22","order":23,"safeLabel":"Early story","revealedLabel":"New Elantris","cue":"Raoden's community takes shape and the residents give it a name."},{"checkpointId":"checkpoint:elantris-2015-ch44","order":45,"safeLabel":"Middle of the story","revealedLabel":"A changing throne","cue":"Iadon's reign has ended and Telrii is king."},{"checkpointId":"checkpoint:elantris-2015-ch49","order":50,"safeLabel":"Later developments","revealedLabel":"A breakthrough in AonDor","cue":"Raoden tests his theory about the changed landscape and gets a magical response."},{"checkpointId":"checkpoint:elantris-2015-ch57","order":58,"safeLabel":"Final part","revealedLabel":"Coronation and invasion","cue":"Raoden's coronation and the news of the invasion."},{"checkpointId":"checkpoint:elantris-2015-ch63","order":64,"safeLabel":"End of the final chapter","revealedLabel":"Restoration and resolution","cue":"Elantris is restored, the conflict at Teoras ends, and Raoden and Sarene marry."},{"checkpointId":"checkpoint:elantris-2015-end","order":65,"safeLabel":"Book completed","revealedLabel":"Book completed","cue":"The epilogue confirms Raoden's reign and the restored capital."}].map(Object.freeze));
function milestones(edition){
 if(edition?.id!=='edition:elantris-2015'||!Array.isArray(edition.checkpoints)||edition.checkpoints.length!==66)return null;
 if(edition.checkpoints.some(c=>!c||typeof c.id!=='string'||!Number.isInteger(c.order)))return null;
 const sorted=[...edition.checkpoints].sort((a,b)=>a.order-b.order);
 if(sorted.some((c,i)=>c.order!==i||c.id!=='checkpoint:elantris-2015-'+(i===0?'start':i===1?'prologue':i===65?'end':'ch'+String(i-1).padStart(2,'0'))))return null;
 if(MILESTONES.some(s=>sorted[s.order]?.id!==s.checkpointId))return null;
 return MILESTONES;
}
function milestoneView(edition,checkpoint){
 const stages=milestones(edition);if(!stages)return null;
 const actual=edition.checkpoints.find(c=>c.id===checkpoint)??edition.checkpoints.find(c=>c.order===0);
 const index=stages.filter(s=>s.order<=actual.order).length-1;
 return {actual,index,exact:stages[index].order===actual.order,options:stages.map(s=>({checkpointId:s.checkpointId,order:s.order,label:s.order<=actual.order?s.revealedLabel:s.safeLabel,reached:s.order<=actual.order,cue:s.order<=actual.order?s.cue:null}))};
}
function previewMilestoneCue(edition,checkpoint,confirmed){
 if(confirmed!==true)return null;return milestones(edition)?.find(s=>s.checkpointId===checkpoint)?.cue??null;
}

window.CosmericaReadingProfile=Object.freeze({KEY,VERSION,sanitize,decode,encode,create,milestones,milestoneView,previewMilestoneCue});
})();
