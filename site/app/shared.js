'use strict';
(()=>{
const data=window.COSMERICA_DATA,api=window.CosmericaProjection,view=document.getElementById('view'),detail=document.getElementById('detail'),artView=document.getElementById('art-view');
if(!data||!api){view.textContent='Shared data unavailable. Open the original companion from the footer.';return;}
const profileAPI=window.CosmericaReadingProfile,profileStore=profileAPI.create(data.bundle.editions,()=>window.localStorage),universeAPI=window.CosmericaUniverse,companionAPI=window.CosmericaCompanion;let saved=profileStore.snapshot(),profile=saved.profile,model=api.project(data,profile),section=null,currentWork=null,route='library',routeState={route:'library'},lastDetailTrigger=null,lastArtTrigger=null,graphInitial=null,widerCosmere=false;
const consentDialog=document.getElementById('wider-consent');
const typeNames={work:'Literary work',series:'Series',world:'World',location:'Location',character:'Character',faction:'Faction',concept:'Concept',creature:'Creature',flora:'Flora',artifact:'Artifact','magic-system':'Magic system',culture:'Culture',event:'Event'};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;};
function button(text,fn,cls){const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;}
function anchor(text,href,cls){const n=el('a',text,cls);n.href=href;return n;}
function image(a,full=false){const n=el('img');n.alt=a.alt;n.loading=full?'eager':'lazy';n.decoding='async';n.fetchPriority=full?'high':'low';n.src=window.CosmericaAssetURL?.(a.path)??a.path;return n;}
function heading(k,title,description){const n=el('div',undefined,'shared-heading');n.append(el('p',k,'eyebrow'),el('h1',title),el('p',description,'muted'));return n;}
function closeDialogs(){lastDetailTrigger=null;lastArtTrigger=null;if(consentDialog.open)consentDialog.close();if(artView.open)artView.close();if(detail.open)detail.close();document.getElementById('art-body').replaceChildren();document.getElementById('art-title').textContent='';document.getElementById('detail-body').replaceChildren();document.getElementById('detail-title').textContent='';}
const searchSession=window.CosmericaSearch.create(model);
// Read-only query surface for the C05.3 interface; the index is rebuilt atomically on profile changes.
window.CosmericaSearchSession=Object.freeze({query:searchSession.query,suggest:searchSession.suggest});
const searchUI=window.CosmericaSearchUI.create({host:document.getElementById('global-search'),session:searchSession,getModel:()=>model,onSearch:()=>{if(location.hash==='#search')render();else location.hash='search';},onEntity:id=>{const hash=entityHref(id);if(location.hash===hash)render();else location.hash=hash;}});
function rebuildProjection(){
 const active=document.activeElement;closeDialogs();graphInitial=null;model=api.project(data,profile,{widerCosmere});searchSession.replace(model);searchUI.profileChanged();render();if(active&&(!active.isConnected||active.closest('dialog')&&!active.closest('dialog').open))focusHeading(false);
}
function updateProfile(next,{external=false,reset=false}={}){
 const changed=JSON.stringify(profile)!==JSON.stringify(next.profile);
 const downgraded=data.bundle.editions.some(e=>{const order=id=>e.checkpoints.find(c=>c.id===id)?.order??0;return order(next.profile[e.id])<order(profile[e.id]);});
 const revoked=widerCosmere&&(reset||downgraded);
 if(revoked)widerCosmere=false;
 saved=next;profile=next.profile;
 if(changed||revoked)rebuildProjection();
 reading();
}
function setWiderConsent(value){
 if(value!==true&&value!==false)return;
 if(value!==widerCosmere){widerCosmere=value;rebuildProjection();}
 else if(consentDialog.open)consentDialog.close();
 reading();document.getElementById('wider-consent-toggle')?.focus({preventScroll:true});
}
document.getElementById('confirm-wider-consent').addEventListener('click',()=>{if(consentDialog.open)setWiderConsent(true);});
document.getElementById('cancel-wider-consent').addEventListener('click',()=>consentDialog.close());
consentDialog.addEventListener('close',()=>{if(document.activeElement===document.body||consentDialog.contains(document.activeElement))document.getElementById('wider-consent-toggle')?.focus({preventScroll:true});});

let elantrisReadingMode='story';
function clearMilestonePreview(){const panel=document.getElementById('reading-elantris-preview');if(panel){panel.replaceChildren();const select=document.getElementById('reading-elantris-milestone');if(select)select.value='';}}
function exactReadingRow(e){
 const row=el('div',undefined,'reading-row'),label=el('label',e.label+' reading progress'),select=el('select');
 select.id='reading-'+e.id.replace(/[^a-z0-9-]/g,'-');label.htmlFor=select.id;
 for(const c of [...e.checkpoints].sort((a,b)=>a.order-b.order)){const op=el('option',c.label);op.value=c.id;select.append(op);}
 select.value=profile[e.id]??e.checkpoints.find(c=>c.order===0).id;
 select.addEventListener('change',()=>updateProfile(profileStore.set(e.id,select.value)));row.append(label,select);return row;
}
function milestoneReadingRow(e,progress){
 const root=el('div',undefined,'milestone-reading'),mode=el('div',undefined,'milestone-mode'),toggle=button(elantrisReadingMode==='story'?'By chapter':'Story milestones',()=>{elantrisReadingMode=elantrisReadingMode==='story'?'chapter':'story';reading();});
 toggle.id='reading-elantris-mode';mode.append(el('strong','Elantris reading progress'),toggle);root.append(mode);
 if(elantrisReadingMode==='chapter'){root.append(exactReadingRow(e));return root;}
 const summary=el('p',progress.options[progress.index].label+' · '+progress.actual.label,'small');summary.id='reading-elantris-position';summary.setAttribute('role','status');root.append(summary);
 const currentCue=progress.options[progress.index].cue;if(currentCue)root.append(el('p',currentCue,'small'));
 const row=el('div',undefined,'reading-row'),label=el('label','Story milestone'),select=el('select');select.id='reading-elantris-milestone';label.htmlFor=select.id;
 const initial=el('option',progress.exact?'Choose a story milestone':'Between milestones — keep current chapter');initial.value='';select.append(initial);
 for(const s of progress.options){const op=el('option',s.label+(s.reached?' — reached':''));op.value=s.checkpointId;select.append(op);}
 row.append(label,select);root.append(row);
 const panel=el('div',undefined,'milestone-confirmation');panel.id='reading-elantris-preview';root.append(panel);
 root.addEventListener('keydown',event=>{if(event.key==='Escape'&&panel.childElementCount){event.preventDefault();clearMilestonePreview();select.focus();}});
 function choose(target){
  panel.replaceChildren();const cp=e.checkpoints.find(c=>c.id===target);if(!cp||target===progress.actual.id){select.value='';return;}
  const option=progress.options.find(s=>s.checkpointId===target);
  const advancing=cp.order>progress.actual.order;
  panel.append(el('p',(advancing?'Unlock information through ':'Hide information after ')+cp.label.toLowerCase()+'?'));
  if(advancing&&option){const cue=button('Show story cue (may contain spoilers)',()=>{const warning=el('div',undefined,'milestone-warning');cue.replaceWith(warning);warning.append(el('p','This cue may reveal an event you have not read. Your reading progress will not change.'));const hide=button('Keep cue hidden',()=>{choose(target);document.getElementById('reading-elantris-cue')?.focus();});const reveal=button('Reveal this cue',()=>{const text=profileAPI.previewMilestoneCue(e,target,true);warning.replaceChildren(el('p',text??''));warning.tabIndex=-1;warning.focus();});warning.append(hide,reveal);hide.focus();});cue.id='reading-elantris-cue';panel.append(cue);}
  const actions=el('div',undefined,'milestone-mode'),cancel=button('Cancel',()=>{select.value='';panel.replaceChildren();select.focus();}),confirm=button('Confirm reading progress',()=>{updateProfile(profileStore.set(e.id,target));document.getElementById('reading-elantris-milestone')?.focus({preventScroll:true});});cancel.id='reading-elantris-cancel';confirm.id='reading-elantris-confirm';actions.append(cancel,confirm);panel.append(actions);cancel.focus({preventScroll:true});
 }
 select.addEventListener('change',()=>choose(select.value));
 const prologue=button('Completed prologue',()=>{select.value='';choose('checkpoint:elantris-2015-prologue');});prologue.id='reading-elantris-prologue';root.append(prologue);
 return root;
}

function reading(){
 const host=document.getElementById('reading'),active=document.activeElement?.id;
 host.replaceChildren();const editions=companionAPI.editionsFor(model,route==='companion'?currentWork:null);
 for(const e of editions){const progress=profileAPI.milestoneView(e,profile[e.id]);host.append(progress?milestoneReadingRow(e,progress):exactReadingRow(e));}
 const actions=el('div',undefined,'reading-profile-actions'),status=el('p',undefined,'small');status.id='reading-profile-status';status.setAttribute('role','status');
 const messages={empty:'No saved progress. Starting checkpoints apply.',loaded:'Reading progress restored from this browser.',saved:'Reading progress saved in this browser.',repaired:'Unrecognized saved checkpoints were ignored.',invalid:'Invalid saved progress was ignored. Starting checkpoints apply.',unavailable:'Local storage unavailable. Changes apply to this session only; older saved progress may remain.'};
 status.textContent=messages[saved.state]??messages.empty;
 const reset=button('Reset all reading progress',()=>updateProfile(profileStore.reset(),{reset:true}));reset.id='reset-reading-profile';
 actions.append(status,reset);host.append(actions);
 const consent=el('div',undefined,'wider-consent-panel'),message=el('p',widerCosmere?'Wider-Cosmere spoilers are enabled for this session. Reading prerequisites still apply.':'Wider-Cosmere spoilers are off. Completing a book does not enable them.','small');message.id='wider-consent-status';message.setAttribute('role','status');const toggle=button(widerCosmere?'Disable wider-Cosmere spoilers':'Enable wider-Cosmere spoilers',()=>{if(widerCosmere)setWiderConsent(false);else{clearMilestonePreview();consentDialog.showModal();}});toggle.id='wider-consent-toggle';consent.append(message,toggle);host.append(consent);if(active?.startsWith('reading-')||active==='reset-reading-profile'||active==='wider-consent-toggle')document.getElementById(active)?.focus({preventScroll:true});
}
function card(id){const e=model.entities.get(id);if(!e)return null;const n=button('',()=>openDetail(id,n),'entry');n.setAttribute('aria-label',e.name);const portrait=api.primaryArt(e);if(portrait){const img=image(portrait);img.alt='';n.append(img);}const content=el('span',undefined,'entry-content');content.append(el('span',e.group??typeNames[e.type]??e.type,'small'),el('strong',e.name));if(e.role)content.append(el('span',e.role,'small'));if(e.description)content.append(el('span',e.description,'entry-description'));n.append(content);return n;}
function grid(ids){const n=el('div',undefined,'entry-grid');for(const id of [...new Set(ids)]){const c=card(id);if(c)n.append(c);}if(!n.childElementCount)n.append(el('p','No entries available at this reading checkpoint.','muted'));return n;}
function openArt(a,trigger){clearMilestonePreview();lastArtTrigger=trigger;document.getElementById('art-title').textContent=a.stateLabel?a.title+' — '+a.stateLabel:a.title;const body=document.getElementById('art-body');body.replaceChildren(image(a,true));if(a.caption)body.append(el('p',a.caption));artView.showModal();document.getElementById('close-art').focus();}
function references(refs){const d=el('details');d.append(el('summary','References (may contain spoilers)'));for(const r of refs){const a=anchor((r.label??'External reference')+' ↗',r.url);a.target='_blank';a.rel='noopener noreferrer';const row=el('p');row.append(a);d.append(row);}return d;}
function privateReferences(refs){const d=el('details');d.append(el('summary','Edition sources'));for(const r of refs)d.append(el('p',r.citation+' · '+r.locator,'small'));return d;}
function entityHref(id){return '#entity/'+id;}

function stateOverview(host,e){
 if(!Object.hasOwn(e,'primaryArt'))return;
 const box=el('section',undefined,'character-state');if(e.state)box.append(el('p',e.state.label,'eyebrow'));
 let selected=e.primaryArt;
 const preview=button('',()=>{if(selected)openArt(selected,preview);},'art-button current-portrait');
 const empty=el('p','No current portrait available at this reading position.','small');
 const status=el('p',undefined,'small appearance-status');status.setAttribute('role','status');
 const timeline=el('section',undefined,'appearance-timeline entity-gallery'),choices=el('div',undefined,'appearance-choices');
 choices.setAttribute('role','group');choices.setAttribute('aria-label','Available appearances');
 timeline.append(el('h3','Appearance timeline'),el('p','Choose an unlocked appearance to view it.','small'),choices);
 const buttons=[];
 function select(a){
  selected=a;preview.replaceChildren();preview.hidden=!a;empty.hidden=Boolean(a);
  const current=Boolean(a&&e.primaryArt&&a.path===e.primaryArt.path);
  const kind=current?(e.state?.lastKnown?'Last known appearance':'Current portrait'):'Historical appearance';
  if(a){preview.setAttribute('aria-label',kind+' — '+a.title);preview.append(image(a),el('span',kind+' · '+(a.stateLabel??a.title)));status.textContent=kind+' — '+(a.stateLabel??a.title);}
  else{preview.removeAttribute('aria-label');status.textContent='';}
  for(const [b,art] of buttons)b.setAttribute('aria-pressed',String(Boolean(a&&art.path===a.path)));
 }
 for(const a of e.art){const b=button('',()=>select(a),'appearance-option');const label=a.stateLabel??a.title;const img=image(a);img.alt='';b.setAttribute('aria-label',label);b.append(img,el('span',label));buttons.push([b,a]);choices.append(b);}
 box.append(preview,empty,status);if(e.art.length)box.append(timeline);select(selected);host.append(box);
}
function artworkGallery(host,e,headingTag='h3'){
 if(!e.art.length)return;
 if(Object.hasOwn(e,'primaryArt'))host.append(el(headingTag,'Illustration history'));
 for(const a of e.art){const n=button('',()=>openArt(a,n),'art-button'),label=a.stateLabel?a.title+' — '+a.stateLabel:a.title;n.setAttribute('aria-label',label);n.append(image(a),el('span',label));host.append(n);}
}

function appendDetails(host,e){
 if(!e.details.length)return;
 if(!/^[a-z-]+:elantris-/.test(e.id)){const dl=el('dl',undefined,'details-list');for(const f of e.details)dl.append(el('dt',f.key.replace(/-/g,' ')),el('dd',String(f.value)));host.append(dl);return;}
 const fields=[['description','Additional details'],['appearance','Appearance'],['background','Background'],['rank','Rank and office'],['geography','Geography'],['history','History'],['event-time','Event timing'],['culture','Culture'],['language','Language'],['lore','Knowledge and lore']];
 const root=el('div',undefined,'text-fact-groups');
 const details=Object.hasOwn(e,'primaryArt')?e.details.map(f=>['description','appearance'].includes(f.key)?{...f,key:'history'}:f):e.details;
 for(const [key,label] of fields){const values=[...new Set(details.filter(f=>f.key===key).map(f=>String(f.value)))];if(!values.length)continue;const group=el('div',undefined,'text-fact-group');group.append(el('h3',label));for(const value of values)group.append(el('p',value));root.append(group);}if(root.childElementCount)host.append(root);
}
function openDetail(id,trigger){clearMilestonePreview();const e=model.entities.get(id);if(!e)return;if(!detail.open)lastDetailTrigger=trigger;document.getElementById('detail-title').textContent=e.name;const body=document.getElementById('detail-body');body.replaceChildren(el('p',typeNames[e.type]??e.type,'eyebrow'));if(e.role)body.append(el('p',e.role));if(e.description)body.append(el('p',e.description));if(e.aliases.length)body.append(el('p','Also known as: '+e.aliases.join(', '),'muted'));
stateOverview(body,e);appendDetails(body,e);
if(!Object.hasOwn(e,'primaryArt'))artworkGallery(body,e);
if(e.links.length){body.append(el('h3','Related entries'));for(const l of e.links){const row=el('div',undefined,'link-row');row.append(button(l.name,()=>openDetail(l.targetId,null)),el('span',' · '+l.type+(l.direction==='incoming'?' (incoming)':''),'small'));if(l.description)row.append(el('p',l.description,'muted'));body.append(row);}}
if(e.references?.length)body.append(references(e.references));if(e.privateReferences?.length)body.append(privateReferences(e.privateReferences));const full=anchor('Open encyclopedia page',entityHref(e.id),'entity-link');body.append(full);if(route==='companion'&&model.modules.find(m=>m.workId===currentWork)?.sections.graph?.includes(id)){body.append(button(currentWork==='work:white-sand'?'Explore character relationships':'Explore relationships',()=>{closeDialogs();graphInitial=id;section='graph';render();view.querySelector('button[aria-pressed="true"]')?.focus();}));}body.append(el('p',e.privateReferences?.length?'Edition references are limited to facts visible at this checkpoint.':(/^[a-z-]+:elantris-/.test(e.id)?'Only knowledge available at your reading checkpoint is shown.':'Migrated from the original codex. External sources may contain spoilers.'),'small'));if(!detail.open)detail.showModal();document.getElementById('close-detail').focus();}
function goCompanion(workId){const hash=companionAPI.companionHref(workId);if(location.hash===hash){section=null;render();}else location.hash=hash;}
function library(){view.append(heading('Literary companions','Library','Choose a reading companion.'));for(const w of model.works){const e=model.entities.get(w.id),box=el('div',undefined,'notice');box.dataset.workId=w.id;box.append(el('h2',e.name),el('p','Illustrated encyclopedia and reading companion.'));if(companionAPI.resolve(model,w.id))box.append(button('Open shared companion',()=>goCompanion(w.id)));if(!window.CosmericaStandalone&&typeof w.companionPath==='string'&&/^books\/[a-z0-9-]+\/index\.html$/.test(w.companionPath)){box.append(el('p'),anchor('Open original companion',w.companionPath));}view.append(box);}}
function encyclopediaCard(e){
 const n=anchor('',entityHref(e.id),'entry encyclopedia-entry');n.setAttribute('aria-label',e.name);const portrait=api.primaryArt(e);if(portrait){const img=image(portrait);img.alt='';n.append(img);}
 const content=el('span',undefined,'entry-content');content.append(el('span',typeNames[e.type]??e.type,'small'),el('strong',e.name));if(e.role)content.append(el('span',e.role,'small'));if(e.description)content.append(el('span',e.description,'entry-description'));n.append(content);return n;
}
function encyclopediaGrid(entries){const grid=el('div',undefined,'entry-grid');for(const e of entries)grid.append(encyclopediaCard(e));return grid;}
function universe(){
 const cats=universeAPI.browse(model),active=cats.find(c=>c.id===routeState.category);
 view.append(heading('Interconnected knowledge',active?active.label:'Universe',active?'Browse entries available at your current reading checkpoint.':'Explore worlds, people, magic and material culture through a shared encyclopedia.'));
 if(active){
  view.append(anchor('All Universe categories','#universe','entity-link'),el('p',active.entries.length+' visible entries','muted'));
  if(active.entries.length)view.append(encyclopediaGrid(active.entries));else view.append(el('p','No entries available at this reading checkpoint.','notice'));return;
 }
 const nav=el('nav',undefined,'universe-categories');nav.setAttribute('aria-label','Universe categories');
 for(const c of cats){const n=anchor('','#universe/'+c.id,'universe-category');n.append(el('strong',c.label),el('span',c.entries.length+' visible '+(c.entries.length===1?'entry':'entries'),'small'));nav.append(n);}view.append(nav);
}
function encyclopedia(){
 const page=universeAPI.entityPage(model,routeState.id);
 if(!page){view.append(heading('Encyclopedia','Entry unavailable','This entry is not available at the current reading checkpoint.'),anchor('Return to Universe','#universe','entity-link'));return;}
 const e=page.entity,crumb=el('nav',undefined,'entity-breadcrumb');crumb.setAttribute('aria-label','Encyclopedia breadcrumb');crumb.append(anchor('Universe','#universe'),el('span',' / '),anchor(page.category.label,'#universe/'+page.category.id));view.append(crumb,heading(typeNames[e.type]??e.type,e.name,e.role||''));
 const main=el('div',undefined,'entity-layout'),summary=el('section',undefined,'entity-overview');summary.append(el('h2','Overview'));
 if(e.description)summary.append(el('p',e.description));else summary.append(el('p','No overview available at this reading checkpoint.','muted'));
 if(e.aliases.length)summary.append(el('p','Also known as: '+e.aliases.join(', '),'muted'));
 stateOverview(summary,e);appendDetails(summary,e);
 if(e.references?.length)summary.append(references(e.references));if(e.privateReferences?.length)summary.append(privateReferences(e.privateReferences));
 main.append(summary);
 if(e.art.length&&!Object.hasOwn(e,'primaryArt')){const gallery=el('section',undefined,'entity-gallery');gallery.append(el('h2','Illustrations'));artworkGallery(gallery,e,'h2');main.append(gallery);}
 view.append(main);
 if(page.related.length){const section=el('section',undefined,'entity-related');section.append(el('h2','Related entries'));for(const g of page.related){const group=el('section');group.append(el('h3',g.label));for(const l of g.entries){const row=el('div',undefined,'link-row');row.append(anchor(l.name,entityHref(l.targetId)),el('span',' · '+l.type+(l.direction==='incoming'?' (incoming)':''),'small'));if(l.description)row.append(el('p',l.description,'muted'));group.append(row);}section.append(group);}view.append(section);}
 if(page.companions.length){const section=el('section',undefined,'notice');section.append(el('h2','Reading companions'));for(const w of page.companions)section.append(button('Open '+w.name+' companion',()=>goCompanion(w.id)));view.append(section);}
}
function browsableSection(m,key){
 const host=el('section',undefined,'section-browser'),controls=el('div',undefined,'explorer-controls'),input=el('input'),filter=el('select'),layout=el('div',undefined,'tabs'),count=el('p',undefined,'small'),results=el('div');
 const labels={characters:'characters',places:'locations',lore:'lore',specimens:'catalogue',groups:'groups',magic:'magic systems',artifacts:'material culture',terms:'terms',aons:'Aons'},categories={characters:'Faction',places:'Location type',lore:'Lore category',specimens:'Catalogue category'};
 input.type='search';input.placeholder='Search '+(labels[key]??'entries');input.setAttribute('aria-label',input.placeholder);
 filter.setAttribute('aria-label',categories[key]??'Category');const all=el('option','All');all.value='';filter.append(all);
 for(const c of window.CosmericaParity.sectionEntries(model,m,key).categories){const option=el('option',c);option.value=c;filter.append(option);}
 let list=m.module==='elantris';const gallery=button('Gallery',()=>{list=false;update();}),listButton=button('List',()=>{list=true;update();});
 const sort=m.module==='elantris'?el('select'):null;if(sort){sort.setAttribute('aria-label','Sort entries');for(const [value,label] of [['collection','Collection order'],['name','Name A–Z']]){const option=el('option',label);option.value=value;sort.append(option);}if(key==='aons')sort.value='name';sort.addEventListener('change',update);}
 layout.setAttribute('role','group');layout.setAttribute('aria-label','Entry layout');layout.append(gallery,listButton);count.setAttribute('role','status');
 function update(){const p=window.CosmericaParity.sectionEntries(model,m,key,input.value,filter.value);count.textContent=p.ids.length+' / '+p.total+' entries';gallery.setAttribute('aria-pressed',String(!list));listButton.setAttribute('aria-pressed',String(list));const ids=sort?.value==='name'?[...p.ids].sort((a,b)=>model.entities.get(a).name.localeCompare(model.entities.get(b).name,'en')):p.ids;const cards=grid(ids);if(list)cards.classList.add('entry-list');results.replaceChildren(cards);if(!p.ids.length)cards.replaceChildren(el('p','No matching entries.','muted'));}
 input.addEventListener('input',update);filter.addEventListener('change',update);controls.append(input);if(m.module==='white-sand'||filter.options.length>1)controls.append(filter);if(sort)controls.append(sort);controls.append(layout);host.append(controls,count,results);update();return host;
}
function companion(){const resolved=companionAPI.resolve(model,routeState.workId,routeState.invalid);if(!resolved){currentWork=null;view.append(heading('Reading companion','Companion unavailable','This companion is not available at the current reading checkpoint.'),anchor('Return to Library','#library','entity-link'));return;}const {module:m,config}=resolved;if(currentWork!==m.workId){section=null;graphInitial=null;}currentWork=m.workId;const selected=companionAPI.selectSection(config,section);section=selected?.key??null;const e=model.entities.get(m.workId);view.dataset.companionTheme=config.theme;view.append(heading('Reading companion',e.name,config.description));if(!selected){view.append(el('p','No sections are configured for this companion.','notice'));return;}const tabs=el('nav',undefined,'tabs');tabs.setAttribute('aria-label','Companion sections');for(const {key,label} of config.sections){const b=button(label,()=>{section=key;graphInitial=null;render();view.querySelector('button[aria-pressed="true"]')?.focus();});b.setAttribute('aria-pressed',String(key===section));tabs.append(b);}view.append(tabs,el('h2',selected.label));
if(m.module==='white-sand'&&section==='lore'&&m.sections.lore.includes('concept:white-sand-lore-white')){const cycle=el('section',undefined,'notice sand-cycle');cycle.append(el('h3','The sand cycle'));const stages=el('div',undefined,'sand-stages');for(const [title,description] of [['Charged','White grains'],['Spent','Use or liquid turns the grains black'],['Recharged','Sunlight restores their power']]){const stage=el('div');stage.append(el('strong',title),el('p',description));stages.append(stage);}cycle.append(stages,el('p',model.entities.get('concept:white-sand-lore-white').description),button('Open sand mastery reference',()=>openDetail('concept:white-sand-lore-white',document.activeElement)));view.append(cycle);}
if(selected.renderer==='white-sand-atlas'){view.append(el('p','Explore locations in the directory below. Cartographic illustrations are withheld in this public preview.','muted'));}
if(selected.renderer==='geography-directory'){view.append(window.CosmericaExplorers.geographyDirectory(m,model.entities,id=>openDetail(id,document.activeElement)));}
if(selected.renderer==='relative-timeline'){view.append(window.CosmericaExplorers.relativeTimeline(m,model.entities,id=>openDetail(id,document.activeElement)));const other=(m.sections.lore??[]).filter(id=>model.entities.get(id)?.type!=='event');if(other.length)view.append(grid(other));return;}
if(section==='aons'&&m.module==='elantris')view.append(el('p','Explore documented Aon names, meanings and uses. Glyphs are withheld pending independent visual review.','small'));
if(selected.renderer==='directed-network'){view.append(window.CosmericaExplorers.directedNetwork(m,model.entities,id=>openDetail(id,document.activeElement),graphInitial));return;}
if(selected.renderer==='network'){view.append(window.CosmericaExplorers.graphExplorer(m,model.entities,id=>openDetail(id,document.activeElement),graphInitial));return;}
if(selected.renderer==='glossary'){const controls=el('div',undefined,'explorer-controls'),query=el('input'),category=el('select'),approx=el('input'),toggle=el('label','Approximate spelling '),results=el('div'),count=el('p',undefined,'small');query.type='search';query.placeholder='Search glossary';query.setAttribute('aria-label','Search glossary');category.setAttribute('aria-label','Glossary category');for(const value of ['All',...new Set(m.sections.glossary.map(g=>g.category).filter(Boolean))]){const opt=el('option',value);opt.value=value;category.append(opt);}approx.type='checkbox';approx.checked=true;toggle.append(approx);count.setAttribute('role','status');controls.append(query,category,toggle);view.append(controls,count,results);
 const update=()=>{results.replaceChildren();const hints=m.glossaryHints??{};const matches=m.sections.glossary.filter(g=>category.value==='All'||g.category===category.value).map(g=>({g,score:window.CosmericaParity.glossaryScore(g,query.value,approx.checked,hints)})).filter(x=>Number.isFinite(x.score)).sort((a,b)=>a.score-b.score||a.g.name.localeCompare(b.g.name));count.textContent=matches.length+' / '+m.sections.glossary.length+' entries';if(!matches.length)results.append(el('p','No matching glossary entries.','muted'));for(const {g} of matches){const row=el('article',undefined,'glossary-row'),b=button(g.name,()=>openDetail(g.id,b));row.append(b,el('span',' · '+(g.category??''),'small'),el('p',g.definition));if(g.variants.length)row.append(el('p','Also listed as '+g.variants.join(' · '),'small'));const links=el('div',undefined,'tabs');for(const n of [...g.nav,...g.related]){const link=button(n.label+' →',()=>{if(n.targetId)openDetail(n.targetId,link);else{section='lore';render();const id=(m.sections.lore??[]).find(id=>model.entities.get(id).facts.some(f=>f.key==='lore-category'&&f.value===n.category));if(id)openDetail(id,null);}});links.append(link);}if(links.childElementCount)row.append(links);if(g.references.length)row.append(references(g.references));if(model.entities.get(g.id)?.privateReferences?.length)row.append(privateReferences(model.entities.get(g.id).privateReferences));results.append(row);}};query.addEventListener('input',update);category.addEventListener('change',update);approx.addEventListener('change',update);update();}else if(selected.renderer==='ribbon-ranks'){const lookup=el('div',undefined,'notice'),label=el('label','Ribbon lookup: '),input=el('input');input.type='range';input.min='1';input.max='24';input.value='5';input.setAttribute('aria-label','Number of ribbons');const output=el('p');output.setAttribute('role','status');const update=()=>{const n=Number(input.value),names=m.sections.ranks.filter(id=>{const fs=model.entities.get(id).facts,get=k=>fs.find(f=>f.key===k)?.value;return typeof get('minimum-ribbons')==='number'&&n>=get('minimum-ribbons')&&(get('maximum-unbounded')||n<=get('maximum-ribbons'));}).map(id=>model.entities.get(id).name);output.textContent=n+' ribbons · '+(names.join(' · ')||'No permanent rank range shown');};input.addEventListener('input',update);label.append(input);lookup.append(label,output,el('p','Ranges overlap; ranks are awarded rather than calculated.','small'));update();view.append(lookup);const cards=grid(m.sections.ranks);[...cards.children].forEach((c,i)=>{const color=m.rankColors[m.sections.ranks[i]];if(color){const swatch=el('span',undefined,'rank-swatch');swatch.style.backgroundColor=color;c.prepend(swatch);}});view.append(cards);}else if(['characters','places','lore','specimens'].includes(section)||m.module!=='white-sand'&&selected.renderer==='cards')view.append(browsableSection(m,section));else view.append(grid(m.sections[section]??[]));}
function glossaryEntry(){
 const m=model.modules.find(m=>m.workId===routeState.workId),entries=m?.sections.glossary?.filter(g=>g.id===routeState.id)??[];
 if(!entries.length||!model.entities.has(routeState.id)){view.append(heading('Glossary','Entry unavailable','This entry is not available at the current reading checkpoint.'),anchor('Return to search','#search','entity-link'));return;}
 view.append(heading('Glossary',entries[0].name,model.entities.get(m.workId).name));
 for(const g of entries){const row=el('article',undefined,'glossary-row');row.append(el('h2',g.name),el('p',g.category??'','small'),el('p',g.definition));if(g.variants.length)row.append(el('p','Also listed as '+g.variants.join(' · '),'small'));for(const n of [...g.nav,...g.related])if(n.targetId&&model.entities.has(n.targetId))row.append(anchor(n.label+' →',entityHref(n.targetId)),el('p'));if(g.references.length)row.append(references(g.references));if(model.entities.get(g.id)?.privateReferences?.length)row.append(privateReferences(model.entities.get(g.id).privateReferences));view.append(row);}
 view.append(anchor('Open encyclopedia page',entityHref(routeState.id),'entity-link'),el('p'),button('Open '+model.entities.get(m.workId).name+' companion',()=>goCompanion(m.workId)),el('p'),anchor('Return to search','#search'));
}
function render(){clearMilestonePreview();searchUI.navigateAway();view.replaceChildren();delete view.dataset.companionTheme;for(const a of document.querySelectorAll('[data-route]')){if(a.dataset.route===route||route==='entity'&&a.dataset.route==='universe')a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}if(route==='universe')universe();else if(route==='entity')encyclopedia();else if(route==='companion')companion();else if(route==='search'){view.append(heading('Discovery','Search','Results respect your selected reading checkpoints.'));searchUI.render(view);}else if(route==='glossary')glossaryEntry();else library();}
function focusHeading(scroll=true){const h=view.querySelector('h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true});if(scroll)window.scrollTo({top:0,behavior:'instant'});}}
function navigate(event){closeDialogs();graphInitial=null;const previous=route;routeState=universeAPI.parseRoute(location.hash);route=routeState.route;if(route==='companion'&&previous!=='companion')section=null;render();reading();if(event||['entity','universe','search','glossary'].includes(route))focusHeading();}
// A fragment-only skip link must not enter the application's hash router.
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();document.getElementById('main').focus();});
document.getElementById('close-detail').addEventListener('click',()=>detail.close());document.getElementById('close-art').addEventListener('click',()=>artView.close());detail.addEventListener('close',()=>{if(detail.open)return;if(lastDetailTrigger?.isConnected)lastDetailTrigger.focus();lastDetailTrigger=null;document.getElementById('detail-body').replaceChildren();document.getElementById('detail-title').textContent='';});artView.addEventListener('close',()=>{if(artView.open)return;if(lastArtTrigger?.isConnected)lastArtTrigger.focus();lastArtTrigger=null;document.getElementById('art-body').replaceChildren();document.getElementById('art-title').textContent='';});window.addEventListener('storage',e=>{if(e.key===profileAPI.KEY||e.key===null)updateProfile(profileStore.refresh(),{external:true});});window.addEventListener('pageshow',e=>{if(e.persisted){setWiderConsent(false);updateProfile(profileStore.refresh(),{external:true});}});window.addEventListener('hashchange',navigate);navigate();
})();