'use strict';
(()=>{
const NS='http://www.w3.org/2000/svg';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const svgEl=(tag,attrs={})=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
const btn=(text,action)=>{const n=el('button',text);n.type='button';n.addEventListener('click',action);return n;};
const select=(label,items,action)=>{const n=el('select');n.setAttribute('aria-label',label);for(const [v,t] of items){const o=el('option',t);o.value=v;n.append(o);}n.addEventListener('change',()=>action(n.value));return n;};
// C07.9g.4d — presentation-only adaptive capability toolbar.
 // Hosts own query, options, sorting, layout, matching and result updates.
 // Filter descriptors reference existing controls; no duplicated values or
 // state, persisted preferences, generic explorer behavior or new queries.
 let toolbarViewport=null;
 function collectionControls(host,{primary=[],filters=[],secondary=[],onReset}){
  host.classList.add('collection-controls');
  host.append(...primary);
  const details=el('details',undefined,'collection-filter-disclosure'),summary=el('summary'),group=el('div',undefined,'collection-filter-group');
  group.setAttribute('role','group');group.setAttribute('aria-label','Filter controls');
  const clear=btn('Clear filters',()=>{
   // Move focus before the now-inactive action disappears.
   const target=primary[0]??(details.open?filters[0]?.control:summary);
   target?.focus();for(const {control,defaultValue} of filters){if(control.type==='checkbox')control.checked=defaultValue;else control.value=defaultValue;}
   onReset();refresh();
  });clear.className='collection-clear-filters';clear.hidden=true;
  function refresh(){
   const active=filters.filter(({control,defaultValue})=>(control.type==='checkbox'?control.checked:control.value)!==defaultValue).length;
   summary.textContent='Filters · '+active+' active';
   if(active===0&&document.activeElement===clear)(primary[0]??(details.open?filters[0]?.control:summary))?.focus();
   clear.hidden=active===0;
  }
  if(filters.length){
   details.open=true;details.append(summary,group);for(const {node,control} of filters)group.append(node??control);
   host.append(details,clear);
   // Default expanded for current workflows; narrow users may collapse.
   // At wider widths always expose controls without a redundant disclosure.
   if(!toolbarViewport){
    toolbarViewport=window.matchMedia('(max-width:600px)');
    toolbarViewport.addEventListener('change',event=>{
     if(event.matches)return;
     for(const d of document.querySelectorAll('.collection-filter-disclosure')){
      const focused=d.firstElementChild===document.activeElement;d.open=true;
      if(focused)d.querySelector('select,input,button')?.focus();
     }
    });
   }
  }
  host.append(...secondary);refresh();return Object.freeze({refresh});
 }
function camera(svg,box,frame,onZoom=()=>{}){
 let x=box.x,y=box.y,z=1,touchNavigation=false;const pointers=new Map(),status=el('span','100%','small'),controls=el('div',undefined,'explorer-controls');
 const apply=()=>{z=Math.max(1,Math.min(6,z));const w=box.w/z,h=box.h/z;x=Math.max(box.x,Math.min(box.x+box.w-w,x));y=Math.max(box.y,Math.min(box.y+box.h-h,y));svg.setAttribute('viewBox',[x,y,w,h].join(' '));status.textContent=Math.round(z*100)+'%';onZoom(z);};
 const zoom=(factor,cx=x+box.w/(2*z),cy=y+box.h/(2*z))=>{const next=Math.max(1,Math.min(6,z*factor)),r=z/next;x=cx-(cx-x)*r;y=cy-(cy-y)*r;z=next;apply();};
 const reset=()=>{x=box.x;y=box.y;z=1;apply();};
 const focus=(cx,cy)=>{z=Math.max(z,2);x=cx-box.w/(2*z);y=cy-box.h/(2*z);apply();};
 const touch=btn('Enable touch navigation',()=>setTouch(!touchNavigation));touch.className='touch-navigation';
 const setTouch=on=>{touchNavigation=on;pointers.clear();svg.dataset.touchNavigation=String(on);touch.textContent=on?'Return to page scrolling':'Enable touch navigation';touch.setAttribute('aria-pressed',String(on));};
 setTouch(false);
 let modal=null;
 const collapse=()=>{if(!modal)return;const old=modal;modal=null;old.close();old.before(frame);frame.classList.remove('explorer-expanded');old.remove();expand.textContent='Expand';expand.setAttribute('aria-expanded','false');setTouch(false);expand.focus({preventScroll:true});};
 const expand=btn('Expand',()=>{if(modal){collapse();return;}modal=el('dialog',undefined,'explorer-modal');modal.setAttribute('aria-label','Expanded '+(svg.getAttribute('aria-label')||'world explorer'));frame.before(modal);modal.append(frame);frame.classList.add('explorer-expanded');expand.textContent='Close expanded view';expand.setAttribute('aria-expanded','true');modal.addEventListener('cancel',e=>{e.preventDefault();collapse();});modal.showModal();expand.focus({preventScroll:true});});
 controls.append(btn('−',()=>zoom(1/1.3)),btn('+',()=>zoom(1.3)),btn('Fit',reset),expand,touch,status);
 expand.setAttribute('aria-expanded','false');frame.addEventListener('keydown',e=>{if(e.key==='Escape'&&frame.classList.contains('explorer-expanded')){e.preventDefault();e.stopPropagation();expand.click();expand.focus();}});
 controls.children[0].setAttribute('aria-label','Zoom out');controls.children[1].setAttribute('aria-label','Zoom in');
 const help=el('p','Keyboard: focus the diagram, use arrow keys to pan, plus or minus to zoom, and Home to fit. Use Tab to reach controls.','small');help.id='camera-help';controls.append(help);svg.setAttribute('aria-describedby',help.id);svg.setAttribute('tabindex','0');svg.addEventListener('keydown',e=>{if(e.target!==svg)return;const d=40/z;if(e.key==='+'||e.key==='=')zoom(1.3);else if(e.key==='-')zoom(1/1.3);else if(e.key==='Home')reset();else if(e.key==='ArrowLeft')x-=d;else if(e.key==='ArrowRight')x+=d;else if(e.key==='ArrowUp')y-=d;else if(e.key==='ArrowDown')y+=d;else return;e.preventDefault();apply();});
 function coords(e){const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;return pt.matrixTransform(svg.getScreenCTM().inverse());}
 svg.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!touchNavigation)return;if(e.target.closest('[role=button]'))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});try{svg.setPointerCapture(e.pointerId);}catch{pointers.delete(e.pointerId);}});
 svg.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId)||e.pointerType==='touch'&&!touchNavigation)return;const before=pointers.get(e.pointerId),other=[...pointers].find(([id])=>id!==e.pointerId)?.[1];const rect=svg.getBoundingClientRect();if(other){const a=Math.hypot(before.x-other.x,before.y-other.y),b=Math.hypot(e.clientX-other.x,e.clientY-other.y);if(a>0&&b>0){const c=coords({clientX:(e.clientX+other.x)/2,clientY:(e.clientY+other.y)/2});zoom(b/a,c.x,c.y);}}else{const scale=Math.min(rect.width/(box.w/z),rect.height/(box.h/z));if(scale>0){x-=(e.clientX-before.x)/scale;y-=(e.clientY-before.y)/scale;apply();}}pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(event,e=>pointers.delete(e.pointerId));
 svg.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();const c=coords(e);zoom(e.deltaY<0?1.2:1/1.2,c.x,c.y);},{passive:false});
 apply();return {controls,focus,reset,zoomLevel:()=>z};
}
function clickable(g,label,fn){g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('aria-label',label);g.append(svgEl('title'));g.lastChild.textContent=label;g.addEventListener('click',fn);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn();}});}
function mapExplorer(m,entities,open){
 const a=m.atlas,root=el('div',undefined,'explorer-frame');if(!a)return root;
 const parsed=new DOMParser().parseFromString(a.svg,'image/svg+xml');
 if(parsed.querySelector('parsererror')){root.append(el('p','Map unavailable. Use the original companion.'));return root;}
 const svg=document.importNode(parsed.documentElement,true);svg.removeAttribute('role');svg.setAttribute('role','group');svg.setAttribute('aria-label','Interactive Dayside vector map');
 const markers=svgEl('g',{'class':'shared-map-markers'});svg.append(markers);
 const tools=el('div',undefined,'explorer-controls'),info=el('div',undefined,'notice'),frame=el('div',undefined,'explorer-canvas');frame.append(svg);let chosen=null,layer='all',political=false;
 const nav=camera(svg,a.bounds,root,z=>{for(const mark of markers.querySelectorAll('.marker-symbol'))mark.setAttribute('transform','scale('+1/z+')');}),unique=[...new Map(a.points.map(q=>[q.id,q])).values()];
 const choose=id=>{const q=unique.find(p=>p.id===id),e=entities.get(id);if(!e||!q)return;chosen=id;finder.value=id;info.replaceChildren(el('h3',e.name),el('p',e.description),btn('Open location profile',()=>open(id)));if(e.art.length){const img=el('img');img.src=window.CosmericaAssetURL?.(e.art[0].path)??e.art[0].path;img.alt=e.art[0].alt;img.loading='lazy';img.className='map-peek-art';info.append(img);}const related=e.links.filter(l=>entities.has(l.targetId)&&(l.type==='within'||['character','faction'].includes(entities.get(l.targetId).type)));if(related.length){const links=el('div',undefined,'tabs map-peek-links');for(const id of [...new Set(related.map(l=>l.targetId))])links.append(btn(entities.get(id).name,()=>open(id)));info.append(el('h4','Related locations and people'),links);}draw();};
 const finder=select('Find a mapped place',[['','Find a place…'],...unique.map(q=>[q.id,q.name])],id=>{const q=a.points.find(p=>p.id===id);if(q){choose(id);nav.focus(q.x,q.y);}});
 const layers=select('Map markers',[['all','All markers'],['places','Places & nations'],['terrain','Natural features'],['characters','Character links'],['factions','Faction links'],['none','Terrain only']],v=>{layer=v;draw();});
 const mode=select('Map appearance',[['physical','Physical'],['political','Political']],v=>{political=v==='political';draw();});
 function draw(){svg.querySelector('.political-territories')?.setAttribute('display',political?'inline':'none');markers.replaceChildren();for(const q of a.points){const e=entities.get(q.id);const visible=layer==='all'||layer==='places'&&q.kind!=='terrain'||layer==='terrain'&&q.kind==='terrain'||layer==='characters'&&e.links.some(l=>entities.get(l.targetId)?.type==='character')||layer==='factions'&&e.links.some(l=>['faction','concept'].includes(entities.get(l.targetId)?.type)&&l.type==='gallery group association');if(!visible)continue;const g=svgEl('g',{transform:'translate('+q.x+' '+q.y+')',class:'map-node '+q.kind});const symbol=svgEl('g',{class:'marker-symbol',transform:'scale('+1/nav.zoomLevel()+')'});symbol.append(svgEl('circle',{r:chosen===q.id?8:5,fill:chosen===q.id?'#fff1bf':'#433f32',stroke:'#fff1bf','stroke-width':2}));const t=svgEl('text',{x:8,y:-7,'font-size':13,fill:'#272a21',stroke:'#f6efd7','stroke-width':2,'paint-order':'stroke'});t.textContent=q.name;symbol.append(t);g.append(symbol);clickable(g,q.name,()=>{const keyboard=document.activeElement===g;choose(q.id);if(keyboard)[...markers.querySelectorAll('[role=button]')].find(n=>n.getAttribute('aria-label')===q.name)?.focus();});markers.append(g);}}
 for(const t of svg.querySelectorAll('[data-territory]')){const q=a.points.find(q=>q.key===t.getAttribute('data-territory'));if(q)t.addEventListener('click',()=>choose(q.id));}
 tools.append(finder,layers,mode);root.append(tools,nav.controls,frame,info,el('p','Approximate original-edition geography. Select a marker or use the finder. Enable touch navigation to drag or pinch the map; return to page scrolling when finished. Local landmarks are listed separately.','small'));
 if(a.reference&&/^assets\/white-sand\/maps\/[a-z0-9-]+\.webp$/.test(a.reference)){const d=el('details');d.append(el('summary','Original published map reference'));const img=el('img');img.src=window.CosmericaAssetURL?.(a.reference)??a.reference;img.alt='Original published Dayside reference map';img.loading='lazy';d.append(img);root.append(d);}
 info.append(el('p','Select a place to inspect its profile.','muted'));draw();return root;
}
function graphExplorer(m,entities,open,initialId=null){
 const root=el('div',undefined,'explorer-frame'),tools=el('div',undefined,'explorer-controls'),frame=el('div',undefined,'explorer-canvas'),info=el('div',undefined,'notice');
 let selected=m.sections.characters.includes(initialId)?initialId:'',type='all',connected=false,focus=!!selected,layoutKey=null,faction='',query='';const svg=svgEl('svg',{role:'group','aria-label':'Visible character relationship network'});frame.append(svg);const box={x:0,y:0,w:960,h:800};const nav=camera(svg,box,root);
 const ids=m.sections.characters,types=[...new Set(m.edges.map(e=>e.type))].sort();
 const finder=select('Find character',[['','Choose character…'],...ids.map(id=>[id,entities.get(id).name])],id=>{selected=id;draw();const node=[...svg.querySelectorAll('.graph-node')].find(n=>n.getAttribute('aria-label')==='Select '+entities.get(id)?.name);if(node){const matrix=node.transform.baseVal.getItem(0).matrix;nav.focus(matrix.e,matrix.f);}});
 const filter=select('Relationship type',[['all','All types'],...types.map(t=>[t,t])],v=>{type=v;draw();});
 const mode=select('Relationship view',[['network','Whole network'],['focus','Character focus']],v=>{focus=v==='focus';draw();});
 const search=el('input');search.type='search';search.placeholder='Search network';search.setAttribute('aria-label','Search network');search.addEventListener('input',()=>{query=search.value.trim().toLowerCase();draw();});const factionFilter=select('Network faction',[['','All factions'],...new Set(ids.map(id=>entities.get(id).group).filter(Boolean))].map(x=>Array.isArray(x)?x:[x,x]),v=>{faction=v;draw();});const accessible=el('details');accessible.append(el('summary','Visible character list'));const list=el('div',undefined,'tabs');accessible.append(list);const check=el('input');check.type='checkbox';const label=el('label','Connected only ');label.append(check);check.addEventListener('change',()=>{connected=check.checked;draw();});
 const pick=id=>{selected=id;finder.value=id;draw();};
 function draw(){const focused=focus&&selected;search.disabled=!!focused;factionFilter.disabled=!!focused;
 const candidates=focused?ids:ids.filter(id=>{const e=entities.get(id);return (!faction||e.group===faction)&&(!query||[e.name,...e.aliases].join(' ').toLowerCase().includes(query));});
 const allowed=new Set(candidates);if(!focused&&selected&&!allowed.has(selected)){selected='';finder.value='';}
 let edges=m.edges.filter(e=>(type==='all'||e.type===type)&&allowed.has(e.fromId)&&allowed.has(e.toId));if(focused)edges=edges.filter(e=>e.fromId===selected||e.toId===selected);
 const incident=new Set(edges.flatMap(e=>[e.fromId,e.toId]));const nodes=candidates.filter(id=>!connected&&!focused||incident.has(id)||id===selected);const set=new Set(nodes);edges=edges.filter(e=>set.has(e.fromId)&&set.has(e.toId));svg.replaceChildren();
 list.replaceChildren();for(const id of nodes)list.append(btn(entities.get(id).name,()=>{pick(id);finder.focus();}));if(!nodes.length)list.append(el('p','No matching characters.','muted'));
 const groupOrder=m.sections.groups.map(id=>entities.get(id).name);
 const radial=focus&&selected&&nodes.includes(selected),layout=radial?window.CosmericaParity.radialLayout(nodes,selected):window.CosmericaParity.clusterLayout(nodes,entities,groupOrder),pos=layout.positions,key=(radial?'radial:'+selected:'cluster')+'|'+nodes.join('|');svg.dataset.layout=radial?'radial':'cluster';
 if(key!==layoutKey){layoutKey=key;box.w=layout.w;box.h=layout.h;nav.reset();}
 const colors={Family:'#dcaa85',Friendship:'#9acbbb',Alliance:'#9acbbb',Research:'#8db9e3',Duty:'#b7a4d9',Rivalry:'#e99789',Politics:'#e1bf76',Institution:'#a1aaa6',Encounter:'#98b5a1'};
 const neighbors=new Set(edges.filter(e=>e.fromId===selected||e.toId===selected).flatMap(e=>[e.fromId,e.toId]));
 for(const p of layout.panels){const color=m.groupMeta[p.g]?.color??'#bba16c',g=svgEl('g',{class:'graph-faction'});g.append(svgEl('rect',{x:p.x,y:p.y,width:p.w,height:p.h,rx:14,fill:color,'fill-opacity':.055,stroke:color,'stroke-opacity':.7,'stroke-dasharray':'5 5'}));const label=svgEl('text',{x:p.x+16,y:p.y+27,fill:color,'font-size':16,'font-weight':600});label.textContent=p.g;const count=svgEl('text',{x:p.x+p.w-16,y:p.y+27,'text-anchor':'end',fill:'#b3b4ab','font-size':12});count.textContent=p.n;g.append(label,count);svg.append(g);}
 for(const e of edges){const a=pos.get(e.fromId),b=pos.get(e.toId),on=!selected||e.fromId===selected||e.toId===selected;svg.append(svgEl('line',{class:'graph-edge',x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:colors[e.type]??'#999','stroke-width':selected&&on?3:1.6,'stroke-dasharray':['Alliance','Encounter'].includes(e.type)?'5 4':'none',opacity:on?.72:.12}));}
 for(const [i,id] of nodes.entries()){const e=entities.get(id),p=pos.get(id),g=svgEl('g',{class:'graph-node',transform:'translate('+p.x+' '+p.y+')',opacity:selected&&selected!==id&&!neighbors.has(id)?.45:1,'aria-pressed':selected===id});g.append(svgEl('circle',{r:31,fill:'#343a35'}));
 const portrait=e.art.find(a=>/^assets\/white-sand\/portraits\/[a-z0-9-]+\.(?:webp|jpg|jpeg|png)$/.test(a.path));
 if(portrait){const clip=svgEl('clipPath',{id:'shared-netclip-'+i});clip.append(svgEl('circle',{r:29}));g.append(clip,svgEl('image',{href:window.CosmericaAssetURL?.(portrait.path)??portrait.path,x:-29,y:-29,width:58,height:58,preserveAspectRatio:'xMidYMid slice','clip-path':'url(#shared-netclip-'+i+')'}));}else{const t=svgEl('text',{'text-anchor':'middle',y:5,fill:'#e6dec9','font-size':18});t.textContent=e.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('');g.append(t);}
 g.append(svgEl('circle',{r:31,fill:'none',stroke:selected===id?'#ffe1a6':m.groupMeta[e.group]?.color??'#bba16c','stroke-width':2.5}));const n=svgEl('text',{'text-anchor':'middle',y:48,fill:'#f3eee2','font-size':13,'font-weight':600});n.textContent=e.name.length>19?e.name.slice(0,18)+'…':e.name;g.append(n);clickable(g,'Select '+e.name,()=>{const focused=document.activeElement===g;pick(id);if(focused)[...svg.querySelectorAll('.graph-node')].find(n=>n.getAttribute('aria-label')==='Select '+e.name)?.focus({preventScroll:true});});svg.append(g);}
 const counts=el('p',nodes.length+' people · '+edges.length+' connections','small');counts.setAttribute('role','status');info.replaceChildren(counts);if(selected&&entities.has(selected)){const e=entities.get(selected);info.append(el('h3',e.name),btn('Open profile',()=>open(selected)),btn('Clear selection',()=>pick('')));for(const r of edges.filter(e=>e.fromId===selected||e.toId===selected)){const other=r.fromId===selected?r.toId:r.fromId;info.append(btn(entities.get(other).name,()=>pick(other)),el('p',r.type+' · '+r.description));}}else info.append(el('p','Select a character or use the finder to inspect visible relationships.'));}
 finder.value=selected;mode.value=focus?'focus':'network';tools.append(mode,filter,finder,search,factionFilter,label);root.append(tools,nav.controls,frame,info,accessible);draw();return root;
}
function worldExplorer(m,entities,open){
 const v=window.CosmericaWhiteSandVisuals;
 if(m.workId!=='work:white-sand'||!v)return mapExplorer(m,entities,open);
 const root=el('section'),tabs=el('nav',undefined,'tabs'),host=el('div');tabs.setAttribute('aria-label','World map views');let mode='dayside';
 const choices=[['planet','Taldain'],['dayside','Dayside'],['darkside','Darkside'],['schematic','Dayside schematic']].filter(([id])=>m.mapViews?.[id]);if(!choices.length)return root;if(!choices.some(([id])=>id===mode))mode=choices[0][0];
 const byName=key=>{const names={taldain:'Taldain',dayside:'Dayside',darkside:'Darkside',ocean:'Border Ocean',storm:'Terminal Storm',iiaria:'Iiaria',elis:'Elis'};return m.sections.places.map(id=>entities.get(id)).find(e=>e.name===names[key]);};
 function render(){host.replaceChildren();for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));if(mode==='dayside'){host.append(mapExplorer(m,entities,open));return;}
 const frame=el('div',undefined,'explorer-frame');
 if(mode==='darkside'){frame.append(el('h3','Darkside · known regions'),el('p','Only documented regions are shown; no invented borders or continental outlines.'));const regions=el('div',undefined,'dark-regions');for(const key of ['iiaria','elis']){const e=byName(key);if(e)regions.append(btn(e.name,()=>open(e.id)));}frame.append(regions);}
 else{const parsed=new DOMParser().parseFromString((mode==='planet'?v.planet:v.schematic).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '),'image/svg+xml');if(parsed.querySelector('parsererror')){host.append(el('p','Diagram unavailable.'));return;}const svg=document.importNode(parsed.documentElement,true),canvas=el('div',undefined,'explorer-canvas');canvas.append(svg);frame.append(canvas);
 if(mode==='planet'){svg.setAttribute('role','img');svg.setAttribute('aria-label','Schematic binary star system of Taldain; linked regions listed below');const links=el('div',undefined,'tabs');for(const key of ['taldain','dayside','darkside','ocean','storm']){const e=byName(key);if(e)links.append(btn(e.name,()=>open(e.id)));}frame.append(links);}
 else{for(const [key,x,y] of v.points){const id=m.placeKeys[key],entity=entities.get(id);if(!entity)continue;const q={id,name:entity.name};const g=svgEl('g',{transform:'translate('+x+' '+y+')',class:'schematic-marker'});g.append(svgEl('circle',{r:5.5,fill:'#343a35',stroke:'#f0dfb5','stroke-width':1.5}));const label=svgEl('text',{'text-anchor':'middle',y:-10,fill:'#242722',stroke:'#f0dfb5','stroke-width':2,'paint-order':'stroke','font-size':12});label.textContent=q.name;g.append(label);clickable(g,q.name,()=>open(q.id));svg.append(g);}svg.setAttribute('role','group');svg.setAttribute('aria-label','Interactive Dayside schematic');const nav=camera(svg,{x:0,y:0,w:760,h:540},frame);frame.insertBefore(nav.controls,canvas);}}
 frame.append(el('p','Conceptual geography; no exact distances or borders implied.','small'));host.append(frame);}
 for(const [id,label] of choices){const b=btn(label,()=>{mode=id;render();});b.dataset.mode=id;tabs.append(b);}root.append(tabs,host);render();return root;
}
// Generic, non-spatial geography: show only explicitly directed containment links.
function geographyDirectory(m,entities,open){
 const root=el('section',undefined,'notice'),ids=new Set(m.sections.places??[]);
 root.append(el('h3','Geographic directory'),el('p','Browse documented locations and containment relationships. No positions, distances or boundaries have been verified.','small'));
 const links=m.edges.filter(e=>e.type==='within'&&ids.has(e.fromId)&&ids.has(e.toId));
 if(!links.length){root.append(el('p','No documented containment relationships at this checkpoint.','muted'));return root;}
 if(m.module==='elantris'){
   const parents=new Map();for(const edge of links){if(!parents.has(edge.toId))parents.set(edge.toId,new Set());parents.get(edge.toId).add(edge.fromId);}
   const byName=(a,b)=>entities.get(a).name.localeCompare(entities.get(b).name,'en');
   const locationButton=id=>{const b=btn(entities.get(id).name,()=>open(id));b.setAttribute('aria-label','Open location: '+entities.get(id).name);return b;};
   const groups=el('div',undefined,'location-groups');
   for(const parent of [...parents.keys()].sort(byName)){const d=el('details'),list=el('ul');d.append(el('summary','Locations within '+entities.get(parent).name),locationButton(parent));for(const child of [...parents.get(parent)].sort(byName)){const li=el('li');li.append(locationButton(child));list.append(li);}d.append(list);groups.append(d);}
   root.append(groups,el('p','Only explicit containment is grouped here. The location list below includes other documented places.','small'));return root;
 }
 const list=el('ul');for(const e of links){const li=el('li');li.append(btn(entities.get(e.fromId).name,()=>open(e.fromId)),el('span',' within '),btn(entities.get(e.toId).name,()=>open(e.toId)));list.append(li);}root.append(list);return root;
}
// Directed relationship explorer. The accessible edge list is the graph; no inferred or undirected connections.
function directedNetwork(m,entities,open,initialId=null){
 const root=el('section',undefined,'explorer-frame'),controls=el('div',undefined,'explorer-controls'),results=el('div'),count=el('p',undefined,'small');
 count.setAttribute('role','status');
 const ids=m.sections.graph??[],types=[...new Set(m.edges.map(e=>e.type))].sort();
 const finder=select('Relationship entry',[['','All entries'],...ids.map(id=>[id,entities.get(id).name])],draw);
 const filter=select('Relationship type',[['','All types'],...types.map(t=>[t,t])],draw);
 const direction=m.module==='elantris'?select('Relationship direction',[['','Either direction'],['outgoing','Outgoing'],['incoming','Incoming']],draw):null;
 if(ids.includes(initialId))finder.value=initialId;
 const toolbar=collectionControls(controls,{primary:[finder],filters:[{control:filter,defaultValue:''},...(direction?[{control:direction,defaultValue:''}]:[])],onReset:draw});
 function draw(){if(direction){direction.disabled=!finder.value;if(!finder.value)direction.value='';}toolbar.refresh();const edges=m.edges.filter(e=>(!finder.value||e.fromId===finder.value||e.toId===finder.value)&&(!filter.value||e.type===filter.value)&&(!direction?.value||direction.value==='outgoing'&&e.fromId===finder.value||direction.value==='incoming'&&e.toId===finder.value));
 count.textContent=edges.length+' visible relationships';results.replaceChildren();
 if(!edges.length){results.append(el('p','No matching relationships.','muted'));return;}
 for(const e of edges){const row=el('article',undefined,'link-row');row.append(btn(entities.get(e.fromId).name,()=>open(e.fromId)),el('span',' → '+e.type+' → '),btn(entities.get(e.toId).name,()=>open(e.toId)));if(e.description)row.append(el('p',e.description));results.append(row);}
 }
 root.append(el('p','Directed relationships supported by the selected reading checkpoint. Filter by entry or relationship type.','small'),controls,count,results);draw();return root;
}
// Broad periods from visible event-time facts; no exact order or absolute calendar inferred.
const periods=['Historical background','Reod and aftermath','Main narrative','Conflict and resolution','Timing not established'];
function eventPeriod(time){
 if(!time)return periods[4];
 if(/^(Ten years before the opening narrative|Immediately following the Reod|After the Reod|Following Iadon's accession)/i.test(time))return periods[1];
 if(/^(Undated historical period|Before the Reod|Approximately .* before the opening narrative|About half a year before|Just over six months before)/i.test(time))return periods[0];
 if(/^(By the epilogue|Following the conflicts|During the invasion|During the late narrative|After Telrii's death|Following Roial's death)/i.test(time))return periods[3];
 if(/^(Opening narrative|During opening narrative|During Raoden's |Before Telrii's coronation|After Iadon's reign|During Telrii's reign)/i.test(time))return periods[2];
 return periods[4];
}
function timelineEntries(m,entities){
 return (m.sections.lore??[]).map(id=>entities.get(id)).filter(e=>e?.type==='event').map(e=>{const time=e.facts.find(f=>f.key==='event-time')?.value??'';return {id:e.id,name:e.name,description:e.description,time,period:eventPeriod(time),text:[e.name,e.description,...e.aliases,...e.details.map(f=>f.value)].join(' ').toLowerCase()};}).sort((a,b)=>periods.indexOf(a.period)-periods.indexOf(b.period)||a.name.localeCompare(b.name,'en'));
}
function relativeTimeline(m,entities,open){
 const root=el('section',undefined,'explorer-frame relative-timeline'),controls=el('div',undefined,'explorer-controls'),results=el('div'),count=el('p',undefined,'small'),entries=timelineEntries(m,entities),query=el('input');
 query.type='search';query.placeholder='Search history';query.setAttribute('aria-label','Search history');count.setAttribute('role','status');
 const filter=select('Historical period',[['','All periods'],...periods.filter(p=>entries.some(e=>e.period===p)).map(p=>[p,p])],draw);
 const toolbar=collectionControls(controls,{primary:[query],filters:[{control:filter,defaultValue:''}],onReset:draw});
 function draw(){toolbar.refresh();const q=query.value.trim().toLowerCase().split(/\s+/).filter(Boolean),matches=entries.filter(e=>(!filter.value||e.period===filter.value)&&q.every(word=>e.text.includes(word)));count.textContent=matches.length+' / '+entries.length+' documented events';results.replaceChildren();for(const period of periods){const group=matches.filter(e=>e.period===period);if(!group.length)continue;const section=el('div',undefined,'timeline-period');section.append(el('h3',period));for(const e of group){const row=el('article',undefined,'timeline-event'),b=btn(e.name,()=>open(e.id));row.append(b);if(e.time)row.append(el('p',e.time,'small'));if(e.description)row.append(el('p',e.description));section.append(row);}results.append(section);}if(!matches.length)results.append(el('p',entries.length?'No matching events.':'No documented events at this reading checkpoint.','muted'));}
 query.addEventListener('input',draw);root.append(el('p','Events are grouped by their documented relative timing. Within a period, entries are alphabetical, not a precise sequence; overlapping events may share a period.','small'),controls,count,results);draw();return root;
}
window.CosmericaExplorers=Object.freeze({mapExplorer,graphExplorer,worldExplorer,geographyDirectory,directedNetwork,timelineEntries,relativeTimeline,collectionControls});
})();