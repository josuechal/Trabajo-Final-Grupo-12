'use strict';
// Aplicación local. Los datos de las cuentas se guardan en este navegador.
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e = escapeHTML;
const money = n => 'S/ ' + Number(n).toLocaleString('es-PE');
const uid = () => crypto.randomUUID();
const today = () => new Date().toLocaleDateString('en-CA');
const photoIds = ['photo-1600585154340-be6161a56a0c','photo-1600210492486-724fe5c67fb0','photo-1600607687920-4e2a09cf159d','photo-1522708323590-d24dbb6b0267','photo-1502672260266-1c1ef2d93688','photo-1560448204-e02f11c3d0e2'];
const photo = (i, w = 800) => `https://images.unsplash.com/${photoIds[i % photoIds.length]}?auto=format&fit=crop&w=${w}&q=80`;
const seeds = [
  ['Habitación amoblada cerca de la PUCP','San Miguel','Habitación',850,1,1,24,true,false,'Av. Universitaria 1200, cerca de PUCP y UPC',-12.075,-77.088],
  ['Un espacio para tu nueva historia','Pueblo Libre','Departamento',1650,2,2,72,false,true,'Av. Bolívar 900, cerca de la UPN',-12.075,-77.063],
  ['Luz natural y una vista que enamora','Miraflores','Departamento',2100,2,2,85,true,true,'Calle Berlín 500, cerca del parque Kennedy',-12.119,-77.035],
  ['Tu primer hogar, cerca de todo','Pueblo Libre','Minidepartamento',900,1,1,32,true,false,'Av. La Marina 1100, cerca de PUCP',-12.083,-77.07],
  ['Un hogar para ti y tu mejor amigo','Surquillo','Departamento',1850,2,1,68,false,true,'Av. Angamos Este 1000, cerca del Metropolitano',-12.112,-77.015],
  ['Tranquilidad a pasos del malecón','Barranco','Departamento',2400,2,2,90,true,true,'Av. Grau 600, cerca de la plaza de Barranco',-12.145,-77.02]
];
function initialState() {
  return {version:1,users:[{id:'rosa',name:'Rosa Vargas',email:'rosa@demo.local',role:'owner',verified:true,demo:true},{id:'lucia',name:'Lucía Quispe',email:'lucia@demo.local',role:'tenant',demo:true}],properties:seeds.map((a,i)=>({id:'home'+i,title:a[0],district:a[1],type:a[2],price:a[3],beds:a[4],baths:a[5],area:a[6],furnished:a[7],pets:a[8],address:a[9],lat:a[10],lng:a[11],owner:'rosa',photos:Array.from({length:5},(_,j)=>photo(i+j)),description:'Un espacio acogedor, iluminado y bien distribuido, cerca de transporte público, parques y comercios. La dirección mostrada es referencial. Coordina una visita para conocer todos los detalles.',services:['Agua','Internet'],status:'active',updated:Date.now(),views:0,contacts:0,slots:['Martes 15:00','Martes 16:00','Jueves 15:00','Sábado 10:00'],demo:true})),favorites:{},alerts:[],messages:[],visits:[],rentals:[],reviews:[],verification:[],drafts:{}};
}
let db;
try {db=JSON.parse(localStorage.getItem('nido-v1')) || initialState();} catch {db=initialState();}
let currentId=sessionStorage.getItem('nido-user');
let selection=[];
let filters={query:'',type:'',min:'',max:'',beds:'',baths:'',area:'',pets:false,furnished:false,radius:'5',sort:'recommended'};
let mapView=false;
let pendingAction=null;
let toastTimer;
const user=()=>db.users.find(u=>u.id===currentId);
const isOwner=()=>user()?.role==='owner';
function save(){try{localStorage.setItem('nido-v1',JSON.stringify(db));return true;}catch{toast('No se pudo guardar: el almacenamiento está lleno o bloqueado. Reduce el tamaño de las fotos.');return false;}}
function toast(text){$('#toast').textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',5500);}
function activeProperties(){return db.properties.filter(p=>p.status==='active' && Date.now()-p.updated<30*86400000);}
function property(id){return db.properties.find(p=>p.id===id);}
function ownerOf(p){return db.users.find(u=>u.id===p.owner);}
function favorites(){return db.favorites[currentId]||[];}
function modal(title, html) {
  const dialog = $('#modal');
  const content = $('#modal-content');
  const replacingFocusedContent = content.contains(document.activeElement);
  content.innerHTML = `<h2 id="modal-title" tabindex="-1">${e(title)}</h2>${html}`;
  if (!dialog.open) dialog.showModal();
  else if (replacingFocusedContent) $('#modal-title').focus();
}
function closeModal(){$('#modal').close();}
function requireUser(action){if(user()){action();return;}pendingAction=action;auth();}
function setUser(id) {
  currentId = id;
  sessionStorage.setItem('nido-user', id);
  closeModal();
  const action = pendingAction;
  pendingAction = null;
  if (isAdmin() && !action && location.hash !== '#administracion') {
    location.hash = 'administracion';
    return;
  }
  render();
  if (action) action();
}
function field(label,name,type='text',value='',extra=''){return `<label class="field"><span>${label}</span><input class="form-control" name="${name}" type="${type}" value="${e(value)}" ${extra}></label>`;}
function selectField(label,name,options,value=''){return `<label class="field"><span>${label}</span><select class="form-select" name="${name}">${options.map(([v,t])=>`<option value="${e(v)}" ${String(v)===String(value)?'selected':''}>${e(t)}</option>`).join('')}</select></label>`;}
function empty(title,text){return `<div class="empty"><span class="eyebrow">UN NUEVO COMIENZO</span><h3>${e(title)}</h3><p>${e(text)}</p><a class="button secondary" href="#explorar">Explorar viviendas</a></div>`;}
function header(){const route=location.hash||'#inicio';$('#nav').innerHTML=[['#explorar','Explorar viviendas'],['#favoritos','Favoritos'],['#actividad','Mi actividad'],...(isOwner()?[['#panel','Mi panel'],['#verificacion','Mi verificación']]:[]),...(isAdmin()?[['#administracion','Panel de administración'],['#solicitudes','Solicitudes']]:[])].map(([h,t])=>`<a href="${h}" class="nav-link${route===h?' active':''}"${route===h?' aria-current="page"':''}>${t}</a>`).join('');$('#account').textContent=user()?user().name.split(' ')[0]+' ▾':'Ingresar';}
function searchForm() {
  const places = ['San Miguel','Pueblo Libre','Miraflores','Surquillo','Barranco','La Molina','Santiago de Surco','Los Olivos','Jesús María','San Isidro','Lince','PUCP','UPN','UPC','Metropolitano'];
  const types = ['Departamento','Habitación','Minidepartamento','Casa','Dúplex','Estudio'];
  return `<form id="search-form" class="search-box">
    <label class="field">
      <span>¿Dónde quieres vivir?</span>
      <input class="form-control" name="query" aria-label="Distrito, dirección o punto de interés" placeholder="Distrito, universidad o dirección" value="${e(filters.query)}" list="places">
    </label>
    <datalist id="places">${places.map(place => `<option value="${place}">`).join('')}</datalist>
    ${selectField('Tipo de vivienda','type',[['','Todos los tipos'], ...types.map(type => [type,type])],filters.type)}
    ${field('Presupuesto máximo','max','number',filters.max,'min="0" placeholder="S/ Sin límite"')}
    ${selectField('Radio del punto de interés','radius',[[1,'1 km'],[3,'3 km'],[5,'5 km'],[10,'10 km']],filters.radius)}
    <button class="button" type="submit">⌕ &nbsp; Buscar hogar</button>
  </form>`;
}
function card(p){const saved=favorites().includes(p.id);return `<article class="card h-100"><div class="card-image"><a href="#vivienda/${p.id}" aria-label="Ver ${e(p.title)}"><img src="${e(p.photos[0])}" alt="${e(p.type)} en ${e(p.district)}: vista del ambiente principal" loading="lazy"></a><span class="tag">${ownerOf(p)?.verified?(ownerOf(p).verificationMode==='local-review'?'✓ APROBACIÓN LOCAL':'✓ ANUNCIANTE DEMO VERIFICADO'):'IDENTIDAD PENDIENTE'}</span><button class="icon-btn favorite ${saved?'saved':''}" data-favorite="${p.id}" aria-label="${saved?'Quitar de':'Guardar en'} favoritos: ${e(p.title)}" aria-pressed="${saved}">${saved?'♥':'♡'}</button></div><div class="card-body"><div class="location">⌖ ${e(p.district)}, Lima · ${e(p.type)}</div><h3><a href="#vivienda/${p.id}">${e(p.title)}</a></h3><div class="price">${money(p.price)} <small>/ mes</small></div><div class="features"><span>▱ ${p.beds} hab.</span><span>◫ ${p.baths} baño${p.baths>1?'s':''}</span><span>⊞ ${p.area} m²</span>${p.pets?'<span>♧ Mascotas</span>':''}</div><div class="card-bottom"><label><input type="checkbox" data-compare="${p.id}" ${selection.includes(p.id)?'checked':''}> Comparar</label><button data-detail="${p.id}">Ver vivienda ↗</button></div></div></article>`;}
function propertyGrid(items) {
  if (!items.length) return '';
  const columns = items.map(item => `<div class="col">${card(item)}</div>`).join('');
  return `<div class="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">${columns}</div>`;
}
function home(){return `<section class="hero"><div><span class="pill">✦ &nbsp; Tu próximo capítulo empieza en casa</span><h1>Un lugar para vivir.<br><em>Un hogar para ti.</em></h1><p>Encuentra tu espacio en Lima, compara con calma y conecta con propietarios en un solo lugar.</p><div class="trust-line"><span><b>✓</b> Información clara</span><span><b>✓</b> Sin vueltas</span><span><b>✓</b> A tu medida</span></div></div><div class="hero-art"><img src="${photo(0,1100)}" alt="Casa luminosa con jardín y amplios ventanales"><div class="photo-tag"><span>⌂</span><div><strong>Tu lugar está más cerca</strong><small>Pequeños comienzos. Grandes historias.</small></div></div></div></section><section class="search-section" aria-label="Buscar vivienda">${searchForm()}</section><section class="content"><div class="section-heading"><div><span class="eyebrow">ESPACIOS CON POSIBILIDADES</span><h2>Encuentra un lugar que se sienta tuyo</h2><p>Una selección para empezar a imaginar tu próximo hogar.</p></div><a class="text-button" href="#explorar">Ver todas las viviendas ↗</a></div>${propertyGrid(activeProperties().slice(0,3))}<div class="why"><div><span class="eyebrow">ALQUILAR PUEDE SER MÁS SIMPLE</span><h2>Menos búsquedas.<br>Más certezas.</h2><p>Todo lo que necesitas para dar el siguiente paso, a tu ritmo.</p></div><div><span class="num">01</span><h3>Encuentra tu espacio</h3><p>Filtra por lo que de verdad importa: tu presupuesto, tu zona y hasta tu compañero de cuatro patas.</p></div><div><span class="num">02</span><h3>Conoce antes de decidir</h3><p>Compara viviendas, conversa con el propietario y coordina una visita sin salir de Nido.</p></div></div></section>`;}
const landmarks={pucp:[-12.069,-77.079],upn:[-12.075,-77.063],upc:[-12.078,-77.093],metropolitano:[-12.111,-77.025]};
function distance(a,b){const rad=Math.PI/180;const lat=(b[0]-a[0])*rad,lng=(b[1]-a[1])*rad;const h=Math.sin(lat/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(lng/2)**2;return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));}
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function filtered(){const q=normalize(filters.query.trim());const landmark=Object.entries(landmarks).find(([k])=>q.includes(k));let items=activeProperties().filter(p=>(!q||(landmark?distance([p.lat,p.lng],landmark[1])<=Number(filters.radius):normalize(p.district+' '+p.address+' '+p.title).includes(q)))&&(!filters.type||p.type===filters.type)&&(!filters.min||p.price>=Number(filters.min))&&(!filters.max||p.price<=Number(filters.max))&&(!filters.beds||p.beds>=Number(filters.beds))&&(!filters.baths||p.baths>=Number(filters.baths))&&(!filters.area||p.area>=Number(filters.area))&&(!filters.pets||p.pets)&&(!filters.furnished||p.furnished));if(filters.sort==='low')items.sort((a,b)=>a.price-b.price);if(filters.sort==='high')items.sort((a,b)=>b.price-a.price);if(filters.sort==='new')items.sort((a,b)=>b.updated-a.updated);return items;}
function map(items){return `<section aria-label="Mapa de resultados">
  ${zoomControls('result-map','el mapa')}
  <div class="map" id="result-map" tabindex="0" role="region" aria-label="Mapa esquemático de Lima. Usa las flechas para desplazar el mapa ampliado.">
  <div class="map-canvas"><svg viewBox="0 0 1000 530" aria-hidden="true"><rect width="1000" height="530" fill="#e7eddf"/><path d="M0 0H280L370 180 490 340 580 530H0Z" fill="#b9d9d8"/><g stroke="#fff" stroke-width="13"><path d="M280 20L930 470M350 0L980 400M380 0L560 530M510 0L700 530M670 0L800 530M270 170L950 100M350 290L1000 220M460 400L1000 350"/></g><g fill="#bad1aa"><rect x="570" y="80" width="70" height="65" rx="15"/><rect x="750" y="280" width="80" height="50" rx="15"/></g><g fill="#5e776c" font-size="16" font-family="sans-serif"><text x="340" y="90">SAN MIGUEL</text><text x="570" y="180">PUEBLO LIBRE</text><text x="680" y="330">MIRAFLORES</text><text x="820" y="270">SURQUILLO</text><text x="760" y="470">BARRANCO</text><text x="80" y="330" transform="rotate(-30 80 330)">OCÉANO PACÍFICO</text></g></svg>${items.map(p=>`<button class="pin" style="left:${Math.min(92,Math.max(30,35+(p.lng+77.1)*500))}%;top:${Math.min(87,Math.max(10,12+(-p.lat-12.06)*780))}%" data-detail="${p.id}" aria-label="${e(p.title)}, ${money(p.price)}, ${e(p.district)}">${money(p.price)}</button>`).join('')}</div></div><p class="map-caption">Ubicaciones referenciales. Consulta la ficha para abrir OpenStreetMap.</p></section>`;}
function explore(){const items=filtered();return `<section class="content"><div class="section-heading"><div><span class="eyebrow">ENCUENTRA TU LUGAR</span><h1>Tu próximo hogar, a tu manera</h1><p>Busca cerca de lo que te importa.</p></div><button class="button secondary" id="save-alert">＋ Guardar búsqueda</button></div>${searchForm()}<div class="filters">${['Departamento','Habitación','Minidepartamento','Casa','Dúplex','Estudio'].map(t=>`<button class="chip ${filters.type===t?'selected':''}" data-type="${t}" aria-pressed="${filters.type===t}">${t}</button>`).join('')}<label class="chip"><input id="pets" type="checkbox" ${filters.pets?'checked':''}> Acepta mascotas</label><label class="chip"><input id="furnished" type="checkbox" ${filters.furnished?'checked':''}> Amoblado</label><button class="chip" id="more-filters">☷ Más filtros</button><button class="text-button" id="reset-filters">Limpiar filtros</button></div><div class="results-toolbar"><span><strong>${items.length} viviendas</strong> ${filters.query?'en tu búsqueda':'disponibles en Lima'}</span><div class="inline"><select class="control" id="sort" aria-label="Ordenar viviendas"><option value="recommended">Recomendadas</option><option value="low">Menor precio</option><option value="high">Mayor precio</option><option value="new">Más recientes</option></select><div class="view-toggle"><button class="chip ${!mapView?'selected':''}" data-view="list" aria-pressed="${!mapView}">▦ Lista</button><button class="chip ${mapView?'selected':''}" data-view="map" aria-pressed="${mapView}">⌖ Mapa</button></div></div></div>${items.length?(mapView?map(items):propertyGrid(items)):empty('No encontramos una coincidencia','Prueba otro distrito o amplía tu presupuesto y tus filtros.')}</section>`;}
// Rebuilding a view replaces its controls. Remember the active control on in-place updates.
function controlFocusSelector(control) {
  if (!control.closest('#main, #nav')) return '';
  if (control.id) return '#' + CSS.escape(control.id);
  const keys = control.getAttributeNames().filter(name => name.startsWith('data-'));
  if (keys.length) return keys.map(name => `[${name}="${CSS.escape(control.getAttribute(name))}"]`).join('');
  if (control.form?.id) {
    const form = '#' + CSS.escape(control.form.id);
    if (control.name) return form + ` [name="${CSS.escape(control.name)}"]`;
    if (control.type === 'submit') return form + ' [type=submit]';
  }
  return control.matches('a[href]') ? `a[href="${CSS.escape(control.getAttribute('href'))}"]` : '';
}

let ownerDashboardCharts = [];
function clearOwnerDashboardCharts() {
  for (const chart of ownerDashboardCharts) chart.destroy();
  ownerDashboardCharts = [];
}

function render(){
  const focusSelector = controlFocusSelector(document.activeElement);
  clearAdminCharts();clearOwnerDashboardCharts();header();const route=location.hash.slice(1)||'inicio';if(route.startsWith('vivienda/')){$('#main').innerHTML=`<section class="content"><a href="#explorar" class="text-button">← Volver a resultados</a><div id="property-page"></div></section>`;detailPage(route.split('/')[1]);}else if(route==='explorar')$('#main').innerHTML=explore();else if(route==='favoritos')$('#main').innerHTML=`<section class="content"><div class="section-heading"><div><span class="eyebrow">TUS POSIBILIDADES</span><h1>Espacios que te gustan</h1><p>Guarda hoy. Decide con calma.</p></div></div>${propertyGrid(db.properties.filter(p=>favorites().includes(p.id)))||empty('Tu lista empieza aquí',user()?'Guarda las viviendas que te gustan con el corazón.':'Ingresa para guardar tus favoritos en este navegador.')}</section>`;else if(route==='verificacion')$('#main').innerHTML=verificationPage();else if(route==='administracion')$('#main').innerHTML=adminDashboardPage();else if(route==='solicitudes')$('#main').innerHTML=adminRequestsPage();else if(route==='panel')$('#main').innerHTML=dashboard();else if(route==='actividad')$('#main').innerHTML=activity();else $('#main').innerHTML=home();bind();if(route==='administracion' && isAdmin()){bindAdminDashboard();drawAdminCharts();} else if(route==='panel' && isOwner()){drawOwnerDashboardCharts();}compareBar();$('#sort')&&($('#sort').value=filters.sort);
  if (focusSelector) ($(focusSelector) || $('#main')).focus({preventScroll: true});
}
function bind(){
  const mapViewport = $('#result-map');
  if (mapViewport) bindZoom(mapViewport, mapViewport.previousElementSibling);
  const form=$('#search-form');if(form)form.onsubmit=event=>{event.preventDefault();Object.assign(filters,Object.fromEntries(new FormData(form)));if(location.hash==='#explorar')render();else location.hash='explorar';};$$('[data-favorite]').forEach(b=>b.onclick=()=>requireUser(()=>{const list=db.favorites[currentId]||[];db.favorites[currentId]=list.includes(b.dataset.favorite)?list.filter(id=>id!==b.dataset.favorite):[...list,b.dataset.favorite];save();render();}));$$('[data-compare]').forEach(c=>c.onchange=()=>{const id=c.dataset.compare;if(c.checked&&selection.length===3){c.checked=false;toast('Puedes comparar hasta tres viviendas.');return;}selection=c.checked?[...selection,id]:selection.filter(x=>x!==id);compareBar();});$$('[data-detail]').forEach(b=>b.onclick=()=>{closeModal();location.hash='vivienda/'+b.dataset.detail;});$$('[data-type]').forEach(b=>b.onclick=()=>{filters.type=filters.type===b.dataset.type?'':b.dataset.type;render();});for(const id of ['pets','furnished'])if($('#'+id))$('#'+id).onchange=event=>{filters[id]=event.target.checked;render();};$$('[data-view]').forEach(b=>b.onclick=()=>{mapView=b.dataset.view==='map';render();});if($('#sort'))$('#sort').onchange=event=>{filters.sort=event.target.value;render();};if($('#more-filters'))$('#more-filters').onclick=moreFilters;if($('#reset-filters'))$('#reset-filters').onclick=()=>{filters={query:'',type:'',min:'',max:'',beds:'',baths:'',area:'',pets:false,furnished:false,radius:'5',sort:'recommended'};render();};if($('#save-alert'))$('#save-alert').onclick=()=>requireUser(()=>{db.alerts.push({id:uid(),user:currentId,filters:{...filters},created:Date.now()});save();toast('Búsqueda guardada. Las coincidencias nuevas aparecerán en Mi actividad.');});bindActivity();bindDashboard();bindVerification();}
function moreFilters(){modal('Ajusta tu búsqueda',`<form id="filter-form"><div class="form-grid">${field('Precio mínimo (S/)','min','number',filters.min,'min="0"')}${field('Precio máximo (S/)','max','number',filters.max,'min="0"')}${selectField('Habitaciones desde','beds',[['','Cualquiera'],[1,'1'],[2,'2'],[3,'3'],[4,'4']],filters.beds)}${selectField('Baños desde','baths',[['','Cualquiera'],[1,'1'],[2,'2'],[3,'3']],filters.baths)}${field('Área mínima (m²)','area','number',filters.area,'min="0"')}${selectField('Radio cerca de PUCP, UPN, UPC o Metropolitano','radius',[[1,'1 km'],[3,'3 km'],[5,'5 km'],[10,'10 km']],filters.radius)}</div><p>El radio se aplica a los puntos de interés de referencia. Las direcciones de anuncios de demostración son aproximadas.</p><div class="form-actions"><button class="button">Aplicar filtros</button></div></form>`);$('#filter-form').onsubmit=event=>{event.preventDefault();const values=Object.fromEntries(new FormData(event.target));if(values.min&&values.max&&Number(values.min)>Number(values.max)){toast('El precio mínimo debe ser menor que el máximo.');return;}Object.assign(filters,values);closeModal();render();};}
function compareBar(){const bar=$('#compare-bar');selection=selection.filter(id=>property(id));bar.hidden=!selection.length;bar.innerHTML=`<span><b>${selection.length} de 3</b> viviendas seleccionadas</span><button class="button small" id="compare-open">Comparar ↗</button><button class="icon-btn" id="compare-clear" aria-label="Vaciar comparación">✕</button>`;$('#compare-clear').onclick=()=>{selection=[];render();};$('#compare-open').onclick=()=>{const items=selection.map(property);modal('Un hogar al lado del otro',`<div class="table-wrap"><table><thead><tr><th>Características</th>${items.map(p=>`<th>${e(p.title)}</th>`).join('')}</tr></thead><tbody>${[['Distrito',p=>p.district],['Alquiler mensual',p=>money(p.price)],['Tipo',p=>p.type],['Habitaciones',p=>p.beds],['Baños',p=>p.baths],['Área',p=>p.area+' m²'],['Mascotas',p=>p.pets?'Sí':'No'],['Amoblado',p=>p.furnished?'Sí':'No'],['Servicios incluidos',p=>p.services.join(', ')||'Ninguno'],['Separación (10 %)',p=>money(p.price*.1)]].map(([t,fn])=>`<tr><th>${t}</th>${items.map(p=>`<td>${e(fn(p))}</td>`).join('')}</tr>`).join('')}<tr><th>Ver más</th>${items.map(p=>`<td><button class="button small" data-detail="${p.id}">Ver ficha</button></td>`).join('')}</tr></tbody></table></div><div class="form-actions"><button class="button secondary" id="share-comparison">Copiar comparación</button></div>`);$$('[data-detail]',$('#modal')).forEach(b=>b.onclick=()=>{closeModal();location.hash='vivienda/'+b.dataset.detail;});$('#share-comparison').onclick=async()=>{const text=items.map(p=>`${p.title} · ${p.district} · ${money(p.price)}/mes · ${p.beds} hab. · ${p.area} m²`).join('\n');try{await navigator.clipboard.writeText(text);toast('Comparación copiada. Puedes compartirla con tu familia.');}catch{modal('Tu comparación',`<label class="field"><span>Copia este texto para compartirlo</span><textarea readonly rows="8">${e(text)}</textarea></label>`);}};};}
function detailPage(id){const p=property(id);if(!p){$('#property-page').innerHTML=empty('Esta vivienda no existe','Vuelve a explorar las opciones disponibles.');return;}p.views++;save();const owner=ownerOf(p);const available=activeProperties().some(x=>x.id===p.id);$('#property-page').innerHTML=`<div class="section-heading"><div><span class="eyebrow">${e(p.type.toUpperCase())} EN ${e(p.district.toUpperCase())}</span><h1>${e(p.title)}</h1><p>⌖ ${e(p.address)} · Lima</p></div><span class="tag soft">${available?'● Disponible':p.status==='reserved'?'Separado':'No disponible'}</span></div>${galleryMarkup(p)}<p class="muted">${p.demo?'Fotografías ilustrativas de Unsplash · Anuncio ficticio para pruebas.':'Fotografías proporcionadas por el anunciante.'}</p><div class="detail-grid"><div class="stack"><div class="box"><h3>Un espacio para tu día a día</h3><div class="features"><span>${p.beds} habitaciones</span><span>${p.baths} baños</span><span>${p.area} m²</span><span>${p.furnished?'Amoblado':'Sin amoblar'}</span><span>${p.pets?'Acepta mascotas':'No acepta mascotas'}</span></div><p>${e(p.description)}</p></div><div class="box"><h3>Servicios incluidos en el alquiler</h3><p>${p.services.length?p.services.map(s=>'✓ '+e(s)).join(' &nbsp; · &nbsp; '):'No incluye servicios.'}</p><p class="muted">Los servicios no listados se coordinan y pagan por separado.</p></div><div class="box"><h3>Conoce la zona</h3><p>${e(p.address)}, ${e(p.district)}. Ubicación referencial.</p><a class="text-button" target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=16/${p.lat}/${p.lng}">Abrir ubicación en OpenStreetMap ↗</a></div><div class="box"><h3>Reseñas de alquileres</h3>${db.reviews.filter(r=>r.target===p.owner).map(r=>`<p><b>${'★'.repeat(r.rating)}</b> · ${e(db.users.find(u=>u.id===r.author)?.name)}<br>${e(r.text)}</p>`).join('')||'<p>Aún no hay reseñas de alquileres concretados.</p>'}</div></div><aside class="stack"><div class="box"><div class="price">${money(p.price)} <small>/ mes</small></div><p>Separación: ${money(p.price*.1)} (10 %). Se descuenta del primer alquiler.</p><div class="stack"><button class="button" id="visit-property" ${!available?'disabled':''}>Agendar una visita</button><button class="button secondary" id="chat-property">Conversar con ${e(owner?.name.split(' ')[0]||'propietario')}</button><button class="text-button" id="reserve-property" ${!available?'disabled':''}>Simular separación del inmueble</button></div></div><div class="box"><h3>${e(owner?.name||'Propietario')}</h3><span class="tag soft">${e(verificationBadge(owner))}</span><p>Las respuestas dependen del propietario. Sin tiempo promedio disponible todavía.</p><p class="muted">Última actualización: ${new Date(p.updated).toLocaleDateString('es-PE')}</p></div></aside></div>`;$('#visit-property').onclick=()=>requireUser(()=>visitForm(p));$('#chat-property').onclick=()=>requireUser(()=>chat(p));$('#reserve-property').onclick=()=>requireUser(()=>reserve(p));bindGallery(p);}
async function hashPassword(password,salt){const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:120000,hash:'SHA-256'},material,256);return Array.from(new Uint8Array(bits),x=>x.toString(16).padStart(2,'0')).join('');}
function auth(register=false){modal(register?'Empieza tu próxima historia':'Qué bueno verte por aquí',`<p>${register?'Crea una cuenta local para guardar tus búsquedas y coordinar visitas.':'Ingresa a tu cuenta o recorre el sistema con un perfil de demostración.'}</p><form id="auth-form"><div class="form-grid">${register?field('Nombre completo','name','text','','required maxlength="70" autocomplete="name"'):''}${field('Correo electrónico','email','email','','required autocomplete="email"')}${field('Contraseña','password','password','','required minlength="8" maxlength="128" autocomplete="'+(register?'new-password':'current-password')+'"')}${register?selectField('Quiero usar Nido como','role',[['tenant','Inquilino/a'],['owner','Propietario/a']]):''}${register?'<label class="full inline"><input name="consent" type="checkbox" required> Entiendo que esta cuenta y sus datos se guardan en este navegador.</label>':''}</div><div id="auth-error" role="alert"></div><div class="form-actions"><button class="button">${register?'Crear cuenta':'Ingresar'}</button></div></form><button class="text-button" id="auth-switch">${register?'Ya tengo una cuenta':'Quiero crear una cuenta'}</button><div class="notice"><b>Prueba sin registrarte</b><p>Perfiles ficticios para explorar las funciones. Comparten los datos locales del navegador.</p><div class="inline"><button class="button secondary small" id="demo-tenant">Soy Lucía · Inquilina</button><button class="button secondary small" id="demo-owner">Soy Rosa · Propietaria</button><button class="button secondary small" id="demo-admin">Administración · Demo</button></div></div><p class="muted">El acceso con Google requiere configurar OAuth y un servidor; no está conectado en esta versión local.</p>`);$('#auth-switch').onclick=()=>auth(!register);$('#demo-tenant').onclick=()=>setUser('lucia');$('#demo-owner').onclick=()=>setUser('rosa');$('#demo-admin').onclick=()=>setUser('admin-demo');$('#auth-form').onsubmit=async event=>{event.preventDefault();const f=Object.fromEntries(new FormData(event.target));const submit=$('button[type="submit"],.form-actions button',event.target);submit.disabled=true;try{const email=f.email.trim().toLowerCase();if(register){if(db.users.some(u=>u.email===email))throw Error('Ya existe una cuenta con este correo.');const salt=uid();const u={id:uid(),name:f.name.trim(),email,role:f.role,salt,password:await hashPassword(f.password,salt),verified:false};if(!u.name)throw Error('Escribe tu nombre.');db.users.push(u);if(!save()){db.users.pop();throw Error('No se pudo guardar la cuenta.');}setUser(u.id);}else{const u=db.users.find(u=>u.email===email&&!u.demo);if(!u||await hashPassword(f.password,u.salt)!==u.password)throw Error('Correo o contraseña incorrectos.');setUser(u.id);}}catch(error){$('#auth-error').innerHTML=`<p class="notice error">${e(error.message)}</p>`;}finally{submit.disabled=false;}};}
function account(){if(!user()){auth();return;}modal('Tu cuenta',`<div class="box"><h3>${e(user().name)}</h3><p>${e(user().email)} · ${isAdmin()?'Administración local':isOwner()?'Propietario/a':'Inquilino/a'}</p><span class="tag soft">${user().demo?'Perfil de demostración':e(verificationBadge(user()))}</span></div><div class="form-actions">${isOwner()?'<button class="button secondary" id="verify-account">Verificación</button>':''}<button class="button" id="logout">Cerrar sesión</button></div>`);$('#logout').onclick=()=>{currentId=null;sessionStorage.removeItem('nido-user');pendingAction=null;closeModal();render();};if($('#verify-account'))$('#verify-account').onclick=verification;}

function availableVisitSlots(p, date, excludeVisitId = null) {
  const weekdays = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  return p.slots.filter(slot => {
    const [day, time] = slot.split(' ');
    const start = new Date(date + 'T' + time + ':00');
    if (day !== weekdays[start.getDay()] || start <= new Date()) return false;
    return !db.visits.some(visit => visit.id !== excludeVisitId && visit.property === p.id &&
      visit.date === date && visit.slot === slot && !['rejected','cancelled'].includes(visit.status));
  });
}

function visitSlots(slots, selected = '') {
  return `<fieldset class="visit-slots">
    <legend>Horarios de visita</legend>
    ${slots.length ? `<div class="slots">${slots.map(slot => `
      <label class="chip"><input type="radio" name="slot" required value="${e(slot)}"
        ${slot === selected ? 'checked' : ''}>${e(slot)}</label>`).join('')}</div>`
      : '<p>No hay horarios disponibles para esta fecha. Elige otro día.</p>'}
  </fieldset>`;
}

function visitForm(p) {
  if (p.owner === currentId) {
    toast('No puedes solicitar una visita a tu propio anuncio.');
    return;
  }
  modal('Ven a conocer tu próximo hogar', `<p>${e(p.title)} · ${e(p.district)}</p>
    <form id="visit-form">
      ${field('Fecha de visita','date','date','','required min="' + today() + '"')}
      <div id="visit-slots">${visitSlots(p.slots)}</div>
      <label class="field"><span>Mensaje para el propietario (opcional)</span>
        <textarea name="note" maxlength="500" rows="2"></textarea>
      </label>
      <p id="visit-summary" class="notice" role="status">Elige una fecha y un horario para revisar tu solicitud.</p>
      <p>La visita quedará pendiente de confirmación. Podrás consultar su estado en Mi actividad.</p>
      <div id="visit-error" role="alert"></div>
      <div class="form-actions"><button class="button">Solicitar visita</button></div>
    </form>`);
  const form = $('#visit-form');
  const date = form.elements.date;
  const summary = $('#visit-summary');
  const error = $('#visit-error');
  function updateSummary() {
    const slot = form.querySelector('[name="slot"]:checked')?.value;
    if (date.value && !form.querySelector('[name="slot"]')) {
      summary.textContent = 'Elige otra fecha para encontrar un horario disponible.';
    } else if (date.value && slot) {
      const day = new Date(date.value + 'T12:00:00').toLocaleDateString('es-PE', {day:'numeric', month:'long', year:'numeric'});
      summary.textContent = `Solicitarás una visita a «${p.title}» el ${day}, a las ${slot.split(' ')[1]}.`;
    } else {
      summary.textContent = 'Elige una fecha y un horario para revisar tu solicitud.';
    }
  }
  function updateSlots() {
    const current = form.querySelector('[name="slot"]:checked')?.value;
    const slots = date.value ? availableVisitSlots(p, date.value) : p.slots;
    $('#visit-slots').innerHTML = visitSlots(slots, current);
    form.querySelector('.form-actions button').disabled = slots.length === 0;
    updateSummary();
  }
  form.onchange = event => {
    error.textContent = '';
    if (event.target === date) updateSlots();
    if (event.target.name === 'slot') updateSummary();
  };
  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    const slot = data.get('slot');
    const current = activeProperties().find(item => item.id === p.id);
    if (!current) {
      error.textContent = 'Esta vivienda ya no está disponible.';
      return;
    }
    if (!availableVisitSlots(current, date.value).includes(slot)) {
      updateSlots();
      error.textContent = 'Esa franja ya no está disponible. Elige otra fecha u otro horario.';
      return;
    }
    const visit = {id:uid(), property:p.id, tenant:currentId, owner:p.owner, date:date.value,
      slot, note:data.get('note').trim(), status:'pending', created:Date.now()};
    db.visits.push(visit);
    if (!save()) {
      db.visits.pop();
      error.textContent = 'No se pudo guardar la solicitud. Tus datos siguen en el formulario.';
      return;
    }
    closeModal();
    toast('Visita solicitada. Revisa su estado en Mi actividad.');
  };
}
function chat(p){if(p.owner===currentId){toast('Las consultas de tus inquilinos aparecen en Mi actividad.');return;}let thread=db.messages.find(m=>m.property===p.id&&m.tenant===currentId);if(!thread){thread={id:uid(),property:p.id,tenant:currentId,owner:p.owner,entries:[]};db.messages.push(thread);p.contacts++;save();}openThread(thread.id);}
function openThread(id){const t=db.messages.find(x=>x.id===id);if(!t||![t.owner,t.tenant].includes(currentId))return;for(const m of t.entries)if(m.author!==currentId)m.read=true;save();const p=property(t.property);modal('Una conversación, un nuevo comienzo',`<p><b>${e(p?.title||'Anuncio eliminado')}</b> · ${e(db.users.find(u=>u.id===(currentId===t.owner?t.tenant:t.owner))?.name)}</p><div class="conversation" id="conversation">${t.entries.map(m=>`<div class="message ${m.author===currentId?'mine':''}">${e(m.text)}<small>${new Date(m.created).toLocaleString('es-PE')} · ${m.author===currentId?(m.read?'Leído':'Enviado · pendiente de lectura'):'Recibido'}</small></div>`).join('')||'<p>Haz tu primera consulta sobre la vivienda. Las respuestas las escribe el otro perfil; no se generan automáticamente.</p>'}</div><form id="message-form"><label class="field"><span>Tu mensaje</span><textarea name="text" required maxlength="1500" placeholder="Hola, me interesa esta vivienda…"></textarea></label><div id="message-error" role="alert"></div><div class="form-actions"><button class="button">Enviar mensaje</button></div></form><p class="muted">Antes de agendar una visita, conversa aquí sin compartir teléfonos, correos o enlaces externos.</p>`);$('#conversation').scrollTop=999999;$('#message-form').onsubmit=event=>{event.preventDefault();const text=new FormData(event.target).get('text').trim();if(!text)return;const visit=db.visits.some(v=>v.property===t.property&&v.tenant===t.tenant&&['confirmed','completed'].includes(v.status));if(!visit&&(/(?:\d[\s().+-]*){7,}|@|https?:|www\.|whatsapp|wa\.me/i.test(text))){$('#message-error').innerHTML='<p class="notice error">No compartas datos de contacto externos antes de tener una visita confirmada.</p>';return;}t.entries.push({author:currentId,text,created:Date.now(),read:false});save();openThread(id);};}
function reserve(p){if(p.owner===currentId){toast('No puedes separar tu propio inmueble.');return;}modal('Separación de vivienda · Simulación',`<p>${e(p.title)}</p><div class="notice"><b>Simulación académica, sin cobro real.</b> No ingreses datos de tarjetas. La separación equivale al 10 % del alquiler y se descuenta del primer pago. Si el propietario cancela, corresponde devolverla.</div><div class="box"><p>Alquiler mensual: <b>${money(p.price)}</b></p><div class="price">${money(p.price*.1)} <small>de separación</small></div></div><form id="reserve-form"><p><label><input name="accept" type="checkbox" required> Entiendo las condiciones y que no se realizará ningún pago real.</label></p><div id="reserve-error" role="alert"></div><div class="form-actions"><button class="button secondary" type="button" id="payment-error">Probar error de pago</button><button class="button">Confirmar simulación</button></div></form>`);$('#payment-error').onclick=()=>{$('#reserve-error').innerHTML='<p class="notice error">No se pudo procesar el pago de prueba. No se realizó ningún cargo. Puedes volver a intentarlo.</p>';};$('#reserve-form').onsubmit=event=>{event.preventDefault();if(!activeProperties().some(x=>x.id===p.id)){toast('Este inmueble ya no está disponible.');return;}const rental={id:uid(),property:p.id,tenant:currentId,owner:p.owner,amount:p.price*.1,status:'reserved',created:Date.now(),demo:true};db.rentals.push(rental);p.status='reserved';save();closeModal();render();receipt(rental);};}
function download(name,text,type='text/plain'){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function receipt(r){const p=property(r.property);const text=`NIDO - COMPROBANTE DE SIMULACIÓN\nSIN VALOR DE PAGO - NO SE REALIZÓ NINGÚN COBRO\nReferencia: ${r.id}\nVivienda: ${p?.title||'Anuncio eliminado'}\nFecha: ${new Date(r.created).toLocaleString('es-PE')}\nImporte simulado: ${money(r.amount)} (10 % del alquiler)\nEstado: ${r.status}\nSe descuenta del primer alquiler. Si el propietario cancela, corresponde devolución.\n`;modal('Comprobante de separación simulada',`<div class="notice">Sin valor de pago. No se realizó ningún cobro.</div><p>Referencia: ${e(r.id)}<br>Importe simulado: <b>${money(r.amount)}</b><br>Estado: ${e(r.status)}</p><div class="form-actions"><button class="button" id="download-receipt">Descargar comprobante</button></div>`);$('#download-receipt').onclick=()=>download('comprobante-nido.txt',text);}
const statusLabel={pending:'Pendiente',confirmed:'Confirmada',completed:'Realizada',rejected:'Rechazada',cancelled:'Cancelada',reserved:'Separado',active:'Activo',paused:'Pausado',rented:'Alquilado'};
function calendar(visits){const now=new Date();const year=now.getFullYear(),month=now.getMonth();const offset=(new Date(year,month,1).getDay()+6)%7;const days=new Date(year,month+1,0).getDate();return `<h3>${now.toLocaleDateString('es-PE',{month:'long',year:'numeric'})}</h3><div class="calendar">${['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(x=>`<div class="weekday">${x}</div>`).join('')}${'<div aria-hidden="true"></div>'.repeat(offset)}${Array.from({length:days},(_,i)=>{const date=`${year}-${String(month+1).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`;const count=visits.filter(v=>v.date===date&&!['cancelled','rejected'].includes(v.status)).length;return `<div class="${count?'has-visit':''}">${i+1}${count?`<small>${count} visita${count>1?'s':''}</small>`:''}</div>`;}).join('')}</div>`;}
function activity(){if(!user())return `<section class="content">${empty('Tu actividad, en un solo lugar','Ingresa para ver mensajes, visitas y búsquedas guardadas.')}<button class="button" id="activity-login">Ingresar</button></section>`;const visits=db.visits.filter(v=>[v.tenant,v.owner].includes(currentId));const threads=db.messages.filter(t=>[t.tenant,t.owner].includes(currentId));const rentals=db.rentals.filter(r=>[r.tenant,r.owner].includes(currentId));return `<section class="content"><div class="section-heading"><div><span class="eyebrow">CADA PASO, MÁS CERCA</span><h1>Mi actividad</h1><p>Conversaciones, visitas y decisiones que construyen tu próximo capítulo.</p></div></div><div class="tabs"><button class="chip" data-scroll="visitas-section">Visitas (${visits.length})</button><button class="chip" data-scroll="mensajes-section">Mensajes (${threads.length})</button><button class="chip" data-scroll="alquileres-section">Alquileres (${rentals.length})</button></div><div class="detail-grid"><div class="stack"><div class="box" id="visitas-section"><h3>Agenda de visitas</h3>${calendar(visits)}${visits.map(v=>`<div class="box"><strong>${e(property(v.property)?.title||'Anuncio eliminado')}</strong><p>${e(v.date)} · ${e(v.slot)}<br><b>${statusLabel[v.status]}</b> · ${e(db.users.find(u=>u.id===(isOwner()?v.tenant:v.owner))?.name)}</p>${v.note ? `<p><strong>Mensaje de la solicitud</strong><br>${e(v.note)}</p>` : ''}${v.status==='confirmed'?'<p class="notice">Recordatorio: tienes una visita confirmada. Revisa la fecha y la franja antes de salir.</p>':''}<div class="inline">${currentId===v.owner&&v.status==='pending'?`<button class="button small" data-visit-action="confirmed" data-id="${v.id}">Confirmar</button><button class="button secondary small" data-visit-action="rejected" data-id="${v.id}">Rechazar</button>`:''}${!['completed','cancelled','rejected'].includes(v.status)?`<button class="text-button" data-reschedule="${v.id}">Reprogramar</button><button class="text-button" data-visit-action="cancelled" data-id="${v.id}">Cancelar</button>`:''}${currentId===v.owner&&v.status==='confirmed'?`<button class="text-button" data-visit-action="completed" data-id="${v.id}">Marcar realizada</button>`:''}${v.status==='confirmed'?`<button class="text-button" data-calendar="${v.id}">Descargar calendario</button>`:''}</div></div>`).join('')||'<p>Aún no tienes visitas. Encuentra una vivienda y coordina una fecha.</p>'}</div><div class="box" id="alquileres-section"><h3>Separaciones y alquileres</h3>${rentals.map(r=>`<div class="box"><b>${e(property(r.property)?.title||'Anuncio eliminado')}</b><p>${money(r.amount)} · ${statusLabel[r.status]||r.status} · Simulación</p><div class="inline"><button class="text-button" data-receipt="${r.id}">Comprobante</button>${r.owner===currentId&&r.status==='reserved'?`<button class="button small" data-rental-complete="${r.id}">Registrar alquiler concretado</button><button class="text-button" data-rental-cancel="${r.id}">Cancelar y registrar devolución simulada</button>`:''}${r.status==='completed'?`<button class="button secondary small" data-review="${r.id}">Reseñar contraparte</button>`:''}</div></div>`).join('')||'<p>Aquí aparecerán tus separaciones simuladas y alquileres concretados.</p>'}</div></div><aside class="stack"><div class="box" id="mensajes-section"><h3>Conversaciones</h3>${threads.map(t=>`<button class="chip" style="width:100%;margin-bottom:10px;justify-content:space-between" data-thread="${t.id}">${e(property(t.property)?.title||'Anuncio eliminado')} <b>${t.entries.filter(m=>m.author!==currentId&&!m.read).length} nuevos</b></button>`).join('')||'<p>No tienes mensajes todavía.</p>'}</div><div class="box"><h3>Búsquedas guardadas</h3>${db.alerts.filter(a=>a.user===currentId).map(a=>{const old=filters;filters=a.filters;const matches=filtered().filter(p=>p.updated>a.created);filters=old;return `<div><p><b>${e(a.filters.query||'Lima')}</b> · Hasta ${a.filters.max?money(a.filters.max):'cualquier precio'}<br>${matches.length} anuncios nuevos coinciden con tu búsqueda.</p><button class="text-button" data-alert="${a.id}">Ver búsqueda</button> · <button class="text-button" data-alert-delete="${a.id}">Eliminar</button></div>`;}).join('')||'<p>Guarda una búsqueda desde Explorar. Las alertas son locales, sin envío de correos.</p>'}</div></aside></div></section>`;}
function rescheduleVisit(visit) {
  const listing = property(visit?.property);
  if (!listing || ![visit.tenant, visit.owner].includes(currentId)) return;
  modal('Proponer otra fecha', `<form id="reschedule-form">
    ${field('Nueva fecha', 'date', 'date', visit.date, 'required min="' + today() + '"')}
    <div id="reschedule-slots"></div>
    <p>La visita volverá a estar pendiente de confirmación.</p>
    <p id="reschedule-error" role="alert"></p>
    <div class="form-actions"><button class="button">Guardar propuesta</button></div>
  </form>`);
  const form = $('#reschedule-form');
  const date = form.elements.date;
  const error = $('#reschedule-error');
  const updateSlots = () => {
    const slots = availableVisitSlots(listing, date.value, visit.id);
    $('#reschedule-slots').innerHTML = visitSlots(slots, date.value === visit.date ? visit.slot : '');
    $('button', form).disabled = slots.length === 0;
    error.textContent = '';
  };
  date.onchange = updateSlots;
  updateSlots();
  form.onsubmit = event => {
    event.preventDefault();
    const slot = new FormData(form).get('slot');
    if (!availableVisitSlots(listing, date.value, visit.id).includes(slot)) {
      updateSlots();
      error.textContent = 'Elige una franja disponible para la nueva fecha.';
      return;
    }
    const previous = {date: visit.date, slot: visit.slot, status: visit.status};
    Object.assign(visit, {date: date.value, slot, status: 'pending'});
    if (!save()) {
      Object.assign(visit, previous);
      error.textContent = 'No se pudo guardar la propuesta. Inténtalo de nuevo.';
      return;
    }
    closeModal();
    render();
    toast('Propuesta guardada. La visita queda pendiente de confirmación.');
  };
}

function bindActivity(){
  $$('[data-scroll]').forEach(button => {
    button.onclick = () => {
      const heading = document.querySelector('#' + button.dataset.scroll + ' h3');
      heading.tabIndex = -1;
      heading.focus();
    };
  });
if($('#activity-login'))$('#activity-login').onclick=()=>auth();$$('[data-thread]').forEach(b=>b.onclick=()=>openThread(b.dataset.thread));$$('[data-receipt]').forEach(b=>b.onclick=()=>receipt(db.rentals.find(r=>r.id===b.dataset.receipt)));$$('[data-visit-action]').forEach(b=>b.onclick=()=>{const v=db.visits.find(v=>v.id===b.dataset.id);if(!v||![v.owner,v.tenant].includes(currentId))return;const next=b.dataset.visitAction;if(['confirmed','rejected','completed'].includes(next)&&v.owner!==currentId)return;if(next==='completed'&&new Date(v.date+'T'+v.slot.split(' ')[1]+':00')>new Date()){toast('Solo puedes marcar como realizada una visita cuya fecha ya pasó.');return;}v.status=next;save();render();toast('Estado de visita actualizado.');});$$('[data-reschedule]').forEach(button => {
    button.onclick = () => rescheduleVisit(db.visits.find(visit => visit.id === button.dataset.reschedule));
  });
  $$('[data-calendar]').forEach(b=>b.onclick=()=>{const v=db.visits.find(x=>x.id===b.dataset.calendar);const start=new Date(v.date+'T'+v.slot.split(' ')[1]+':00');const fmt=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z/,'Z');const title=(property(v.property)?.title||'Vivienda').replace(/[\n\r,;]/g,' ');download('visita-nido.ics',`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Nido//Visitas//ES\r\nBEGIN:VEVENT\r\nUID:${v.id}@nido.local\r\nDTSTAMP:${fmt(new Date())}\r\nDTSTART:${fmt(start)}\r\nDTEND:${fmt(new Date(+start+3600000))}\r\nSUMMARY:Visita Nido - ${title}\r\nBEGIN:VALARM\r\nTRIGGER:-PT1H\r\nACTION:DISPLAY\r\nDESCRIPTION:Recordatorio de visita\r\nEND:VALARM\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`,'text/calendar');});$$('[data-alert]').forEach(b=>b.onclick=()=>{filters={...db.alerts.find(a=>a.id===b.dataset.alert).filters};location.hash='explorar';});$$('[data-alert-delete]').forEach(b=>b.onclick=()=>{db.alerts=db.alerts.filter(a=>a.id!==b.dataset.alertDelete||a.user!==currentId);save();render();});$$('[data-rental-complete]').forEach(b=>b.onclick=()=>{const r=db.rentals.find(r=>r.id===b.dataset.rentalComplete&&r.owner===currentId);if(!r)return;r.status='completed';r.completed=Date.now();const p=property(r.property);if(p)p.status='rented';save();render();toast('Alquiler de demostración registrado como concretado.');});$$('[data-rental-cancel]').forEach(b=>b.onclick=()=>{const r=db.rentals.find(r=>r.id===b.dataset.rentalCancel&&r.owner===currentId);if(!r)return;r.status='cancelled';r.refund='Devolución simulada registrada; sin movimiento de dinero';const p=property(r.property);if(p){p.status='active';p.updated=Date.now();}save();render();toast('Cancelación y devolución simuladas registradas.');});$$('[data-review]').forEach(b=>b.onclick=()=>reviewForm(db.rentals.find(r=>r.id===b.dataset.review)));}
function reviewForm(r){if(!r||r.status!=='completed'||![r.owner,r.tenant].includes(currentId))return;const existing=db.reviews.find(x=>x.rental===r.id&&x.author===currentId);if(existing&&Date.now()-existing.created>14*86400000){toast('Esta reseña ya no puede editarse: pasaron 14 días.');return;}modal(existing?'Editar reseña':'Comparte tu experiencia',`<form id="review-form">${selectField('Calificación','rating',[[5,'5 · Excelente'],[4,'4 · Buena'],[3,'3 · Regular'],[2,'2 · Mala'],[1,'1 · Muy mala']],existing?.rating||5)}<label class="field"><span>Tu reseña</span><textarea name="text" required maxlength="1000">${e(existing?.text||'')}</textarea></label><p>Podrás editarla durante los primeros 14 días.</p><div class="form-actions"><button class="button">Guardar reseña</button></div></form>`);$('#review-form').onsubmit=event=>{event.preventDefault();const f=Object.fromEntries(new FormData(event.target));if(!f.text.trim())return;const values={rating:Number(f.rating),text:f.text.trim()};if(existing)Object.assign(existing,values);else db.reviews.push({id:uid(),rental:r.id,author:currentId,target:currentId===r.owner?r.tenant:r.owner,created:Date.now(),...values});save();closeModal();render();toast('Reseña guardada.');};}

function dashboard() {
  if (!isOwner()) return '<section class="content">' + empty('Un espacio para propietarios', 'Ingresa como propietario para publicar y gestionar tus viviendas.') + '<button class="button" id="owner-login">Ingresar como propietario</button></section>';

  const ownerId = currentId;
  const items = db.properties.filter(item => item.owner === ownerId);
  let changedByExpiry = false;
  for (const item of items) {
    if (item.status === 'active' && Date.now() - Number(item.updated || 0) >= 30 * 86400000) {
      item.status = 'paused';
      changedByExpiry = true;
    }
  }
  if (changedByExpiry) save();

  const activeItems = items.filter(item => item.status === 'active');
  const views = items.reduce((sum, item) => sum + (Number(item.views) || 0), 0);
  const contacts = items.reduce((sum, item) => sum + (Number(item.contacts) || 0), 0);
  const visits = db.visits.filter(visit => visit.owner === ownerId);
  const pendingVisits = visits.filter(visit => visit.status === 'pending').length;
  const confirmedVisits = visits.filter(visit => visit.status === 'confirmed').length;
  const unreadMessages = db.messages
    .filter(thread => thread.owner === ownerId)
    .reduce((sum, thread) => sum + thread.entries.filter(message => message.author !== ownerId && !message.read).length, 0);
  const reviews = db.reviews.filter(review => review.target === ownerId);
  const averageRating = reviews.length
    ? (reviews.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / reviews.length).toFixed(1)
    : '';
  const contactRate = views ? Math.round(contacts / views * 100) : 0;
  const listedRent = activeItems.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  const firstName = e(user().name.split(' ')[0]);
  const openedAt = new Date().toLocaleDateString('es-PE', {weekday:'long', day:'numeric', month:'long'});
  const verificationNote = user().verified
    ? '<div class="owner-verified"><span class="owner-verified-mark" aria-hidden="true">✓</span><span><strong>' + e(verificationBadge(user())) + '</strong><small>Tu cuenta puede publicar anuncios en este prototipo.</small></span><a href="#verificacion">Ver estado</a></div>'
    : '<div class="notice">Tu identidad está pendiente de verificación. <button class="text-button" id="panel-verify">Ver opciones</button></div>';

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcomingVisits = visits
    .filter(visit => ['pending', 'confirmed'].includes(visit.status))
    .filter(visit => {
      const date = new Date(String(visit.date) + 'T12:00:00');
      return !Number.isNaN(date.getTime()) && date >= today;
    })
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.slot).localeCompare(String(b.slot)))
    .slice(0, 5);
  const visitDateLabel = value => {
    const date = new Date(String(value) + 'T12:00:00');
    return Number.isNaN(date.getTime()) ? e(value) : date.toLocaleDateString('es-PE', {weekday:'short', day:'numeric', month:'short'});
  };

  const rankedItems = [...items]
    .sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0) ||
                    (Number(b.contacts) || 0) - (Number(a.contacts) || 0))
    .slice(0, 8);
  const hasInterestActivity = rankedItems.some(item => (Number(item.views) || 0) > 0 || (Number(item.contacts) || 0) > 0);
  const interestRows = rankedItems.map(item => {
    const propertyViews = Number(item.views) || 0;
    const propertyContacts = Number(item.contacts) || 0;
    return '<tr data-owner-row data-views="' + propertyViews + '" data-contacts="' + propertyContacts + '"><th scope="row">' + e(item.title) + '</th><td>' + propertyViews + '</td><td>' + propertyContacts + '</td></tr>';
  }).join('') || '<tr><td colspan="3">Todavía no tienes anuncios.</td></tr>';

  const visitGroups = [
    ['Por confirmar', visits.filter(visit => visit.status === 'pending').length],
    ['Confirmadas', visits.filter(visit => visit.status === 'confirmed').length],
    ['Realizadas', visits.filter(visit => visit.status === 'completed').length],
    ['Canceladas o rechazadas', visits.filter(visit => ['cancelled', 'rejected'].includes(visit.status)).length]
  ];
  const visitRows = visitGroups.map(([label, count]) =>
    '<tr data-owner-row data-count="' + count + '"><th scope="row">' + e(label) + '</th><td>' + count + '</td></tr>'
  ).join('');
  const portfolioGroups = [
    ['Activas', items.filter(item => item.status === 'active').length],
    ['Pausadas', items.filter(item => item.status === 'paused').length],
    ['Con separación', items.filter(item => item.status === 'reserved').length],
    ['Alquiladas', items.filter(item => item.status === 'rented').length]
  ];
  const portfolioRows = portfolioGroups.map(([label, count]) =>
    '<tr data-owner-row data-count="' + count + '"><th scope="row">' + e(label) + '</th><td>' + count + '</td></tr>'
  ).join('');

  const statusText = status => e(statusLabel[status] || status);
  const listingRows = [...items]
    .sort((a, b) => Number(b.contacts || 0) - Number(a.contacts || 0) || Number(b.views || 0) - Number(a.views || 0))
    .map(item => {
      const toggle = ['active', 'paused'].includes(item.status)
        ? '<button class="text-button" data-toggle="' + e(item.id) + '">' + (item.status === 'active' ? 'Pausar' : 'Activar') + '</button>'
        : '';
      return '<tr><td><a class="owner-listing-title" href="#vivienda/' + encodeURIComponent(item.id) + '">' + e(item.title) + '</a><small>' + e(item.district) + ' · ' + e(item.type) + '</small></td><td>' + money(item.price) + '<small>por mes</small></td><td><span class="owner-status owner-status-' + e(item.status) + '">' + statusText(item.status) + '</span></td><td>' + (Number(item.views) || 0).toLocaleString('es-PE') + '</td><td>' + (Number(item.contacts) || 0).toLocaleString('es-PE') + '</td><td><div class="owner-row-actions"><button class="text-button" data-edit="' + e(item.id) + '">Editar</button>' + toggle + '<button class="text-button" data-delete="' + e(item.id) + '">Eliminar</button></div></td></tr>';
    }).join('') || '<tr><td colspan="6">Todavía no tienes publicaciones. Publica tu primer anuncio para empezar.</td></tr>';

  const upcomingMarkup = upcomingVisits.map(visit => {
    const home = property(visit.property);
    const tenant = db.users.find(person => person.id === visit.tenant);
    return '<li class="owner-visit-item"><span class="owner-visit-date">' + visitDateLabel(visit.date) + '<small>' + e(visit.slot || '') + '</small></span><span class="owner-visit-info"><strong>' + e(home?.title || 'Anuncio eliminado') + '</strong><small>' + e(tenant?.name || 'Interesado') + ' · ' + statusText(visit.status) + '</small></span></li>';
  }).join('') || '<li class="owner-empty-row">No tienes visitas futuras por atender. Las solicitudes nuevas aparecerán aquí.</li>';

  let insight;
  if (pendingVisits) insight = 'Tienes ' + pendingVisits + ' ' + (pendingVisits === 1 ? 'solicitud de visita' : 'solicitudes de visita') + ' por revisar. Confirma o rechaza desde Mi actividad.';
  else if (!views) insight = 'Aún no hay vistas registradas. Revisa que tus anuncios estén activos y comparte sus fichas con personas interesadas.';
  else if (!contacts) insight = 'Tus anuncios acumulan ' + views.toLocaleString('es-PE') + ' vistas, pero todavía no registran conversaciones. Completa las fotos y los servicios de cada ficha.';
  else insight = 'Tus anuncios convierten el ' + contactRate + ' % de las vistas en contactos. Mantén al día tus horarios y responde los mensajes nuevos.';

  const ratingValue = averageRating ? averageRating + ' / 5' : '—';
  const ratingDetail = reviews.length ? reviews.length + (reviews.length === 1 ? ' reseña recibida' : ' reseñas recibidas') : 'Aún no tienes reseñas';
  const template = `<section class="content owner-dashboard" id="owner-dashboard">
    <div class="owner-hero">
      <div class="owner-hero-copy"><span class="owner-kicker">PANEL DE PROPIETARIA</span><h1>Hola, %%FIRST_NAME%%.</h1><p>Este es el resumen de tus anuncios, consultas y visitas.</p><div class="owner-hero-meta"><span>Datos de este navegador</span><span>Actualizado %%OPENED_AT%%</span></div></div>
      <div class="owner-hero-actions"><button class="button owner-primary-action" id="new-property">＋ Publicar vivienda</button><a href="#actividad" class="owner-secondary-action">Agenda y mensajes <span aria-hidden="true">↗</span></a></div>
      <div class="owner-hero-orbit" aria-hidden="true"></div>
    </div>
    %%VERIFICATION%%
    <div class="owner-kpi-grid" aria-label="Resumen de actividad">
      <article class="owner-kpi owner-kpi-green"><span>Anuncios activos</span><strong>%%ACTIVE_COUNT%%</strong><small>de %%TOTAL_COUNT%% publicaciones</small></article>
      <article class="owner-kpi owner-kpi-blue"><span>Vistas de tus fichas</span><strong>%%VIEWS%%</strong><small>Acumuladas en este navegador</small></article>
      <article class="owner-kpi owner-kpi-lilac"><span>Contactos recibidos</span><strong>%%CONTACTS%%</strong><small>Consultas asociadas a tus anuncios</small></article>
      <article class="owner-kpi owner-kpi-amber"><span>Visitas por confirmar</span><strong>%%PENDING_VISITS%%</strong><small>%%CONFIRMED_VISITS%% visitas confirmadas</small></article>
    </div>
    <div class="owner-submetrics" aria-label="Indicadores complementarios">
      <div><span>Vistas que generan contacto</span><strong>%%CONTACT_RATE%% %</strong></div>
      <div><span>Suma mensual anunciada <small>(no equivale a ingreso recibido)</small></span><strong>%%LISTED_RENT%%</strong></div>
      <div><span>Mensajes nuevos</span><strong>%%UNREAD_MESSAGES%%</strong></div>
      <div><span>Calificación</span><strong>%%RATING_VALUE%%</strong><small>%%RATING_DETAIL%%</small></div>
    </div>
    <div class="owner-section-heading"><div><span class="owner-kicker owner-kicker-dark">LECTURA DE TUS ANUNCIOS</span><h2>¿Qué está ocurriendo?</h2><p>Indicadores calculados con la actividad guardada localmente.</p></div><a href="#actividad" class="owner-inline-link">Abrir mi actividad ↗</a></div>
    <div class="owner-chart-grid">
      <article class="owner-card owner-chart-card" data-owner-chart="interest" aria-labelledby="owner-interest-title">
        <div class="owner-card-heading"><div><span class="owner-card-kicker">INTERÉS POR PUBLICACIÓN</span><h3 id="owner-interest-title">Vistas y contactos</h3></div><span class="owner-card-mark owner-mark-green" aria-hidden="true">↗</span></div>
        <p class="owner-card-description">Tus anuncios con más actividad. Se muestran hasta ocho viviendas.</p>
        <div class="owner-plot" hidden><canvas aria-hidden="true"></canvas></div>
        %%INTEREST_EMPTY%%
        <details><summary>Consultar datos en tabla</summary><div class="table-wrap"><table class="owner-data-table" aria-labelledby="owner-interest-title"><thead><tr><th scope="col">Vivienda</th><th scope="col">Vistas</th><th scope="col">Contactos</th></tr></thead><tbody>%%INTEREST_ROWS%%</tbody></table></div></details>
      </article>
      <article class="owner-card owner-chart-card" data-owner-chart="visits" aria-labelledby="owner-visits-title">
        <div class="owner-card-heading"><div><span class="owner-card-kicker">AGENDA</span><h3 id="owner-visits-title">Estado de las visitas</h3></div><span class="owner-card-mark owner-mark-amber" aria-hidden="true">◷</span></div>
        <p class="owner-card-description">Solicitudes, confirmaciones y visitas realizadas.</p>
        <div class="owner-plot" hidden><canvas aria-hidden="true"></canvas></div>
        %%VISIT_EMPTY%%
        <details><summary>Consultar datos en tabla</summary><div class="table-wrap"><table class="owner-data-table" aria-labelledby="owner-visits-title"><thead><tr><th scope="col">Estado</th><th scope="col">Cantidad</th></tr></thead><tbody>%%VISIT_ROWS%%</tbody></table></div></details>
      </article>
      <article class="owner-card owner-chart-card" data-owner-chart="portfolio" aria-labelledby="owner-portfolio-title">
        <div class="owner-card-heading"><div><span class="owner-card-kicker">PORTAFOLIO</span><h3 id="owner-portfolio-title">Estado de publicaciones</h3></div><span class="owner-card-mark owner-mark-blue" aria-hidden="true">⌂</span></div>
        <p class="owner-card-description">Cuántos anuncios están activos, pausados o alquilados.</p>
        <div class="owner-plot" hidden><canvas aria-hidden="true"></canvas></div>
        %%PORTFOLIO_EMPTY%%
        <details><summary>Consultar datos en tabla</summary><div class="table-wrap"><table class="owner-data-table" aria-labelledby="owner-portfolio-title"><thead><tr><th scope="col">Estado</th><th scope="col">Cantidad</th></tr></thead><tbody>%%PORTFOLIO_ROWS%%</tbody></table></div></details>
      </article>
    </div>
    <div class="owner-secondary-grid">
      <section class="owner-card owner-agenda" aria-labelledby="owner-agenda-title">
        <div class="owner-card-heading"><div><span class="owner-card-kicker">PRÓXIMOS PASOS</span><h3 id="owner-agenda-title">Próximas visitas</h3></div><a href="#actividad" class="owner-inline-link">Ver agenda ↗</a></div>
        <ul class="owner-visit-list">%%UPCOMING_VISITS%%</ul>
      </section>
      <section class="owner-card owner-insight" aria-labelledby="owner-insight-title">
        <div class="owner-card-heading"><div><span class="owner-card-kicker">RECOMENDACIÓN BASADA EN TUS DATOS</span><h3 id="owner-insight-title">Una acción útil</h3></div><span class="owner-card-mark owner-mark-lilac" aria-hidden="true">✦</span></div>
        <p>%%INSIGHT%%</p>
        <div class="owner-quick-links">
          <a href="#actividad"><span class="owner-quick-icon">01</span><span><strong>Mensajes y visitas</strong><small>%%UNREAD_MESSAGES%% mensajes nuevos · %%PENDING_VISITS%% visitas por confirmar</small></span></a>
          <a href="#verificacion"><span class="owner-quick-icon">02</span><span><strong>Estado de verificación</strong><small>%%VERIFICATION_STATUS%%</small></span></a>
        </div>
      </section>
    </div>
    <section class="owner-card owner-listings" aria-labelledby="owner-listings-title">
      <div class="owner-section-heading owner-listings-heading"><div><span class="owner-card-kicker">GESTIÓN DE ANUNCIOS</span><h2 id="owner-listings-title">Tus publicaciones</h2><p>Las publicaciones sin actualizar durante 30 días se pausan automáticamente.</p></div><span class="owner-listing-count">%%TOTAL_COUNT%% viviendas</span></div>
      <div class="table-wrap"><table class="owner-listings-table"><thead><tr><th scope="col">Vivienda</th><th scope="col">Alquiler</th><th scope="col">Estado</th><th scope="col">Vistas</th><th scope="col">Contactos</th><th scope="col">Acciones</th></tr></thead><tbody>%%LISTING_ROWS%%</tbody></table></div>
      <p class="owner-footnote">Las métricas son locales y no representan estadísticas de un servicio central.</p>
    </section>
  </section>`;
  const values = {
    FIRST_NAME:firstName,
    OPENED_AT:e(openedAt),
    VERIFICATION:verificationNote,
    ACTIVE_COUNT:String(activeItems.length),
    TOTAL_COUNT:String(items.length),
    VIEWS:views.toLocaleString('es-PE'),
    CONTACTS:contacts.toLocaleString('es-PE'),
    PENDING_VISITS:String(pendingVisits),
    CONFIRMED_VISITS:String(confirmedVisits),
    CONTACT_RATE:String(contactRate),
    LISTED_RENT:money(listedRent),
    UNREAD_MESSAGES:String(unreadMessages),
    RATING_VALUE:ratingValue,
    RATING_DETAIL:e(ratingDetail),
    INTEREST_ROWS:interestRows,
    INTEREST_EMPTY:hasInterestActivity ? '' : '<p class="owner-chart-empty">Todavía no hay vistas o contactos en las fichas. Los datos aparecerán cuando las personas exploren tus anuncios.</p>',
    VISIT_ROWS:visitRows,
    PORTFOLIO_ROWS:portfolioRows,
    VISIT_EMPTY:visits.length ? '' : '<p class="owner-chart-empty">Todavía no hay visitas registradas.</p>',
    PORTFOLIO_EMPTY:items.length ? '' : '<p class="owner-chart-empty">Cuando publiques una vivienda, verás aquí su estado.</p>',
    UPCOMING_VISITS:upcomingMarkup,
    INSIGHT:e(insight),
    VERIFICATION_STATUS:user().verified ? 'Cuenta habilitada para publicar' : 'Completa la revisión para publicar',
    LISTING_ROWS:listingRows
  };
  return template.replace(/%%[A-Z_]+%%/g, token => values[token.slice(2, -2)] ?? '');
}

function drawOwnerDashboardCharts() {
  if (typeof Chart !== 'function') return;
  const palette = ['#3d7655', '#83a873', '#d4a445', '#7290b0', '#9687bd', '#cc826c'];
  for (const card of $$('#owner-dashboard .owner-chart-card')) {
    const plot = $('.owner-plot', card);
    const canvas = $('canvas', plot);
    if (!plot || !canvas || !canvas.getContext('2d')) continue;
    const rows = $$('tbody tr[data-owner-row]', card);
    if (!rows.length) continue;

    let type = 'doughnut';
    let labels = [];
    let datasets = [];
    if (card.dataset.ownerChart === 'interest') {
      if (!rows.some(row => Number(row.dataset.views) > 0 || Number(row.dataset.contacts) > 0)) continue;
      type = 'bar';
      labels = rows.map(row => row.querySelector('th').textContent.trim());
      datasets = [
        {label:'Vistas', data:rows.map(row => Number(row.dataset.views) || 0), backgroundColor:'#7193b2', borderRadius:5, maxBarThickness:18},
        {label:'Contactos', data:rows.map(row => Number(row.dataset.contacts) || 0), backgroundColor:'#4f8159', borderRadius:5, maxBarThickness:18}
      ];
    } else {
      labels = rows.map(row => row.querySelector('th').textContent.trim());
      const data = rows.map(row => Number(row.dataset.count) || 0);
      if (!data.reduce((sum, count) => sum + count, 0)) continue;
      datasets = [{label:'Cantidad', data, backgroundColor:palette, borderColor:'#fff', borderWidth:3, hoverOffset:5}];
    }

    const chart = new Chart(canvas, {
      type,
      data:{labels, datasets},
      options:{
        responsive:true, maintainAspectRatio:false, animation:false,
        indexAxis:type === 'bar' ? 'y' : 'x',
        scales:type === 'bar' ? {
          x:{beginAtZero:true, ticks:{precision:0, color:'#617066'}, grid:{color:'#e7ece4'}},
          y:{grid:{display:false}, ticks:{color:'#405249', autoSkip:false}}
        } : {},
        cutout:type === 'doughnut' ? '68%' : undefined,
        plugins:{
          legend:{display:true, position:'bottom', labels:{usePointStyle:true, boxWidth:8, padding:13, color:'#405249'}},
          tooltip:{callbacks:{label:context => {
            const parsed = context.parsed;
            const value = typeof parsed === 'object' ? (parsed.x ?? parsed.y ?? 0) : parsed;
            return context.label + ': ' + value;
          }}}
        }
      }
    });
    ownerDashboardCharts.push(chart);
    plot.hidden = false;
  }
}

function bindDashboard(){if($('#owner-login'))$('#owner-login').onclick=()=>auth();if($('#panel-verify'))$('#panel-verify').onclick=verification;if($('#new-property'))$('#new-property').onclick=()=>user().verified?publishForm():verification();$$('[data-edit]').forEach(b=>b.onclick=()=>publishForm(property(b.dataset.edit)));$$('[data-toggle]').forEach(b=>b.onclick=()=>{const p=property(b.dataset.toggle);if(p.owner!==currentId)return;p.status=p.status==='active'?'paused':'active';p.updated=Date.now();save();render();});$$('[data-delete]').forEach(b=>b.onclick=()=>{const p=property(b.dataset.delete);if(p.owner!==currentId)return;if(db.rentals.some(r=>r.property===p.id&&['reserved','completed'].includes(r.status))){toast('Conserva el anuncio mientras tenga una separación o alquiler registrado.');return;}modal('Eliminar publicación',`<p>¿Quieres eliminar «${e(p.title)}»? Las conversaciones y visitas previas conservarán su registro.</p><div class="form-actions"><button class="button secondary" id="cancel-delete">Conservar</button><button class="button danger" id="confirm-delete">Eliminar anuncio</button></div>`);$('#cancel-delete').onclick=closeModal;$('#confirm-delete').onclick=()=>{db.properties=db.properties.filter(x=>x.id!==p.id);save();closeModal();render();};});}
function publishForm(original){if(!isOwner()||!user().verified)return verification();if(original&&original.owner!==currentId)return;const key=original?.id||'new';let draft=db.drafts[currentId+key]||{...original};draft.photos=[...(draft.photos||[])];draft.services=draft.services||[];draft.slots=draft.slots||['Martes 15:00','Jueves 15:00','Sábado 10:00'];let step=1;const persist=()=>{db.drafts[currentId+key]=draft;save();};const capture=()=>{const form=$('#publish-form');if(!form)return;Object.assign(draft,Object.fromEntries(new FormData(form)));if(step===2){draft.pets=$('[name="pets"]',form).checked;draft.furnished=$('[name="furnished"]',form).checked;draft.services=$$('[name="service"]:checked',form).map(c=>c.value);draft.slots=$$('[name="slot"]:checked',form).map(c=>c.value);}persist();};const draw=()=>{modal(original?'Edita tu vivienda':'Abre las puertas a un nuevo comienzo',`<div class="steps">${['Ubicación','Características','Fotografías'].map((s,i)=>`<span class="${step===i+1?'current':''}">${i+1}. ${s}</span>`).join('')}</div><p class="muted">Borrador guardado automáticamente en este navegador. Los campos marcados con * son obligatorios.</p><form id="publish-form"><div class="form-grid">${step===1?`${field('Título del anuncio *','title','text',draft.title||'','required maxlength="85"')}${selectField('Tipo de vivienda *','type',[['Departamento','Departamento'],['Habitación','Habitación'],['Minidepartamento','Minidepartamento'],['Casa','Casa'],['Dúplex','Dúplex'],['Estudio','Estudio']],draft.type)}${selectField('Distrito *','district',['San Miguel','Pueblo Libre','Miraflores','Surquillo','Barranco','San Isidro','Jesús María','Lince','Los Olivos','Santiago de Surco','La Molina'].map(x=>[x,x]),draft.district)}${field('Dirección referencial *','address','text',draft.address||'','required maxlength="180"')}${field('Alquiler mensual (S/) *','price','number',draft.price||'','required min="1" max="100000"')}${field('Latitud referencial *','lat','number',draft.lat||'-12.08','required step="any" min="-90" max="90"')}${field('Longitud referencial *','lng','number',draft.lng||'-77.06','required step="any" min="-180" max="180"')}`:step===2?`${field('Habitaciones *','beds','number',draft.beds||1,'required min="1" max="30"')}${field('Baños *','baths','number',draft.baths||1,'required min="1" max="30"')}${field('Área (m²) *','area','number',draft.area||'','required min="5" max="10000"')}<div class="inline"><label><input name="pets" type="checkbox" ${draft.pets?'checked':''}> Acepta mascotas</label><label><input name="furnished" type="checkbox" ${draft.furnished?'checked':''}> Amoblado</label></div><label class="field full"><span>Descripción *</span><textarea name="description" required minlength="30" maxlength="3000">${e(draft.description||'')}</textarea></label><fieldset class="full box"><legend>Servicios incluidos</legend><div class="inline">${['Agua','Luz','Internet','Mantenimiento','Gas'].map(s=>`<label><input type="checkbox" name="service" value="${s}" ${draft.services.includes(s)?'checked':''}> ${s}</label>`).join('')}</div></fieldset><fieldset class="full box"><legend>Disponibilidad para visitas · selecciona al menos una franja</legend><div class="slots">${['Martes 15:00','Martes 16:00','Jueves 15:00','Jueves 16:00','Sábado 10:00','Sábado 11:00'].map(s=>`<label><input name="slot" type="checkbox" value="${s}" ${draft.slots.includes(s)?'checked':''}> ${s}</label>`).join('')}</div></fieldset>`:`<label class="field full"><span>Fotografías reales de la vivienda * · mínimo 5, máximo 10</span><input id="photo-upload" type="file" accept="image/jpeg,image/png,image/webp" multiple><small>JPG, PNG o WebP. Hasta 5 MB por foto; se optimizan para guardarlas localmente.</small></label><div class="upload-preview full">${draft.photos.map((src,i)=>`<div><img src="${e(src)}" alt="Fotografía ${i+1} de tu borrador"><br><button class="text-button" type="button" data-remove-photo="${i}">Quitar ${i+1}</button></div>`).join('')}</div><p class="full muted">${draft.photos.length} de 5 fotografías mínimas. La publicación básica es gratuita.</p>`}</div><div id="publish-error" role="alert"></div><div class="form-actions">${step>1?'<button class="button secondary" type="button" id="publish-back">Anterior</button>':''}<button class="button" id="publish-next">${step===3?(original?'Guardar cambios':'Publicar vivienda'):'Continuar →'}</button></div></form>`);const form=$('#publish-form');form.oninput=()=>capture();form.onchange=()=>capture();if($('#publish-back'))$('#publish-back').onclick=()=>{capture();step--;draw();};$$('[data-remove-photo]').forEach(b=>b.onclick=()=>{draft.photos.splice(Number(b.dataset.removePhoto),1);persist();draw();});if($('#photo-upload'))$('#photo-upload').onchange=async event=>{const files=[...event.target.files];if(files.length+draft.photos.length>10){toast('Puedes incluir hasta 10 fotografías.');return;}$('#publish-next').disabled=true;for(const file of files){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){toast('Usa JPG, PNG o WebP de hasta 5 MB.');continue;}try{draft.photos.push(await compressPhoto(file));}catch{toast('No se pudo leer una de las imágenes.');}}persist();draw();};form.onsubmit=event=>{event.preventDefault();capture();if(step<3){if(step===2&&!draft.slots.length){$('#publish-error').innerHTML='<p class="notice error">Selecciona al menos una franja para visitas.</p>';return;}step++;draw();return;}if(draft.photos.length<5){$('#publish-error').innerHTML='<p class="notice error">Incluye al menos cinco fotografías antes de publicar.</p>';return;}const duplicate=db.properties.some(p=>p.id!==original?.id&&normalize(p.address.trim())===normalize(draft.address.trim())&&p.district===draft.district);if(duplicate){$('#publish-error').innerHTML='<p class="notice error">Ya existe un anuncio para esta dirección. Edita el anuncio existente para evitar duplicados.</p>';return;}const p={...draft,id:original?.id||uid(),owner:currentId,price:Number(draft.price),beds:Number(draft.beds),baths:Number(draft.baths),area:Number(draft.area),lat:Number(draft.lat),lng:Number(draft.lng),updated:Date.now(),status:original?.status||'active',views:original?.views||0,contacts:original?.contacts||0,demo:original?.demo||false};const previous=[...db.properties];if(original)db.properties=db.properties.map(x=>x.id===original.id?p:x);else db.properties.push(p);delete db.drafts[currentId+key];if(!save()){db.properties=previous;db.drafts[currentId+key]=draft;return;}closeModal();render();toast('Tu vivienda se guardó correctamente.');};};draw();}
function compressPhoto(file){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file);const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas');const scale=Math.min(1,1000/img.width);canvas.width=img.width*scale;canvas.height=img.height*scale;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);resolve(canvas.toDataURL('image/jpeg',.7));};img.onerror=()=>{URL.revokeObjectURL(url);reject();};img.src=url;});}
$('#close-modal').onclick=closeModal;
$('#modal').addEventListener('click',event=>{if(event.target===$('#modal')){const rect=event.target.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeModal();}});
$('#modal').addEventListener('close',()=>{pendingAction=null;});
$('#account').onclick=account;
$('#access').onclick=()=>{modal('Un espacio cómodo para todos',`<p>Ajusta la lectura a tu preferencia. Todas las funciones principales pueden usarse con teclado.</p><div class="stack"><label class="chip"><input id="large-text" type="checkbox" ${document.body.classList.contains('large-text')?'checked':''}> Ampliar texto</label><label class="chip"><input id="high-contrast" type="checkbox" ${document.body.classList.contains('high-contrast')?'checked':''}> Aumentar contraste</label></div><p>Usa Tab para recorrer controles, Enter para activarlos y Escape para cerrar ventanas. También puedes ampliar con el zoom del navegador.</p>`);
  const sections = document.createElement('div');
  sections.className = 'access-sections';
  $('#modal-content').append(sections);
  prepararOpcionesDeVoz(sections);
  sections.insertAdjacentHTML('beforeend', `
    <section aria-labelledby="touch-title">
      <h3 id="touch-title">Tamaño de los controles</h3>
      <button type="button" class="button secondary" id="large-controls"
              aria-pressed="${document.body.classList.contains('large-controls')}"
              aria-describedby="touch-description">
        Controles grandes <span class="touch-check" aria-hidden="true">✓</span>
      </button>
      <p id="touch-description">Amplía los filtros, los favoritos y los horarios a un mínimo de 44 × 44 píxeles y deja al menos 8 píxeles entre opciones.</p>
    </section>`);
  $('#large-controls').onclick = event => {
    const enabled = document.body.classList.toggle('large-controls');
    event.currentTarget.setAttribute('aria-pressed', String(enabled));
    try { localStorage.setItem('nido-large-controls', String(enabled)); } catch {}
  };
  for(const name of ['large-text','high-contrast'])$('#'+name).onchange=event=>{document.body.classList.toggle(name,event.target.checked);try{localStorage.setItem('nido-'+name,event.target.checked);}catch{}};};
$('#about').onclick=()=>modal('Acerca de Nido y tus datos',`<p>Sistema académico basado en «Aplicación de Búsqueda y Alquiler de Viviendas», Grupo 12, informe Design Sprint Semana 3.</p><p>La versión local guarda cuentas, anuncios, fotos, conversaciones y actividad en el almacenamiento de este navegador. Cerrar sesión no elimina estos datos. Las contraseñas de cuentas nuevas se derivan con PBKDF2 y sal; esto no sustituye un servidor de autenticación seguro.</p><p>Los inmuebles iniciales y los perfiles de Lucía y Rosa son ficticios. Las fotografías ilustrativas se cargan desde Unsplash, que recibe la solicitud de imagen. El mapa local es esquemático; OpenStreetMap se abre como servicio externo.</p><p>No hay pagos, notificaciones por correo, acceso Google ni validación oficial de identidad. Sí existe revisión local de solicitudes mediante el perfil Administración · Demo. Las simulaciones se identifican en pantalla. Los datos no se comparten con otros equipos ni navegadores. Usa información ficticia en las pruebas.</p><p>Una versión de producción requiere servidor, base de datos, HTTPS, controles de acceso, proveedores de identidad y pagos, revisión de privacidad y validación formal de accesibilidad.</p><button class="button secondary" id="export-data">Exportar mis datos locales</button>`);
document.addEventListener('click',event=>{if(event.target.id==='export-data'){if(!user()){toast('Ingresa para exportar tu actividad.');return;}const u={...user()};delete u.password;delete u.salt;download('mis-datos-nido.json',JSON.stringify({user:u,properties:db.properties.filter(p=>p.owner===currentId),favorites:favorites(),alerts:db.alerts.filter(a=>a.user===currentId),messages:db.messages.filter(m=>[m.owner,m.tenant].includes(currentId)),visits:db.visits.filter(v=>[v.owner,v.tenant].includes(currentId)),rentals:db.rentals.filter(r=>[r.owner,r.tenant].includes(currentId)),reviews:db.reviews.filter(r=>r.author===currentId)},null,2),'application/json');}});
document.addEventListener('error',event=>{if(event.target.tagName==='IMG'){const img=event.target;if(img.dataset.fallback)return;img.dataset.fallback='true';img.src='assets/home-placeholder.svg';}},true);
$('.skip').addEventListener('click', event => {
  event.preventDefault();
  $('#main').focus();
});
$('#nav').addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const links = $$('#nav a');
  const current = links.indexOf(event.target);
  if (current < 0) return;
  const next = {ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: links.length - 1}[event.key];
  if (next === undefined) return;
  event.preventDefault();
  links[(next + links.length) % links.length].focus();
});
window.addEventListener('hashchange', () => {
  if (['visitas-section', 'mensajes-section', 'alquileres-section'].includes(location.hash.slice(1))) return;
  render();
  $('#main').focus({preventScroll: true});
  window.scrollTo(0, 0);
});
window.addEventListener('storage',event=>{if(event.key==='nido-v1'){try{db=JSON.parse(event.newValue)||initialState();render();}catch{toast('No se pudieron actualizar los datos de otra pestaña.');}}});
for(const name of ['large-text','high-contrast','large-controls'])try{if(localStorage.getItem('nido-'+name)==='true')document.body.classList.add(name);}catch{}
migrateCatalog();
render();
