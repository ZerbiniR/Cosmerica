'use strict';
(()=>{
// Edition adapters supply presentation only. The host owns persistence and spoiler projection.
const profileAPI=window.CosmericaReadingProfile;
const registry=new Map([
 ['edition:elantris-2015',Object.freeze({
  editionId:'edition:elantris-2015',workId:'work:elantris',title:'Elantris',prefix:'reading-elantris',theme:'sel',
  modes:Object.freeze([{id:'story',label:'Key events'},{id:'chapter',label:'Chapters'}]),
  precisionLabel:'Last completed chapter',
  groups:Object.freeze([['Before reading / Prologue',0,1],['Part One · Chapters 1–27',2,28],['Part Two · Chapters 28–54',29,55],['Part Three · Chapters 55–63',56,64],['Epilogue',65,65]]),
  shortcuts:Object.freeze([{key:'prologue',label:'Select completed prologue',checkpointId:'checkpoint:elantris-2015-prologue'}]),
  stages:edition=>profileAPI.milestones(edition)
 })],
 ['edition:white-sand-graphic-audio',Object.freeze({
  "editionId": "edition:white-sand-graphic-audio",
  "workId": "work:white-sand",
  "title": "White Sand",
  "prefix": "reading-white-sand",
  "theme": "taldain",
  "modes": [
    {
      "id": "story",
      "label": "Key events"
    }
  ],
  "groups": [],
  "shortcuts": [],
  "stages": [
    {
      "checkpointId": "checkpoint:white-sand-ga-start",
      "order": 0,
      "safeLabel": "Before listening",
      "revealedLabel": "Not started",
      "cue": null
    },
    {
      "checkpointId": "checkpoint:white-sand-ga-v1",
      "order": 1,
      "safeLabel": "Volume 1",
      "revealedLabel": "The Diem after the ambush",
      "cue": "Kenton survives the attack on the Sand Masters and forms an unlikely alliance with Khriss."
    },
    {
      "checkpointId": "checkpoint:white-sand-ga-v2",
      "order": 2,
      "safeLabel": "Volume 2",
      "revealedLabel": "A struggle to protect the Diem",
      "cue": "Kenton must use diplomacy to defend the remaining Sand Masters while facing opposition from the ruling council and threats from assassins."
    },
    {
      "checkpointId": "checkpoint:white-sand-ga-v3",
      "order": 3,
      "safeLabel": "Volume 3",
      "revealedLabel": "The final struggle",
      "cue": "Kenton confronts enemies within the guild and seeks the truth behind the ambush that killed his father."
    }
  ],
  "editionLabel": "GraphicAudio edition"
})]
]);
const adapterFor=edition=>registry.get(edition?.id)??null;
const supports=edition=>Boolean(adapterFor(edition));
const text=v=>typeof v==='string'&&v.trim().length>0;
function canonical(edition){
 if(!Array.isArray(edition?.checkpoints)||!edition.checkpoints.length)return null;
 if(edition.checkpoints.some(c=>!c||!text(c.id)||!text(c.label)||!Number.isInteger(c.order)||c.order<0))return null;
 const ordered=[...edition.checkpoints].sort((a,b)=>a.order-b.order);
 if(ordered[0].order!==0||new Set(ordered.map(c=>c.id)).size!==ordered.length||new Set(ordered.map(c=>c.order)).size!==ordered.length)return null;
 return ordered;
}
function validated(edition,adapter,ordered){
 if(!adapter||adapter.editionId!==edition.id||adapter.workId!==edition.workId||!text(adapter.title)||!text(adapter.prefix)||!/^reading-[a-z0-9-]+$/.test(adapter.prefix)||!text(adapter.theme))return null;
 const {modes,groups=[],shortcuts=[]}=adapter;
 if(!Array.isArray(shortcuts)||!Array.isArray(groups))return null;
 if(!Array.isArray(modes)||!modes.length||modes.some(m=>!m||!['story','chapter'].includes(m.id)||!text(m.label))||new Set(modes.map(m=>m.id)).size!==modes.length)return null;
 const hasStory=modes.some(m=>m.id==='story'),hasExact=modes.some(m=>m.id==='chapter');
 let stages=[];if(hasStory){
  try{stages=typeof adapter.stages==='function'?adapter.stages(edition):adapter.stages;}catch{return null;}
  if(!Array.isArray(stages)||!stages.length||stages.some((s,i)=>!s||!text(s.safeLabel)||!text(s.revealedLabel)||!(s.cue==null||text(s.cue))||!ordered.some(c=>c.id===s.checkpointId&&c.order===s.order)||(i>0&&stages[i-1].order>=s.order))||stages[0].order!==0)return null;
 }else if(shortcuts.length)return null;
 if(!Array.isArray(shortcuts)||shortcuts.some(s=>!s||!text(s.label)||!text(s.key)||! /^[a-z0-9-]+$/.test(s.key)||!ordered.some(c=>c.id===s.checkpointId))||new Set(shortcuts.map(s=>s.key)).size!==shortcuts.length)return null;
 if(!hasExact&&ordered.some(c=>!stages.some(s=>s.checkpointId===c.id)&&!shortcuts.some(s=>s.checkpointId===c.id)))return null;
 if(!Array.isArray(groups)||groups.some(g=>!Array.isArray(g)||g.length!==3||!text(g[0])||!Number.isInteger(g[1])||!Number.isInteger(g[2])||g[1]>g[2]))return null;
 if(groups.length&&(!hasExact||ordered.some(c=>groups.filter(g=>c.order>=g[1]&&c.order<=g[2]).length!==1)||groups.some(g=>!ordered.some(c=>c.order>=g[1]&&c.order<=g[2]))))return null;
 if(hasExact&&!text(adapter.precisionLabel))return null;
 return {...adapter,modes,groups,shortcuts,stages};
}
function resolve(edition,checkpoint,adapter=adapterFor(edition)){
 if(!adapter)return null;const ordered=canonical(edition);if(!ordered)return null;
 const valid=validated(edition,adapter,ordered);
 const config=valid??{title:edition.label,prefix:/^reading-[a-z0-9-]+$/.test(adapter.prefix??'')?adapter.prefix:'reading-'+edition.id.replace(/[^a-z0-9-]/g,'-'),theme:['sel','taldain'].includes(adapter.theme)?adapter.theme:'default',modes:[{id:'chapter',label:'Exact checkpoints'}],precisionLabel:'Last completed checkpoint',groups:[],shortcuts:[],stages:[]};
 const actual=ordered.find(c=>c.id===checkpoint)??ordered[0],stages=config.stages,index=stages.filter(s=>s.order<=actual.order).length-1;
 const options=stages.map(s=>({checkpointId:s.checkpointId,order:s.order,label:s.order<=actual.order?s.revealedLabel:s.safeLabel,reached:s.order<=actual.order,cue:s.order<=actual.order?s.cue??null:null,hasCue:text(s.cue)}));
 // Do not return unreached cue strings through the presentation view.
 const {stages:discarded,...presentation}=config;
 return {config:presentation,ordered,actual,index,exact:index>=0&&options[index].order===actual.order,options,fallback:!valid};
}
function preview(edition,checkpoint,confirmed,adapter=adapterFor(edition)){
 if(confirmed!==true)return null;const ordered=canonical(edition);if(!ordered)return null;
 return validated(edition,adapter,ordered)?.stages.find(s=>s.checkpointId===checkpoint)?.cue??null;
}
function create({getCheckpoint,onApply,getAdapter=adapterFor}){
 const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=String(value);if(cls)n.className=cls;return n;};
 const button=(value,fn,cls)=>{const n=el('button',value,cls);n.type='button';n.addEventListener('click',fn);return n;};
 const journeyDialog=el('dialog',undefined,'journey-dialog');journeyDialog.id='reading-journey-dialog';journeyDialog.setAttribute('aria-labelledby','journey-title');document.body.append(journeyDialog);
 let journey=null;const notices=new Map();
 const restoreFocus=id=>{if(!id)return;const target=document.getElementById(id);if(!target)return;if(target.closest('.masthead'))headerScroll?.reveal();const closed=target.closest('#global-reading-context:not([open])');(closed?.querySelector('summary')??target).focus({preventScroll:true});};
 function close({external=false}={}){
  const j=journey;if(!j&&!journeyDialog.open)return null;
  const opener=j?j.openerId:null;
  if(external&&j)notices.set(j.edition.id,'Reading progress changed in another tab. Reopen the editor to update the new saved position.');
  journey=null;journeyDialog.replaceChildren();if(journeyDialog.open)journeyDialog.close();return opener;
 }
 function dismissJourney(){restoreFocus(close());}
 journeyDialog.addEventListener('cancel',event=>{event.preventDefault();dismissJourney();});
 journeyDialog.addEventListener('click',event=>{if(event.target!==journeyDialog)return;const r=journeyDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dismissJourney();});
function summary(e,{compact=false}={}){
 const progress=resolve(e,getCheckpoint(e.id),getAdapter(e));if(!progress)return null;const {config}=progress,prefix=config.prefix;
 const root=el('section',undefined,'milestone-reading journey-summary'),info=el('div'),summary=el('p',progress.actual.label,'journey-position');
 root.dataset.journeyTheme=config.theme;if(compact)root.classList.add('journey-summary-compact');root.setAttribute('aria-label',config.title+' reading progress');summary.id=prefix+'-position';summary.dataset.checkpoint=progress.actual.id;
 summary.setAttribute('role','status');info.append(el('strong',config.title+' reading progress'),summary);if(config.editionLabel)info.append(el('p',config.editionLabel,'small'));if(!compact&&progress.index>=0)info.append(el('p',(progress.exact?'Story milestone: ':'Last reached milestone: ')+progress.options[progress.index].label,'small'));if(progress.fallback)info.append(el('p','Story milestone mapping is unavailable. Use an exact checkpoint.','small'));
 const open=button('Update reading progress',()=>openJourney(e),'journey-open');open.id=prefix+'-open';open.setAttribute('aria-haspopup','dialog');
 root.append(info,open);if(notices.has(e.id)){const notice=el('p',notices.get(e.id),'small');notice.setAttribute('role','status');root.append(notice);notices.delete(e.id);}return root;
}
function openJourney(e,openerId){
 close();const progress=resolve(e,getCheckpoint(e.id),getAdapter(e));if(!progress)return;
 journey={edition:e,progress,openerId:openerId??progress.config.prefix+'-open',draft:progress.actual.id,mode:progress.config.modes[0].id,cue:'hidden'};
 journeyDialog.id=progress.config.prefix+'-dialog';journeyDialog.dataset.journeyTheme=progress.config.theme;renderJourney();journeyDialog.showModal();document.getElementById(progress.config.prefix+'-cancel')?.focus({preventScroll:true});
}
function renderJourney(focusId){
 const j=journey;if(!j)return;const {edition:e,progress}=j,{config,ordered}=progress,prefix=config.prefix;
 const draft=ordered.find(c=>c.id===j.draft),draftIndex=ordered.findIndex(c=>c.id===j.draft);if(!draft){dismissJourney();return;}
 const oldScroll=journeyDialog.querySelector('.journey-body')?.scrollTop??0;
 journeyDialog.replaceChildren();
 const head=el('header',undefined,'journey-head'),title=el('h2','Update reading progress');title.id='journey-title';const close=button('Close',dismissJourney);close.id='journey-close';head.append(title,close);
 const savedPosition=el('p','Saved position: '+progress.actual.label,'small');savedPosition.id='journey-saved';
 const modes=el('div',undefined,'journey-modes');modes.setAttribute('role','group');modes.setAttribute('aria-label','Reading navigation');
 const switchMode=mode=>{if(!config.modes.some(m=>m.id===mode))return;j.mode=mode;j.cue='hidden';renderJourney('journey-mode-'+mode);};
 for(const {id:mode,label} of config.modes){const b=button(label,()=>switchMode(mode));b.id='journey-mode-'+mode;b.setAttribute('aria-pressed',String(j.mode===mode));modes.append(b);}
 const body=el('div',undefined,'journey-body');
 function choose(id,focus){if(!ordered.some(c=>c.id===id))return;j.draft=id;j.cue='hidden';renderJourney(focus);}
 if(j.mode==='story'){
  const list=el('ol',undefined,'journey-stages');list.id=prefix+'-milestone';
  for(const [index,stage] of progress.options.entries()){
   const li=el('li'),cp=ordered.find(c=>c.id===stage.checkpointId),b=button('',()=>choose(cp.id,'journey-stage-'+index),'journey-stage');b.id='journey-stage-'+index;b.dataset.checkpoint=cp.id;b.setAttribute('aria-pressed',String(j.draft===cp.id));
   const marker=el('span',stage.reached?'✓':'○','journey-marker');marker.setAttribute('aria-hidden','true');const labels=el('span',undefined,'journey-stage-label');labels.append(el('strong',stage.label),el('span',cp.label+' · '+(cp.id===progress.actual.id?'Saved position':stage.reached?'Reached':'Not reached')+(j.draft===cp.id?' · Selected':''),'small'));b.append(marker,labels);li.append(b);list.append(li);
   if(progress.actual.order>stage.order&&progress.actual.order<(progress.options[index+1]?.order??Infinity)){const current=el('li','You are here · '+progress.actual.label,'journey-here');list.append(current);}
  }
  body.append(list);for(const shortcut of config.shortcuts){const id=prefix+'-'+shortcut.key,b=button(shortcut.label,()=>choose(shortcut.checkpointId,id));b.id=id;body.append(b);}
  const stage=progress.options.find(s=>s.checkpointId===draft.id);
  const cuePanel=el('div',undefined,'milestone-confirmation');cuePanel.id=prefix+'-preview';
  if(stage?.reached&&stage.cue)cuePanel.append(el('p',stage.cue,'small'));
  if(stage&&!stage.reached&&stage.hasCue){
   if(j.cue==='hidden'){const cue=button('Show story cue (may contain spoilers)',()=>{j.cue='warning';renderJourney('journey-hide-cue');});cue.id=prefix+'-cue';cuePanel.append(cue);}
   else if(j.cue==='warning'){cuePanel.append(el('p','This cue may reveal an event you have not read. Your reading progress will not change.'));const hide=button('Keep cue hidden',()=>{j.cue='hidden';renderJourney(prefix+'-cue');});hide.id='journey-hide-cue';const reveal=button('Reveal this cue',()=>{j.cue='shown';renderJourney('journey-revealed-cue');});cuePanel.append(hide,reveal);}
   else if(j.cue==='shown'){const text=el('p',preview(e,draft.id,true,getAdapter(e))??'');text.id='journey-revealed-cue';text.tabIndex=-1;const hide=button('Hide cue',()=>{j.cue='hidden';renderJourney(prefix+'-cue');});cuePanel.append(text,hide);}
  }
  body.append(cuePanel);
 }else{
  const label=el('label',config.precisionLabel),select=el('select');select.id='reading-'+e.id.replace(/[^a-z0-9-]/g,'-');label.htmlFor=select.id;
  const appendOption=(host,cp)=>{const op=el('option',cp.label);op.value=cp.id;host.append(op);};
  if(config.groups.length){for(const [name,min,max] of config.groups){const g=el('optgroup');g.label=name;for(const cp of ordered.filter(c=>c.order>=min&&c.order<=max))appendOption(g,cp);select.append(g);}}else for(const cp of ordered)appendOption(select,cp);
  select.value=draft.id;select.addEventListener('change',()=>choose(select.value,select.id));body.append(label,select);
  const controls=el('div',undefined,'journey-stepper'),prev=button('Previous checkpoint',()=>choose(ordered[draftIndex-1].id,'journey-prev')),next=button('Next checkpoint',()=>choose(ordered[draftIndex+1].id,'journey-next'));prev.id='journey-prev';next.id='journey-next';prev.disabled=draftIndex===0;next.disabled=draftIndex===ordered.length-1;controls.append(prev,next);body.append(controls);
 }
 const footer=el('footer',undefined,'journey-footer'),target=el('p','Proposed position: '+draft.label);target.id='journey-draft';const advancing=draft.order>progress.actual.order,changed=draft.id!==progress.actual.id;
 const consequence=el('p',!changed?'No change to saved reading progress.':advancing?'Applying will reveal information through this checkpoint.':'Applying will hide later information and disable wider-Cosmere spoilers if enabled.','small');
 const actions=el('div',undefined,'journey-actions'),cancel=button('Cancel',dismissJourney),apply=button('Apply reading progress',()=>{
  if(journey!==j||!changed)return;
  const id=j.draft;if(!ordered.some(c=>c.id===id))return;
  onApply(e,id);
 },'journey-apply');cancel.id=prefix+'-cancel';apply.id=prefix+'-confirm';apply.disabled=!changed;actions.append(cancel,apply);footer.append(target,consequence,actions);
 journeyDialog.append(head,savedPosition);if(config.modes.length>1)journeyDialog.append(modes);journeyDialog.append(body,footer);body.scrollTop=oldScroll;
 if(focusId){const focus=document.getElementById(focusId);if(focus?.disabled)body.querySelector('select')?.focus({preventScroll:true});else focus?.focus({preventScroll:true});}
}

 return Object.freeze({summary,open:openJourney,close,restoreFocus,supports:e=>Boolean(getAdapter(e))});
}
// The quick list is derived exclusively from supported editions and saved exact checkpoints.
const QUICK_LIMIT=4;
function quickEntries(editions,getCheckpoint,currentWork,getAdapter=adapterFor){
 const seen=new Set(),entries=[];
 for(const edition of editions){
  if(seen.has(edition.id))continue;seen.add(edition.id);
  const progress=resolve(edition,getCheckpoint(edition.id),getAdapter(edition));if(!progress)continue;
  const started=progress.actual.order>progress.ordered[0].order,complete=progress.actual.id===progress.ordered.at(-1).id;
  entries.push({edition,progress,current:edition.workId===currentWork,rank:started&&!complete?0:complete?1:2});
 }
 const cmp=(a,b)=>a<b?-1:a>b?1:0;
 return entries.sort((a,b)=>Number(b.current)-Number(a.current)||a.rank-b.rank||cmp(a.progress.config.title.toLowerCase(),b.progress.config.title.toLowerCase())||cmp(a.edition.id,b.edition.id));
}
// A single quick-access surface uses the existing host-owned editor and positions.
function quickAccess({editor,getEditions,getCheckpoint,getCurrentWork=()=>null,profileHref,getStorageStatus=()=>'',getWiderConsent=()=>false,getSafetyNote=()=> 'Spoiler filters guide reading; underlying site data can contain spoilers.',getAdapter=adapterFor}){
 const trigger=document.getElementById('reading-quick-trigger');if(!trigger)return {close(){}};
 const dialog=document.createElement('dialog');dialog.id='reading-quick';dialog.className='reading-quick';dialog.setAttribute('aria-labelledby','reading-quick-title');document.body.append(dialog);
 const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n;};
 let locked=false,scrollX=0,scrollY=0,bodyStyle=null,rootOverflow='';
 const lock=()=>{if(locked)return;locked=true;scrollX=window.scrollX;scrollY=window.scrollY;
  const style=document.body.style;bodyStyle={position:style.position,top:style.top,left:style.left,right:style.right,width:style.width,overflow:style.overflow};
  rootOverflow=document.documentElement.style.overflow;headerScroll?.lock(scrollY);document.documentElement.style.overflow='hidden';
  Object.assign(style,{position:'fixed',top:-scrollY+'px',left:-scrollX+'px',right:'0',width:'100%',overflow:'hidden'});
 };
 const unlock=()=>{if(!locked)return;locked=false;Object.assign(document.body.style,bodyStyle);document.documentElement.style.overflow=rootOverflow;window.scrollTo({left:scrollX,top:scrollY,behavior:'instant'});headerScroll?.unlock();bodyStyle=null;};
 const close=(restore=false)=>{if(dialog.open)dialog.close();unlock();dialog.replaceChildren();trigger.setAttribute('aria-expanded','false');if(restore)trigger.focus({preventScroll:true});};
 const layout=()=>{if(matchMedia('(max-width:700px)').matches)return;const r=trigger.getBoundingClientRect();dialog.style.setProperty('--quick-top',(trigger.closest('.masthead').offsetHeight+8)+'px');dialog.style.setProperty('--quick-right',Math.max(8,innerWidth-r.right)+'px');};
 function show(){
  if(dialog.open){close(true);return;}
  const header=el('div',undefined,'reading-quick-head'),title=el('h2','Reading Journey'),dismiss=el('button','Close');title.id='reading-quick-title';dismiss.type='button';dismiss.addEventListener('click',()=>close(true));header.append(title,dismiss);
  const body=el('div',undefined,'reading-quick-body'),list=el('div',undefined,'reading-quick-list'),entries=quickEntries(getEditions(),getCheckpoint,getCurrentWork(),getAdapter);
  let browsing=false,query='',search=null,browse=null;
  const count=el('p',undefined,'reading-quick-count');count.setAttribute('role','status');
  function renderList(){
   const q=query.trim().toLowerCase(),filtered=q?entries.filter(({progress:p})=>[p.config.title,p.config.editionLabel??''].some(v=>v.toLowerCase().includes(q))):entries;
   const visible=browsing||q?filtered:filtered.slice(0,QUICK_LIMIT);list.replaceChildren();
   for(const {edition:e,progress:p,current} of visible){
    const row=el('div',undefined,'reading-quick-row'),info=el('div'),name=el('strong',p.config.title),position=el('p',p.actual.label);position.dataset.checkpoint=p.actual.id;row.dataset.edition=e.id;row.dataset.journeyTheme=p.config.theme;
    if(current)info.append(el('p','Current companion','reading-quick-edition'));
    info.append(name,position);if(p.config.editionLabel)info.append(el('p',p.config.editionLabel,'reading-quick-edition'));
    const update=el('button','Update');update.type='button';update.setAttribute('aria-label','Update '+p.config.title+' reading progress');update.addEventListener('click',()=>{close(false);editor.open(e,trigger.id);});row.append(info,update);list.append(row);
   }
   if(!visible.length)list.append(el('p',q?'No matching books.':'Reading positions are currently unavailable.'));
   count.textContent=entries.length>QUICK_LIMIT?(q?filtered.length+' matching reading positions':visible.length+' of '+entries.length+' reading positions'):'';
   if(browse){browse.hidden=Boolean(q);browse.textContent=browsing?'Show quick access':'Browse all reading positions';browse.setAttribute('aria-expanded',String(browsing));}
   body.scrollTop=0;
  }
  if(entries.length>QUICK_LIMIT){
   search=el('input');search.type='search';search.placeholder='Find a book';search.setAttribute('aria-label','Find a book');search.className='reading-quick-search';search.addEventListener('input',()=>{query=search.value;renderList();});
   browse=el('button','Browse all reading positions','reading-quick-browse');browse.type='button';browse.addEventListener('click',()=>{browsing=!browsing;renderList();});
   header.append(search);body.append(count);
  }
  body.append(list);if(browse)body.append(browse);
  const warning=getStorageStatus();if(warning){const status=el('p',warning,'reading-quick-warning');status.setAttribute('role','status');body.append(status);}
  const footer=el('div',undefined,'reading-quick-footer'),full=el('a','Open My Reading Journey','reading-quick-full');full.href=profileHref;full.setAttribute('aria-label','Open My Reading Journey');full.addEventListener('click',()=>close(false));footer.append(full);
  const consent=el('p',getWiderConsent()?'Wider-Cosmere spoilers enabled for this session.':'Wider-Cosmere spoilers off.','reading-quick-spoiler');consent.dataset.consent=getWiderConsent()?'enabled':'off';footer.append(consent,el('p',getSafetyNote(),'reading-quick-safety'));
  dialog.append(header,body,footer);renderList();headerScroll?.reveal();layout();lock();dialog.showModal();trigger.setAttribute('aria-expanded','true');dismiss.focus({preventScroll:true});
 }
 trigger.addEventListener('click',event=>{event.preventDefault();show();});trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls',dialog.id);trigger.setAttribute('aria-expanded','false');
 dialog.addEventListener('cancel',event=>{event.preventDefault();close(true);});
 dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close(true);});
 window.addEventListener('resize',()=>{if(dialog.open)layout();});
 return Object.freeze({close});
}
function headerOverflow(){
 const control=document.getElementById('header-overflow'),nav=document.querySelector('.masthead nav');if(!control||!nav)return;
 const close=()=>{nav.removeAttribute('data-expanded');control.setAttribute('aria-expanded','false');};
 control.addEventListener('click',()=>{if(nav.hasAttribute('data-expanded'))close();else{nav.setAttribute('data-expanded','true');control.setAttribute('aria-expanded','true');nav.querySelector('a')?.focus();}});
 nav.addEventListener('click',e=>{if(e.target.closest('a'))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.hasAttribute('data-expanded')){close();control.focus();}});
 window.addEventListener('resize',close);
}
// Shared directional header. Sticky positioning retains the normal-flow space;
 // only the masthead moves, never the page content or global search.
function scrollAwareHeader(){
 const masthead=document.querySelector('.masthead');if(!masthead)return null;
 const root=document.documentElement,threshold=14;
 const position=()=>Math.max(0,Math.min(window.scrollY,Math.max(0,root.scrollHeight-innerHeight)));
 let last=position(),travel=0,direction=0,locked=false,modalOpen=false,frame=0;
 const rebase=()=>{last=position();travel=0;direction=0;};
 const reveal=()=>{masthead.removeAttribute('data-scroll-hidden');rebase();};
 const pinned=()=>locked||modalOpen||Boolean(masthead.querySelector('nav[data-expanded],:focus-visible'));
 const update=()=>{
  frame=0;const y=position(),delta=y-last;last=y;
  if(y<=8||pinned()){reveal();return;}
  if(!delta)return;
  const sign=Math.sign(delta);if(sign!==direction){direction=sign;travel=0;}travel+=Math.abs(delta);
  if(travel<threshold)return;
  if(sign<0)reveal();
  else if(y>=masthead.offsetHeight){masthead.setAttribute('data-scroll-hidden','true');travel=0;}
 };
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
 window.addEventListener('scroll',schedule,{passive:true});
 // A keyboard focus target must become visible even while the bar is hidden.
 masthead.addEventListener('focusin',reveal);
 window.addEventListener('hashchange',reveal);
 window.addEventListener('pageshow',reveal);
 window.addEventListener('resize',rebase);
 const size=()=>root.style.setProperty('--cos-masthead-height',masthead.offsetHeight+'px');
 size();if(typeof ResizeObserver!=='undefined')new ResizeObserver(size).observe(masthead);
 const observer=new MutationObserver(()=>{
  const open=Boolean(document.querySelector('dialog[open]'));
  if(open!==modalOpen){modalOpen=open;reveal();}
 });
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
 return Object.freeze({reveal,lock(y){locked=true;reveal();masthead.style.setProperty('--cos-masthead-lock-offset',y+'px');masthead.setAttribute('data-scroll-locked','true');},unlock(){masthead.removeAttribute('data-scroll-locked');masthead.style.removeProperty('--cos-masthead-lock-offset');locked=false;reveal();}});
}
const headerScroll=typeof document!=='undefined'?scrollAwareHeader():null;
if(typeof document!=='undefined')headerOverflow();
window.CosmericaReadingJourney=Object.freeze({supports,resolve,preview,create,quickAccess,quickEntries});
// The homepage has no projection renderer; reuse the same exact profile store
// and editor, without creating another key, model, or wider-spoiler consent.
if(typeof document!=='undefined'&&document.body?.hasAttribute('data-cosmerica-home')&&window.COSMERICA_DATA&&profileAPI){
 const allEditions=window.COSMERICA_DATA.bundle.editions,editions=allEditions.filter(supports),store=profileAPI.create(allEditions,()=>window.localStorage);
 let saved=store.snapshot();
 const editor=create({getCheckpoint:id=>saved.profile[id],onApply:(edition,id)=>{
  const fresh=store.refresh();const changed=JSON.stringify(fresh.profile)!==JSON.stringify(saved.profile);
  const opener=editor.close({external:changed});saved=changed?fresh:store.set(edition.id,id);editor.restoreFocus(opener);
 }});
 const quick=quickAccess({editor,getEditions:()=>editions,getCheckpoint:id=>saved.profile[id],profileHref:'shared.html#reading-journey',getStorageStatus:()=>saved.state==='unavailable'?'Local storage unavailable. Changes apply to this session only.':''});
 window.addEventListener('storage',e=>{if(e.key===profileAPI.KEY||e.key===null){quick.close();const opener=editor.close({external:true});saved=store.refresh();editor.restoreFocus(opener);}});
 window.addEventListener('pageshow',e=>{if(e.persisted){quick.close();editor.close();saved=store.refresh();}});
}
})();
