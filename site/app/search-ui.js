'use strict';
(()=>{
const labels={work:'Literary work',series:'Series',world:'World',location:'Location',character:'Character',faction:'Faction',culture:'Culture','magic-system':'Magic system',creature:'Creature',flora:'Flora',artifact:'Artifact',event:'Event',concept:'Concept',glossary:'Glossary',relationship:'Relationship'};
const PAGE=12;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;};
function button(text,fn,cls){const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;}
function link(text,href){const n=el('a',text);n.href=href;return n;}
function filterOptions(model){
 const types=new Set([...model.entities.values()].map(e=>e.type));
 if(model.modules.some(m=>m.sections.glossary?.length))types.add('glossary');
 if([...model.entities.values()].some(e=>e.links.some(l=>l.direction==='outgoing'&&model.entities.has(l.targetId))))types.add('relationship');
 return {types:[...types].map(id=>({id,label:labels[id]??id})).sort((a,b)=>a.label.localeCompare(b.label)),works:model.works.filter(w=>model.entities.has(w.id)).map(w=>({id:w.id,label:model.entities.get(w.id).name})).sort((a,b)=>a.label.localeCompare(b.label))};
}
function createState(){return {query:'',type:'',workId:'',fuzzy:false,offset:0};}
function reconcile(state,model){const options=filterOptions(model);return {...state,type:options.types.some(t=>t.id===state.type)?state.type:'',workId:options.works.some(w=>w.id===state.workId)?state.workId:'',offset:0};}
function create({host,session,getModel,onSearch,onEntity}){
 let state=createState(),items=[],active=-1,suppress=false,renderResults=null;
 const form=el('form',undefined,'global-search-form');form.setAttribute('role','search');form.setAttribute('aria-label','Global search');
 const input=el('input');input.type='search';input.id='global-search-input';input.placeholder='Search Cosmerica';input.maxLength=240;input.autocomplete='off';input.setAttribute('aria-label','Search Cosmerica');input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-controls','global-search-suggestions');input.setAttribute('aria-expanded','false');
 const announcement=el('span',undefined,'sr-only');announcement.setAttribute('role','status');announcement.setAttribute('aria-atomic','true');
 const submit=el('button','Search');submit.type='submit';const clear=button('Clear',()=>{input.value='';state=createState();close();if(renderResults)renderResults(true);input.focus();});clear.setAttribute('aria-label','Clear search');
 const list=el('div',undefined,'search-suggestions');list.id='global-search-suggestions';list.setAttribute('role','listbox');list.setAttribute('aria-label','Search suggestions');list.hidden=true;
 form.append(input,submit,clear,list,announcement);host.append(form);
 function close(){announcement.textContent='';items=[];active=-1;list.replaceChildren();list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');}
 function highlight(){[...list.children].forEach((n,i)=>n.setAttribute('aria-selected',String(i===active)));if(active>=0){input.setAttribute('aria-activedescendant',list.children[active].id);list.children[active].scrollIntoView({block:'nearest'});}else input.removeAttribute('aria-activedescendant');}
 function choose(i){const item=items[i];if(!item||!getModel().entities.has(item.targetId)){close();return;}close();onEntity(item.targetId);}
 function suggest(){close();if(suppress||!input.value.trim())return;items=session.suggest(input.value,{limit:8});if(!items.length)return;
 for(const [i,item] of items.entries()){const row=el('div',undefined,'search-suggestion');row.id='search-option-'+i;row.setAttribute('role','option');row.setAttribute('aria-selected','false');row.append(el('strong',item.label),el('span',labels[item.type]??item.type,'small'));row.addEventListener('pointerdown',e=>e.preventDefault());row.addEventListener('click',()=>choose(i));list.append(row);}list.hidden=false;input.setAttribute('aria-expanded','true');announcement.textContent=items.length+' suggestions available. Use Up and Down arrows to review.';
 }
 input.addEventListener('input',()=>{suppress=false;state={...state,query:input.value,offset:0};if(renderResults)renderResults(false);suggest();});
 input.addEventListener('focus',()=>{suppress=false;suggest();});
 input.addEventListener('keydown',e=>{
 if(e.isComposing)return;
 if(e.key==='Tab'){close();return;}
 if(e.key==='Escape'&&!list.hidden){e.preventDefault();suppress=true;close();return;}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!items.length){suppress=false;suggest();}if(!items.length)return;e.preventDefault();active=e.key==='ArrowDown'?(active+1)%items.length:active<0?items.length-1:(active-1+items.length)%items.length;highlight();}
 else if(e.key==='Enter'&&active>=0){e.preventDefault();choose(active);}
 });
 form.addEventListener('submit',e=>{e.preventDefault();state={...state,query:input.value,offset:0};close();onSearch();});
 form.addEventListener('focusout',e=>{if(!form.contains(e.relatedTarget))close();});
 document.addEventListener('pointerdown',e=>{if(!form.contains(e.target))close();});
 function navigateAway(){close();renderResults=null;}
 function profileChanged(){state=reconcile(state,getModel());close();suppress=true;}
 function render(container){
 const filters=el('div',undefined,'search-filters'),type=el('select'),work=el('select'),fuzzy=el('input'),fuzzyLabel=el('label','Approximate spelling '),count=el('p',undefined,'search-count'),results=el('div',undefined,'search-results'),paging=el('div',undefined,'search-pagination');
 type.setAttribute('aria-label','Result type');work.setAttribute('aria-label','Literary work');fuzzy.type='checkbox';fuzzy.checked=state.fuzzy;fuzzyLabel.append(fuzzy);
 const model=getModel(),options=filterOptions(model);
 for(const [control,entries,all] of [[type,options.types,'All types'],[work,options.works,'All works']]){const opt=el('option',all);opt.value='';control.append(opt);for(const entry of entries){const o=el('option',entry.label);o.value=entry.id;control.append(o);}}
 type.value=state.type;work.value=state.workId;count.setAttribute('role','status');filters.append(type,work,fuzzyLabel);container.append(filters,count,results,paging);
 function update(resetFilters=false){
  if(resetFilters){type.value=state.type;work.value=state.workId;fuzzy.checked=state.fuzzy;}
  const m=getModel(),q=state.query.trim(),r=session.query(q,{type:state.type,workId:state.workId,fuzzy:state.fuzzy,limit:PAGE,offset:state.offset});
  results.replaceChildren();paging.replaceChildren();count.textContent=q?r.total+' matching '+(r.total===1?'entry':'entries'):'Enter a name, term or subject to search.';
  if(!q)return;if(!r.total){results.append(el('p','No matching entries at the current reading checkpoint.','notice'));return;}
  for(const item of r.results){const e=m.entities.get(item.targetId);if(!e||item.relatedId&&!m.entities.has(item.relatedId))continue;
   const row=el('article',undefined,'search-result'),a=link('',item.href);a.className='search-result-link';a.setAttribute('aria-label',item.title+' · '+(labels[item.type]??item.type));
   const portrait=Object.hasOwn(e,'primaryArt')?e.primaryArt:e.art[0];if(item.kind!=='relationship'&&portrait){const img=el('img');img.src=window.CosmericaAssetURL?.(portrait.path)??portrait.path;img.alt='';img.loading='lazy';img.decoding='async';a.append(img);}
   const copy=el('span',undefined,'search-result-copy');copy.append(el('span',labels[item.type]??item.type,'small'),el('strong',item.title));if(item.snippet)copy.append(el('span',item.snippet,'search-snippet'));
   const names=item.workIds.map(id=>m.entities.get(id)?.name).filter(Boolean);if(names.length)copy.append(el('span',names.join(' · '),'small'));a.append(copy);row.append(a);
   if(item.kind==='relationship'&&item.relatedId)row.append(link('Open '+m.entities.get(item.relatedId).name,'#entity/'+item.relatedId));
   if(item.kind==='glossary'&&item.workIds.length){const workId=item.workIds.find(id=>m.modules.some(x=>x.workId===id&&x.sections.glossary?.some(g=>g.id===item.targetId&&g.name===item.title)));if(workId){const go=link('Open glossary entry','#glossary/'+workId+'/'+item.targetId);go.setAttribute('aria-label','Open glossary entry: '+item.title);row.append(go);}}
   results.append(row);
  }
  const previous=button('Previous results',()=>{state.offset=Math.max(0,state.offset-PAGE);update();count.tabIndex=-1;count.focus();}),next=button('Next results',()=>{state.offset+=PAGE;update();count.tabIndex=-1;count.focus();});previous.disabled=state.offset===0;next.disabled=state.offset+PAGE>=r.total;
  paging.append(previous,el('span',(state.offset+1)+'–'+Math.min(state.offset+PAGE,r.total)+' of '+r.total,'small'),next);
 }
 type.addEventListener('change',()=>{state={...state,type:type.value,offset:0};update();});work.addEventListener('change',()=>{state={...state,workId:work.value,offset:0};update();});fuzzy.addEventListener('change',()=>{state={...state,fuzzy:fuzzy.checked,offset:0};update();});
 renderResults=update;update();
 }
 return Object.freeze({render,navigateAway,profileChanged});
}
window.CosmericaSearchUI=Object.freeze({create,filterOptions,createState,reconcile});
})();
