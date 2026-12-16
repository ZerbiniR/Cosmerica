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
// Fixed collection geometry; placeholders use only projected entity type.
const placeholderPaths={character:'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21v-3a8 8 0 0 1 16 0v3',faction:'M9 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM2 20v-3a7 7 0 0 1 14 0v3M16 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 4 5v2',location:'M12 22s7-8 7-13a7 7 0 1 0-14 0c0 5 7 13 7 13ZM12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',world:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20Z',creature:'M12 13c-3 0-7 4-7 6s2 3 4 2l3-1 3 1c2 1 4 0 4-2s-4-6-7-6ZM5 7a2 3 0 1 0 0 6 2 3 0 0 0 0-6ZM10 2a2 3 0 1 0 0 6 2 3 0 0 0 0-6ZM16 3a2 3 0 1 0 0 6 2 3 0 0 0 0-6ZM20 8a2 3 0 1 0 0 6 2 3 0 0 0 0-6Z',flora:'M12 22V8M12 15C2 15 2 4 2 4c8 0 10 5 10 11ZM12 12c0-7 6-9 10-9 0 7-4 9-10 9Z',artifact:'M3 8l4-5h10l4 5-9 13ZM3 8h18M7 3l5 18 5-18','magic-system':'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z',default:'M12 5C9 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 1Zm0 0v15'};
function cardPlaceholder(type){
 const media=el('span',undefined,'entry-media entry-placeholder');media.dataset.placeholder=type;media.setAttribute('aria-hidden','true');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('focusable','false');p.setAttribute('d',placeholderPaths[type]??placeholderPaths.default);svg.append(p);media.append(svg);return media;
}
const textCollections=new Set(['ranks','professions','aons','chronology','literature']);
// Text-only profiles are explicit, never inferred from search results or hidden art.
function collectionMedia(collection,entries){return !textCollections.has(collection)||entries.some(e=>api.primaryArt(e))?'illustrated':'text';}
// C07.9g.4b — one presentation primitive for projected entities and results.
 // Activation, classification, ordering and secondary links remain host-owned.
function entityPresentation(host,e,{variant,title,classification,role,excerpt,workNames=[],includeMedia=true,mediaSlot=true,accessibleName=title}){
 const result=variant==='result';
 host.dataset.entityPresentation=variant;
 host.setAttribute('aria-label',accessibleName);
 // Only projected, visible artwork is eligible. Missing art receives a neutral type placeholder in illustrated collections. Relationship search results remain unchanged.
 const portrait=includeMedia?api.primaryArt(e):null;
 if(portrait){
  const img=image(portrait);img.alt='';
  if(result){
   img.removeAttribute('fetchpriority');
   const orient=()=>{if(img.naturalWidth&&img.naturalHeight)img.dataset.mediaOrientation=img.naturalWidth<img.naturalHeight?'portrait':img.naturalWidth>img.naturalHeight?'landscape':'square';};
   img.addEventListener('load',orient,{once:true});if(img.complete)orient();
   host.append(img);
  }else{
   // Presentation metadata is derived only from the already visible asset.
   // Unknown or information-bearing families fail closed to uncropped media.
   const path=portrait.path??'',illustration=/^assets\/(?:white-sand\/(?:portraits|factions|locations|specimens)|elantris\/(?:characters|factions|environments|concepts|artifacts|magic))\//.test(path);
   const portraitFamily=/^assets\/(?:white-sand\/portraits\/\d+\.jpg|elantris\/characters\/[a-z0-9-]+\.webp)$/.test(path);
   const media=el('span',undefined,'entry-media');media.dataset.mediaFit=illustration?'cover':'contain';
   media.dataset.mediaOrientation=portraitFamily||path.includes('white-sand/factions/')?'portrait':'landscape';
   if(portraitFamily)media.dataset.portraitFamily='true';
   const orient=()=>{if(!img.naturalWidth||!img.naturalHeight)return;
    const ratio=img.naturalWidth/img.naturalHeight;
    media.dataset.mediaOrientation=ratio<.95?'portrait':ratio>1.05?'landscape':'square';
    media.style.setProperty('--entry-source-ratio',String(ratio));
   };
   img.addEventListener('load',orient,{once:true});if(img.complete)orient();
   media.dataset.effectiveFit=media.dataset.mediaFit;
   media.append(img);host.append(media);
  }
 }else if(!result&&mediaSlot)host.append(cardPlaceholder(e.type));
 const copy=el('span',undefined,result?'search-result-copy':'entry-content');
 if(classification||!result)copy.append(el('span',classification??'',result?'small':'small entry-classification'));
 copy.append(el('strong',title));
 if(role||!result)copy.append(el('span',role??'',result?'small':'small entry-role'));
 if(excerpt||!result)copy.append(el('span',excerpt??'',result?'search-snippet':'entry-description'));
 if(workNames.length)copy.append(el('span',workNames.join(' · '),'small'));
 host.append(copy);return host;
}
// C07.9g.4e: host-owned native navigation and spoiler-safe feedback.
function feedbackState(kind,text,cls='muted'){const n=el('p',text,cls);n.dataset.feedbackState=kind;return n;}
function navigationCard(host,{title,description,variant,action}){
 host.dataset.navigationCard=variant;
 if(variant==='companion')host.append(el('h2',title),el('p',description));
 else host.append(el('strong',title),el('span',description,'small'));
 if(action)host.append(action);return host;
}
function focusReading(id){
 const target=document.getElementById(id);if(!target)return;
 let closed=null;for(let parent=target.parentElement;parent;parent=parent.parentElement)if(parent.matches('details:not([open])'))closed=parent;
 (closed?.querySelector('summary')??target).focus({preventScroll:true});
}
function dialogTheme(dialog,theme){
 dialog.dataset.cosTheme=theme==='sel'||theme==='taldain'?theme:'neutral';
}
for(const d of [detail,artView,consentDialog])d.dataset.dialogFrame=d.id;
function heading(k,title,description){const n=el('div',undefined,'shared-heading');n.append(el('p',k,'eyebrow'),el('h1',title),title==='Entry unavailable'||title==='Companion unavailable'?feedbackState('unavailable',description):el('p',description,'muted'));return n;}
function closeDialogs(){quickReading.close();clearMilestonePreview();lastDetailTrigger=null;lastArtTrigger=null;if(consentDialog.open)consentDialog.close();if(artView.open)artView.close();if(detail.open)detail.close();document.getElementById('art-body').replaceChildren();document.getElementById('art-title').textContent='';delete artView.dataset.cosTheme;clearDetailContent();}
const searchSession=window.CosmericaSearch.create(model);
// Read-only query surface for the C05.3 interface; the index is rebuilt atomically on profile changes.
window.CosmericaSearchSession=Object.freeze({query:searchSession.query,suggest:searchSession.suggest});
const searchUI=window.CosmericaSearchUI.create({host:document.getElementById('global-search'),session:searchSession,getModel:()=>model,presentEntity:entityPresentation,feedbackState,onSearch:()=>{if(location.hash==='#search')render();else location.hash='search';},onEntity:id=>{const hash=entityHref(id);if(location.hash===hash)render();else location.hash=hash;}});
function rebuildProjection(){
 const active=document.activeElement;closeDialogs();graphInitial=null;model=api.project(data,profile,{widerCosmere});searchSession.replace(model);searchUI.profileChanged();render();if(active&&(!active.isConnected||active.closest('dialog')&&!active.closest('dialog').open))focusHeading(false);
}
function updateProfile(next,{external=false,reset=false}={}){
 if(external)quickReading.close();
 const journeyOpener=journeyUI.close({external});
 const changed=JSON.stringify(profile)!==JSON.stringify(next.profile);
 const downgraded=data.bundle.editions.some(e=>{const order=id=>e.checkpoints.find(c=>c.id===id)?.order??0;return order(next.profile[e.id])<order(profile[e.id]);});
 const revoked=widerCosmere&&(reset||downgraded);
 if(revoked)widerCosmere=false;
 saved=next;profile=next.profile;
 if(changed||revoked)rebuildProjection();
 reading();journeyUI.restoreFocus(journeyOpener);
}
function setWiderConsent(value){
 if(value!==true&&value!==false)return;
 if(value!==widerCosmere){widerCosmere=value;rebuildProjection();}
 else if(consentDialog.open)consentDialog.close();
 reading();focusReading('wider-consent-toggle');
}
document.getElementById('confirm-wider-consent').addEventListener('click',()=>{if(consentDialog.open)setWiderConsent(true);});
document.getElementById('cancel-wider-consent').addEventListener('click',()=>consentDialog.close());
consentDialog.addEventListener('close',()=>{if(document.activeElement===document.body||consentDialog.contains(document.activeElement))focusReading('wider-consent-toggle');});

const journeyUI=window.CosmericaReadingJourney.create({getCheckpoint:id=>profile[id],onApply:(edition,id)=>{
 const fresh=profileStore.refresh();if(JSON.stringify(fresh.profile)!==JSON.stringify(profile)){updateProfile(fresh,{external:true});return;}
 if(!edition.checkpoints.some(c=>c.id===id))return;
 const opener=journeyUI.close();updateProfile(profileStore.set(edition.id,id));journeyUI.restoreFocus(opener);
}});
const quickReading=window.CosmericaReadingJourney.quickAccess({editor:journeyUI,getEditions:()=>companionAPI.editionsFor(model,null),getCheckpoint:id=>profile[id],getCurrentWork:()=>route==='companion'?currentWork:null,profileHref:'#reading-journey',getWiderConsent:()=>widerCosmere,getSafetyNote:()=>document.querySelector('.preview-bar .reading-safety-note').textContent,getStorageStatus:()=>saved.state==='unavailable'?'Local storage unavailable. Changes apply to this session only; older saved progress may remain.':saved.state==='invalid'||saved.state==='repaired'?'Unrecognized saved progress was ignored.':''});
function clearMilestonePreview(){journeyUI.close();}
function exactReadingRow(e){
 const row=el('div',undefined,'reading-row'),label=el('label',e.label+' reading progress'),select=el('select');
 select.id='reading-'+e.id.replace(/[^a-z0-9-]/g,'-');label.htmlFor=select.id;
 for(const c of [...e.checkpoints].sort((a,b)=>a.order-b.order)){const op=el('option',c.label);op.value=c.id;select.append(op);}
 select.value=profile[e.id]??e.checkpoints.find(c=>c.order===0).id;
 row.append(label,select);
 select.addEventListener('change',()=>updateProfile(profileStore.set(e.id,select.value)));
 return row;
}


function reading(){
 const host=document.getElementById('reading'),active=document.activeElement?.id;
 const isCompanion=route==='companion'&&Boolean(companionAPI.resolve(model,routeState.workId,routeState.invalid)),isProfile=route==='reading-journey';
 const settingsOpen=isProfile&&host.dataset.readingLayout==='profile'&&(document.getElementById('journey-settings')?.open??false);
 clearMilestonePreview();host.replaceChildren();
 host.dataset.readingLayout=isCompanion?'companion':isProfile?'profile':'global';
 const status=el('p',undefined,'small');status.id='reading-profile-status';status.setAttribute('role','status');
 const messages={empty:'No saved progress. Starting checkpoints apply.',loaded:'Reading progress restored from this browser.',saved:'Reading progress saved in this browser.',repaired:'Unrecognized saved checkpoints were ignored.',invalid:'Invalid saved progress was ignored. Starting checkpoints apply.',unavailable:'Local storage unavailable. Changes apply to this session only; older saved progress may remain.'};
 status.textContent=messages[saved.state]??messages.empty;status.dataset.feedbackState=saved.state==='unavailable'?'storage-unavailable':'storage-status';
 if(!isProfile&&['empty','loaded','saved'].includes(saved.state))status.classList.add('routine-storage-status');
 const message=el('p',isProfile?(widerCosmere?'Wider-Cosmere spoilers are enabled for this session. Reading prerequisites still apply.':'Wider-Cosmere spoilers are off. Completing a book does not enable them.'):(widerCosmere?'Wider-Cosmere spoilers enabled for this session.':'Wider-Cosmere spoilers off.'),'small');
 message.id='wider-consent-status';message.dataset.feedbackState='consent-status';message.dataset.consent=widerCosmere?'enabled':'off';message.setAttribute('role','status');message.hidden=!isProfile&&!widerCosmere;
 const alerts=el('div',undefined,'global-reading-status');alerts.append(status,message);
 if(isCompanion||isProfile){
  const editions=companionAPI.editionsFor(model,isCompanion?currentWork:null),positions=el('div',undefined,'global-reading-positions');
  for(const e of editions){const summary=journeyUI.summary(e,{compact:isCompanion});positions.append(summary??(journeyUI.supports(e)?el('p',e.label+' progress unavailable: invalid checkpoint data.','small'):exactReadingRow(e)));}
  if(isProfile)host.append(el('h2','Reading positions','reading-profile-heading'));
  host.append(positions);
 }
 host.append(alerts);
 host.dataset.quiet=String(!isProfile&&!isCompanion&&!widerCosmere&&['empty','loaded','saved'].includes(saved.state));
 if(isProfile){
  host.append(el('p',document.querySelector('.preview-bar .reading-safety-note').textContent,'muted small reading-profile-safety'));
  const actions=el('div',undefined,'reading-profile-actions'),reset=button('Reset all reading progress',()=>updateProfile(profileStore.reset(),{reset:true}));reset.id='reset-reading-profile';actions.append(reset);
  const consent=el('div',undefined,'wider-consent-panel'),toggle=button(widerCosmere?'Disable wider-Cosmere spoilers':'Enable wider-Cosmere spoilers',()=>{if(widerCosmere)setWiderConsent(false);else{clearMilestonePreview();consentDialog.showModal();}});toggle.id='wider-consent-toggle';consent.append(toggle);
  const settings=el('details',undefined,'journey-settings');settings.id='journey-settings';settings.open=settingsOpen;
  settings.append(el('summary','Reading settings'),el('p','Progress is stored in this browser when supported. Wider-Cosmere consent applies to this session only.','small'),actions,consent);host.append(settings);
 }
 if(active?.startsWith('reading-')||active==='reset-reading-profile'||active==='wider-consent-toggle')focusReading(active);
}

function card(id,variant='gallery',mediaSlot=true){
 const e=model.entities.get(id);if(!e)return null;
 const n=button('',()=>openDetail(id,n),'entry');
 return entityPresentation(n,e,{variant,mediaSlot,title:e.name,classification:e.group??typeNames[e.type]??e.type,role:e.role,excerpt:e.description});
}
function galleryProfile(collection){return collection==='characters'||collection==='white-sand-groups'?'portrait':['places','locations','worlds'].includes(collection)?'wide':'landscape';}
function grid(ids,variant='gallery',collection='',allIds=ids){const n=el('div',undefined,'entry-grid');n.dataset.galleryProfile=galleryProfile(collection);n.dataset.cardMedia=collectionMedia(collection,allIds.map(id=>model.entities.get(id)).filter(Boolean));for(const id of [...new Set(ids)]){const c=card(id,variant,n.dataset.cardMedia==='illustrated');if(c)n.append(c);}if(!n.childElementCount)n.append(feedbackState('empty-collection','No entries available at this reading checkpoint.'));return n;}
function openArt(a,trigger){clearMilestonePreview();lastArtTrigger=trigger;dialogTheme(artView,detail.open?detail.dataset.cosTheme:route==='companion'?view.dataset.companionTheme:null);document.getElementById('art-title').textContent=a.stateLabel?a.title+' — '+a.stateLabel:a.title;const body=document.getElementById('art-body');body.replaceChildren(image(a,true));if(a.caption)body.append(el('p',a.caption));artView.showModal();document.getElementById('close-art').focus();}
function references(refs){const d=el('details');d.append(el('summary','References (may contain spoilers)'));for(const r of refs){const a=anchor((r.label??'External reference')+' ↗',r.url);a.target='_blank';a.rel='noopener noreferrer';const row=el('p');row.append(a);d.append(row);}return d;}
function privateReferences(refs){const d=el('details');d.append(el('summary','Edition sources'));for(const r of refs)d.append(el('p',r.citation+' · '+r.locator,'small'));return d;}
function entityHref(id){return '#entity/'+id;}

function stateOverview(host,e){
 if(!Object.hasOwn(e,'primaryArt'))return;
 const box=el('section',undefined,'character-state');if(e.state)box.append(el('p',e.state.label,'eyebrow'));
 let selected=e.primaryArt;
 const preview=button('',()=>{if(selected)openArt(selected,preview);},'art-button current-portrait');
 const empty=feedbackState('no-current-portrait','No current portrait available at this reading position.','small');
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

// Entity Experience: shared projected content blocks. Hosts retain navigation,
// modal lifecycle, source placement and the accepted fact presentation policy.
function appendSources(host,external,edition){
 if(external?.length)host.append(references(external));
 if(edition?.length)host.append(privateReferences(edition));
}
function appendDetails(host,presentation){
 if(!presentation.rows.length)return;
 if(presentation.kind==='fields'){
  const dl=el('dl',undefined,'details-list');
  for(const f of presentation.rows)dl.append(el('dt',f.label),el('dd',f.value));
  host.append(dl);return;
 }
 const root=el('div',undefined,'text-fact-groups');
 for(const f of presentation.rows){const group=el('div',undefined,'text-fact-group');group.append(el('h3',f.label));for(const value of f.values)group.append(el('p',value));root.append(group);}
 host.append(root);
}
function entityExperience(host,e,{context,facts}){
 host.dataset.entityExperience=context;
 if(context==='page')host.append(el('h2','Overview'));
 if(e.description)host.append(el('p',e.description));
 else if(context==='page')host.append(el('p','No overview available at this reading checkpoint.','muted'));
 if(e.aliases.length)host.append(el('p','Also known as: '+e.aliases.join(', '),'muted'));
 stateOverview(host,e);appendDetails(host,facts);
 if(context==='modal'&&!Object.hasOwn(e,'primaryArt'))artworkGallery(host,e);
 if(context==='page')appendSources(host,e.references,e.privateReferences);
}
function relatedEntry(l,action){
 const row=el('div',undefined,'link-row');
 row.append(action(l),el('span',' · '+l.type+(l.direction==='incoming'?' (incoming)':''),'small'));
 if(l.description)row.append(el('p',l.description,'muted'));
 return row;
}
function glossaryContent(g,{context,titleAction,relatedActions,editionReferences}){
 const row=el('article',undefined,'glossary-row');
 if(context==='page')row.append(el('h2',g.name),el('p',g.category??'','small'));
 else row.append(titleAction(g),el('span',' · '+(g.category??''),'small'));
 row.append(el('p',g.definition));if(g.variants.length)row.append(el('p','Also listed as '+g.variants.join(' · '),'small'));
 relatedActions(row,[...g.nav,...g.related]);
 appendSources(row,g.references,editionReferences);
 return row;
}
function clearDetailContent(){
 const body=document.getElementById('detail-body');body.replaceChildren();delete body.dataset.entityExperience;
 document.getElementById('detail-title').textContent='';
 detail.querySelector('.entity-primary-action')?.remove();delete detail.dataset.cosTheme;
}
function openDetail(id,trigger){
 clearMilestonePreview();const e=model.entities.get(id);if(!e)return;
 if(!detail.open)lastDetailTrigger=trigger;
 clearDetailContent();dialogTheme(detail,route==='companion'?view.dataset.companionTheme:null);document.getElementById('detail-title').textContent=e.name;
 // The one existing full-page link is now in the sticky identity header,
 // continuously reachable even in long dossiers; no duplicate link or stack.
 const full=anchor('Open encyclopedia page',entityHref(e.id),'entity-link entity-primary-action');
 detail.querySelector('.dialog-head').append(full);
 const body=document.getElementById('detail-body');body.append(el('p',typeNames[e.type]??e.type,'eyebrow'));if(e.role)body.append(el('p',e.role));
 entityExperience(body,e,{context:'modal',facts:companionAPI.factPresentation(e)});
 if(e.links.length){body.append(el('h3','Related entries'));for(const l of e.links)body.append(relatedEntry(l,x=>button(x.name,()=>openDetail(x.targetId,null))));}
 appendSources(body,e.references,e.privateReferences);
 if(route==='companion'&&model.modules.find(m=>m.workId===currentWork)?.sections.graph?.includes(id)){body.append(button(currentWork==='work:white-sand'?'Explore character relationships':'Explore relationships',()=>{closeDialogs();graphInitial=id;section='graph';render();view.querySelector('button[aria-pressed="true"]')?.focus();}));}
 body.append(el('p',e.privateReferences?.length?'Edition references are limited to facts visible at this checkpoint.':(/^[a-z-]+:elantris-/.test(e.id)?'Only knowledge available at your reading checkpoint is shown.':'Migrated from the original codex. External sources may contain spoilers.'),'small'));
 if(!detail.open)detail.showModal();document.getElementById('close-detail').focus();
}
function goCompanion(workId){const hash=companionAPI.companionHref(workId);if(location.hash===hash){section=null;render();}else location.hash=hash;}
function pendingCatalogueCard(title,kind,status,id){
 const item=el('article',undefined,'catalogue-pending-card');
 if(id)item.dataset.catalogueId=id;
 item.dataset.availability='pending';
 const label=el('p',undefined,'catalogue-pending-status');
 const mark=el('span','–','catalogue-pending-mark');mark.setAttribute('aria-hidden','true');
 label.append(mark,document.createTextNode(status));
 item.append(label,el('h4',title,'catalogue-card-title'),el('p',kind.replace(/-/g,' '),'catalogue-card-kind'));
 return item;
}
function library(){
 view.append(heading('Literary companions','Library','Find a Cosmere work and open its reading companion when available.'));
 const bibliography=window.CosmericaBibliography;
 if(!bibliography?.libraryCatalogue){view.append(feedbackState('unavailable','The Library catalogue is unavailable.'));return;}
 const entries=bibliography.libraryCatalogue(data.works.map(w=>w.id));
 const supplementary=bibliography.supplementaryCatalogue();
 const available=entries.filter(e=>e.companionStatus==='available').length;
 const intro=el('p',entries.length+' works and collections · '+available+' companions available','muted library-summary');
 const root=el('div',undefined,'library-catalogue'),controls=el('div',undefined,'library-controls');
 const searchLabel=el('label','Find a title','library-field'),search=el('input');search.type='search';search.id='library-title-search';search.placeholder='Find a title…';searchLabel.htmlFor=search.id;
 const filters=el('div',undefined,'library-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Companion availability');
 let status='all';const buttons=new Map();
 for(const [key,label] of [['all','All'],['available','Available'],['pending','Pending']]){
  const b=button(label,()=>{status=key;refresh();});buttons.set(key,b);filters.append(b);
 }
 const groupingLabel=el('label','Group by','library-field'),grouping=el('select');grouping.id='library-grouping';groupingLabel.htmlFor=grouping.id;
 for(const [value,label] of [['world','By world'],['title','Title A–Z']]){const op=el('option',label);op.value=value;grouping.append(op);}
 
 const clear=button('Clear',()=>{search.value='';refresh();search.focus();});clear.setAttribute('aria-label','Clear title search');
 const reset=button('Reset',()=>{search.value='';status='all';grouping.value='world';refresh();});reset.setAttribute('aria-label','Reset filters');
 const searchField=el('div',undefined,'library-control-field'),searchRow=el('div',undefined,'library-control-row');searchRow.append(search,clear);searchField.append(searchLabel,searchRow);
 const groupField=el('div',undefined,'library-control-field'),groupRow=el('div',undefined,'library-control-row');groupRow.append(grouping,reset);groupField.append(groupingLabel,groupRow);
 controls.append(searchField,filters,groupField);
 const count=el('p',undefined,'muted library-result-count');count.setAttribute('role','status');count.setAttribute('aria-live','polite');
 const results=el('div',undefined,'library-results');
 root.append(intro,controls,count,results);view.append(root);
 const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").toLocaleLowerCase('en').trim();
 const bookCard=(e,level=3,supp=false)=>{
  const live=!supp&&e.companionStatus==='available',work=live?model.works.find(w=>w.id===e.id):null,resolved=work&&companionAPI.resolve(model,e.id);
  const item=el('article',undefined,'library-work-card');item.dataset.availability=live?'available':supp?'scope-pending':'pending';
  if(e.id)item.dataset.catalogueId=e.id;
  if(live)item.dataset.workId=e.id;
  const symbol=el('span','', 'library-book-symbol');symbol.setAttribute('aria-hidden','true');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 40 52');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.5');
  for(const [tag,attrs] of [['rect',{x:7,y:3,width:27,height:45,rx:3}],['path',{d:'M12 3v45M17 14h12M17 19h9M17 38h12'}]]){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);}symbol.append(svg);
  const body=el('div',undefined,'library-card-body'),kind=el('p',(e.type??e.classification).replace(/-/g,' ')+' · Published','library-card-kind'),title=el('h'+level,e.title,'library-card-title');
  const label=el('p',supp?'Scope pending':live?(resolved?'Companion available':'Companion currently unavailable'):'Pending creation','library-card-status');
  body.append(kind,title,label);
  if(grouping.value==='title'&&!supp){const metadata=[e.world,e.series,e.subgroup].filter(Boolean).join(' · ');if(metadata)body.append(el('p',metadata,'library-card-context'));}
  const footer=el('div',undefined,'library-card-actions');
  if(resolved){
   const editions=companionAPI.editionsFor(model,e.id);
   for(const edition of editions){const position=edition.checkpoints?.find(c=>c.id===profile[edition.id])??edition.checkpoints?.find(c=>c.order===0);if(position)footer.append(el('p',(editions.length>1?edition.label+' · ':'Reading position: ')+position.label,'library-position'));}
   const links=el('div',undefined,'library-action-row');links.append(button('Open shared companion',()=>goCompanion(e.id),'library-open'));
   if(!window.CosmericaStandalone&&typeof work.companionPath==='string'&&/^books\/[a-z0-9-]+\/index\.html$/.test(work.companionPath)){const original=anchor('Original',work.companionPath,'library-original');original.setAttribute('aria-label','Open original companion');links.append(original);}footer.append(links);
  }
  body.append(footer);item.append(symbol,body);return item;
 };
 function gridFor(items,level,supp=false){const grid=el('div',undefined,'library-grid');for(const e of items)grid.append(bookCard(e,level,supp));return grid;}
 function sectionFor(label){const section=el('section',undefined,'library-section');section.setAttribute('aria-label',label);section.append(el('h2',label));results.append(section);return section;}
 function subdivide(host,items,level,key,next){const names=[...new Set(items.map(e=>e[key]))];for(const name of names){const matching=items.filter(e=>e[key]===name);if(!name){next(host,matching,level);continue;}const sub=el('div',undefined,'library-subgroup');sub.append(el('h'+level,name));next(sub,matching,level+1);host.append(sub);}}
 function refresh(){
  root.dataset.grouping=grouping.value;
  for(const [k,b] of buttons)b.setAttribute('aria-pressed',String(k===status));
  const q=normalize(search.value),match=e=>normalize(e.title).includes(q);
  const filtered=entries.filter(e=>match(e)&&(status==='all'||(status==='available'?e.companionStatus==='available':e.companionStatus==='pending-creation')));
  const related=status==='all'?supplementary.filter(match):[];
  count.textContent=filtered.length+' of '+entries.length+' works and collections'+(related.length?' · '+related.length+' supplementary publications':'');
  results.replaceChildren();
  if(grouping.value==='title'&&filtered.length)sectionFor('All titles').append(gridFor([...filtered].sort((a,b)=>a.title.localeCompare(b.title,'en')||a.id.localeCompare(b.id,'en')),3));
  else if(grouping.value==='world'){
   const worlds=[...new Set(filtered.map(e=>e.world).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'en'));
   for(const world of worlds){const section=sectionFor(world);subdivide(section,filtered.filter(e=>e.world===world),3,'series',(host,items,level)=>subdivide(host,items,level,'subgroup',(container,list,titleLevel)=>container.append(gridFor(list,titleLevel))));}
   const unspecified=filtered.filter(e=>!e.world&&e.category!=='collection'),collections=filtered.filter(e=>e.category==='collection');
   if(unspecified.length)sectionFor('World not specified').append(gridFor(unspecified,3));
   if(collections.length)sectionFor('Collections').append(gridFor(collections,3));
  }
  if(related.length){const section=sectionFor('Supplementary publications');section.append(el('p','Related publications and adaptations. Companion scope is not yet established.','muted'),gridFor(related,3,true));}
  if(!filtered.length&&!related.length)results.append(feedbackState('empty-collection','No matching titles. Try another title or reset filters.'));
 }
 search.addEventListener('input',refresh);grouping.addEventListener('change',refresh);refresh();
}

function encyclopediaCard(e,mediaSlot){
 return entityPresentation(anchor('',entityHref(e.id),'entry encyclopedia-entry'),e,{variant:'gallery',mediaSlot,title:e.name,classification:typeNames[e.type]??e.type,role:e.role,excerpt:e.description});
}
function encyclopediaGrid(entries,collection){const grid=el('div',undefined,'entry-grid');grid.dataset.galleryProfile=galleryProfile(collection);grid.dataset.cardMedia=collectionMedia(collection,entries);for(const e of entries)grid.append(encyclopediaCard(e,grid.dataset.cardMedia==='illustrated'));return grid;}
function pendingWorldDirectory(names){
 const section=el('section',undefined,'catalogue-section');section.setAttribute('aria-label','World guides pending creation');
 section.append(el('h2','World guides pending creation'),el('p','These worlds are listed for orientation only. Their guides are not available yet.','muted catalogue-intro'));
 const group=el('div',undefined,'catalogue-group');group.append(el('h3','Pending worlds','catalogue-group-title'));
 const cards=el('div',undefined,'catalogue-grid');
 for(const name of names){const card=pendingCatalogueCard(name,'World','Not available yet');card.dataset.worldDirectory='pending';cards.append(card);}
 group.append(cards);section.append(group);return section;
}
function universe(){
 const cats=universeAPI.browse(model),active=cats.find(c=>c.id===routeState.category);
 const pendingWorlds=window.CosmericaWorldDirectory?.pendingNames??[];
 view.append(heading('Interconnected knowledge',active?active.label:'Universe',active?'Browse entries available at your current reading checkpoint.':'Explore worlds, people, magic and material culture through a shared encyclopedia.'));
 if(active){
  view.append(anchor('All Universe categories','#universe','entity-link'),el('p',active.entries.length+' visible entries','muted'));
  if(active.entries.length)view.append(encyclopediaGrid(active.entries,active.id));else view.append(feedbackState('empty-collection','No entries available at this reading checkpoint.','notice'));
  if(active.id==='worlds'&&pendingWorlds.length)view.append(pendingWorldDirectory(pendingWorlds));
  return;
 }
 const nav=el('nav',undefined,'universe-categories');nav.setAttribute('aria-label','Universe categories');
 for(const c of cats){const n=anchor('','#universe/'+c.id,'universe-category');nav.append(navigationCard(n,{variant:'category',title:c.label,description:c.entries.length+' visible '+(c.entries.length===1?'entry':'entries')+(c.id==='worlds'&&pendingWorlds.length?' · '+pendingWorlds.length+' guides pending':'')}));}view.append(nav);
 if(pendingWorlds.length)view.append(pendingWorldDirectory(pendingWorlds));
}
function encyclopedia(){
 const page=universeAPI.entityPage(model,routeState.id);
 if(!page){view.append(heading('Encyclopedia','Entry unavailable','This entry is not available at the current reading checkpoint.'),anchor('Return to Universe','#universe','entity-link'));return;}
 const e=page.entity,crumb=el('nav',undefined,'entity-breadcrumb');crumb.setAttribute('aria-label','Encyclopedia breadcrumb');crumb.append(anchor('Universe','#universe'),el('span',' / '),anchor(page.category.label,'#universe/'+page.category.id));view.append(crumb,heading(typeNames[e.type]??e.type,e.name,e.role||''));
 const main=el('div',undefined,'entity-layout'),summary=el('section',undefined,'entity-overview');
 entityExperience(summary,e,{context:'page',facts:companionAPI.factPresentation(e)});
 main.append(summary);
 if(e.art.length&&!Object.hasOwn(e,'primaryArt')){const gallery=el('section',undefined,'entity-gallery');gallery.append(el('h2','Illustrations'));artworkGallery(gallery,e,'h2');main.append(gallery);}
 view.append(main);
 if(page.related.length){const section=el('section',undefined,'entity-related');section.append(el('h2','Related entries'));for(const g of page.related){const group=el('section');group.append(el('h3',g.label));for(const l of g.entries)group.append(relatedEntry(l,x=>anchor(x.name,entityHref(x.targetId))));section.append(group);}view.append(section);}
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
 const toolbar=window.CosmericaExplorers.collectionControls(controls,{primary:[input],filters:m.module==='white-sand'||filter.options.length>1?[{control:filter,defaultValue:''}]:[],secondary:[...(sort?[sort]:[]),layout],onReset:update});
 function update(){toolbar.refresh();const p=window.CosmericaParity.sectionEntries(model,m,key,input.value,filter.value);count.textContent=p.ids.length+' / '+p.total+' entries';gallery.setAttribute('aria-pressed',String(!list));listButton.setAttribute('aria-pressed',String(list));const ids=sort?.value==='name'?[...p.ids].sort((a,b)=>model.entities.get(a).name.localeCompare(model.entities.get(b).name,'en')):p.ids;const cards=grid(ids,list?'list':'gallery',key,m.sections[key]??ids);if(list)cards.classList.add('entry-list');results.replaceChildren(cards);if(!p.ids.length)cards.replaceChildren(feedbackState('no-match','No matching entries.'));}
 input.addEventListener('input',update);filter.addEventListener('change',update);host.append(controls,count,results);update();return host;
}
function companion(){const resolved=companionAPI.resolve(model,routeState.workId,routeState.invalid);if(!resolved){currentWork=null;view.append(heading('Reading companion','Companion unavailable','This companion is not available at the current reading checkpoint.'),anchor('Return to Library','#library','entity-link'));return;}const {module:m,config}=resolved;if(currentWork!==m.workId){section=null;graphInitial=null;}currentWork=m.workId;const selected=companionAPI.selectSection(config,section);section=selected?.key??null;const e=model.entities.get(m.workId);view.dataset.companionTheme=config.theme;view.append(anchor('Return to Library','#library','entity-link companion-library-link'),heading('Reading companion',e.name,config.description));if(!selected){view.append(el('p','No sections are configured for this companion.','notice'));return;}const tabs=el('nav',undefined,'tabs');tabs.setAttribute('aria-label','Companion sections');for(const {key,label} of config.sections){const b=button(label,()=>{section=key;graphInitial=null;render();view.querySelector('button[aria-pressed="true"]')?.focus();});b.setAttribute('aria-pressed',String(key===section));tabs.append(b);}view.append(tabs,el('h2',selected.label));
if(m.module==='white-sand'&&section==='lore'&&m.sections.lore.includes('concept:white-sand-lore-white')){const cycle=el('section',undefined,'notice sand-cycle');cycle.append(el('h3','The sand cycle'));const stages=el('div',undefined,'sand-stages');for(const [title,description] of [['Charged','White grains'],['Spent','Use or liquid turns the grains black'],['Recharged','Sunlight restores their power']]){const stage=el('div');stage.append(el('strong',title),el('p',description));stages.append(stage);}cycle.append(stages,el('p',model.entities.get('concept:white-sand-lore-white').description),button('Open sand mastery reference',()=>openDetail('concept:white-sand-lore-white',document.activeElement)));view.append(cycle);}
if(selected.renderer==='white-sand-atlas'){view.append(el('p','Explore locations in the directory below. Cartographic illustrations are withheld in this public preview.','muted'));}
if(selected.renderer==='geography-directory'){view.append(window.CosmericaExplorers.geographyDirectory(m,model.entities,id=>openDetail(id,document.activeElement)));}
if(selected.renderer==='relative-timeline'){view.append(window.CosmericaExplorers.relativeTimeline(m,model.entities,id=>openDetail(id,document.activeElement)));const other=(m.sections.lore??[]).filter(id=>model.entities.get(id)?.type!=='event');if(other.length)view.append(grid(other));return;}
if(section==='aons'&&m.module==='elantris')view.append(el('p','Explore documented Aon names, meanings and uses. Glyphs are withheld pending independent visual review.','small'));
if(selected.renderer==='directed-network'){view.append(window.CosmericaExplorers.directedNetwork(m,model.entities,id=>openDetail(id,document.activeElement),graphInitial));return;}
if(selected.renderer==='network'){view.append(window.CosmericaExplorers.graphExplorer(m,model.entities,id=>openDetail(id,document.activeElement),graphInitial));return;}
if(selected.renderer==='glossary'){const controls=el('div',undefined,'explorer-controls'),query=el('input'),category=el('select'),approx=el('input'),toggle=el('label','Approximate spelling '),results=el('div'),count=el('p',undefined,'small');query.type='search';query.placeholder='Search glossary';query.setAttribute('aria-label','Search glossary');category.setAttribute('aria-label','Glossary category');for(const value of ['All',...new Set(m.sections.glossary.map(g=>g.category).filter(Boolean))]){const opt=el('option',value);opt.value=value;category.append(opt);}approx.type='checkbox';approx.checked=true;toggle.append(approx);count.setAttribute('role','status');const toolbar=window.CosmericaExplorers.collectionControls(controls,{primary:[query],filters:[{control:category,defaultValue:'All'},{control:approx,node:toggle,defaultValue:true}],onReset:()=>update()});view.append(controls,count,results);
 const update=()=>{toolbar.refresh();results.replaceChildren();const hints=m.glossaryHints??{};const matches=m.sections.glossary.filter(g=>category.value==='All'||g.category===category.value).map(g=>({g,score:window.CosmericaParity.glossaryScore(g,query.value,approx.checked,hints)})).filter(x=>Number.isFinite(x.score)).sort((a,b)=>a.score-b.score||a.g.name.localeCompare(b.g.name));count.textContent=matches.length+' / '+m.sections.glossary.length+' entries';if(!matches.length)results.append(feedbackState('no-match','No matching glossary entries.'));for(const {g} of matches){
 const row=glossaryContent(g,{context:'list',titleAction:term=>{const b=button(term.name,()=>openDetail(term.id,b));return b;},relatedActions:(host,entries)=>{
  const links=el('div',undefined,'tabs');for(const n of entries){const link=button(n.label+' →',()=>{if(n.targetId)openDetail(n.targetId,link);else{section='lore';render();const id=(m.sections.lore??[]).find(id=>model.entities.get(id).facts.some(f=>f.key==='lore-category'&&f.value===n.category));if(id)openDetail(id,null);}});links.append(link);}if(links.childElementCount)host.append(links);
 },editionReferences:model.entities.get(g.id)?.privateReferences});
 results.append(row);
 }};query.addEventListener('input',update);category.addEventListener('change',update);approx.addEventListener('change',update);update();}else if(selected.renderer==='ribbon-ranks'){const lookup=el('div',undefined,'notice'),label=el('label','Ribbon lookup: '),input=el('input');input.type='range';input.min='1';input.max='24';input.value='5';input.setAttribute('aria-label','Number of ribbons');const output=el('p');output.setAttribute('role','status');const update=()=>{const n=Number(input.value),names=m.sections.ranks.filter(id=>{const fs=model.entities.get(id).facts,get=k=>fs.find(f=>f.key===k)?.value;return typeof get('minimum-ribbons')==='number'&&n>=get('minimum-ribbons')&&(get('maximum-unbounded')||n<=get('maximum-ribbons'));}).map(id=>model.entities.get(id).name);output.textContent=n+' ribbons · '+(names.join(' · ')||'No permanent rank range shown');};input.addEventListener('input',update);label.append(input);lookup.append(label,output,el('p','Ranges overlap; ranks are awarded rather than calculated.','small'));update();view.append(lookup);const cards=grid(m.sections.ranks,'gallery','ranks');[...cards.children].forEach((c,i)=>{const color=m.rankColors[m.sections.ranks[i]];if(color){const swatch=el('span',undefined,'rank-swatch');swatch.style.backgroundColor=color;c.prepend(swatch);}});view.append(cards);}else if(['characters','places','lore','specimens'].includes(section)||m.module!=='white-sand'&&selected.renderer==='cards')view.append(browsableSection(m,section));else view.append(grid(m.sections[section]??[],'gallery',m.module==='white-sand'&&section==='groups'?'white-sand-groups':section));}
function glossaryEntry(){
 const m=model.modules.find(m=>m.workId===routeState.workId),entries=m?.sections.glossary?.filter(g=>g.id===routeState.id)??[];
 if(!entries.length||!model.entities.has(routeState.id)){view.append(heading('Glossary','Entry unavailable','This entry is not available at the current reading checkpoint.'),anchor('Return to search','#search','entity-link'));return;}
 view.append(heading('Glossary',entries[0].name,model.entities.get(m.workId).name));
 for(const g of entries)view.append(glossaryContent(g,{context:'page',relatedActions:(host,links)=>{for(const n of links)if(n.targetId&&model.entities.has(n.targetId))host.append(anchor(n.label+' →',entityHref(n.targetId)),el('p'));},editionReferences:model.entities.get(g.id)?.privateReferences}));
 view.append(anchor('Open encyclopedia page',entityHref(routeState.id),'entity-link'),el('p'),button('Open '+model.entities.get(m.workId).name+' companion',()=>goCompanion(m.workId)),el('p'),anchor('Return to search','#search'));
}
function render(){clearMilestonePreview();searchUI.navigateAway();const readingHost=document.getElementById('reading'),readingHome=document.querySelector('.preview-bar');if(readingHost.parentElement!==readingHome)readingHome.insertBefore(readingHost,readingHome.querySelector('p.muted'));view.replaceChildren();delete view.dataset.companionTheme;for(const a of document.querySelectorAll('[data-route]')){if(a.dataset.route===route||route==='entity'&&a.dataset.route==='universe')a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}if(route==='universe')universe();else if(route==='entity')encyclopedia();else if(route==='companion')companion();else if(route==='search'){view.append(heading('Discovery','Search','Results respect your selected reading checkpoints.'));searchUI.render(view);}else if(route==='reading-journey'){view.append(heading('Reading profile','My Reading Journey','Manage independent reading positions, storage and spoiler settings.'),readingHost);}else if(route==='glossary')glossaryEntry();else library();}
function focusHeading(scroll=true){const h=view.querySelector('h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true});if(scroll)window.scrollTo({top:0,behavior:'instant'});}}
function navigate(event){closeDialogs();graphInitial=null;const previous=route;routeState=universeAPI.parseRoute(location.hash);route=routeState.route;if(route==='companion'&&previous!=='companion')section=null;render();reading();if(event||['entity','universe','search','glossary','reading-journey'].includes(route))focusHeading();}
// A fragment-only skip link must not enter the application's hash router.
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();document.getElementById('main').focus();});
document.getElementById('close-detail').addEventListener('click',()=>detail.close());document.getElementById('close-art').addEventListener('click',()=>artView.close());detail.addEventListener('close',()=>{if(detail.open)return;if(lastDetailTrigger?.isConnected)lastDetailTrigger.focus();lastDetailTrigger=null;clearDetailContent();});artView.addEventListener('close',()=>{if(artView.open)return;if(lastArtTrigger?.isConnected)lastArtTrigger.focus();lastArtTrigger=null;document.getElementById('art-body').replaceChildren();document.getElementById('art-title').textContent='';delete artView.dataset.cosTheme;});window.addEventListener('storage',e=>{if(e.key===profileAPI.KEY||e.key===null)updateProfile(profileStore.refresh(),{external:true});});window.addEventListener('pageshow',e=>{if(e.persisted){setWiderConsent(false);updateProfile(profileStore.refresh(),{external:true});}});window.addEventListener('hashchange',navigate);navigate();
})();