'use strict';

// Extensiones locales: catálogo, revisión de solicitudes y visor de fotografías.
// Se cargan antes de app.js y se ejecutan cuando sus datos ya están disponibles.
function migrateCatalog() {
  if (!db.users.some(u => u.id === 'admin-demo')) {
    db.users.push({id:'admin-demo',name:'Administración local',email:'admin@demo.local',role:'admin',demo:true});
  }
  if (db.catalogVersion >= 2) return;
  const extras = [
    ['Casa familiar con jardín privado','La Molina','Casa',3800,4,3,180,false,true,'Av. La Molina 1800, cerca del parque',-12.09,-76.95],
    ['Un dúplex con terraza para disfrutar','Santiago de Surco','Dúplex',3200,3,3,130,true,true,'Av. Primavera 1400, zona residencial',-12.111,-76.982],
    ['Habitación luminosa para estudiantes','Los Olivos','Habitación',650,1,1,20,true,false,'Av. Universitaria 5200, cerca de UPN Los Olivos',-11.962,-77.073],
    ['Minidepartamento práctico e independiente','Jesús María','Minidepartamento',1150,1,1,38,true,true,'Av. San Felipe 700, cerca del parque',-12.086,-77.053],
    ['Departamento amplio frente al parque','San Isidro','Departamento',2900,3,2,110,false,true,'Av. Dos de Mayo 800, cerca del Olivar',-12.098,-77.039],
    ['Casa con patio para compartir en familia','San Miguel','Casa',2800,3,2,140,false,true,'Calle Los Pinos 350, zona residencial',-12.077,-77.095],
    ['Estudio moderno con luz natural','Lince','Estudio',1050,1,1,30,true,false,'Av. Arequipa 2100, cerca del parque Castilla',-12.086,-77.035],
    ['Dúplex acogedor a pasos del malecón','Barranco','Dúplex',3100,3,2,115,true,true,'Calle San Martín 400, cerca del malecón',-12.148,-77.023],
    ['Un departamento para empezar en pareja','Surquillo','Departamento',1550,1,1,52,true,true,'Av. República de Panamá 4200',-12.111,-77.018],
    ['Habitación con espacio de estudio','Pueblo Libre','Habitación',780,1,1,22,true,false,'Calle Sucre 600, cerca de la universidad',-12.077,-77.061],
    ['Casa de dos pisos con terraza','Santiago de Surco','Casa',4200,4,3,210,false,true,'Av. Caminos del Inca 2300',-12.134,-76.986],
    ['Estudio amoblado cerca del mar','Miraflores','Estudio',1450,1,1,35,true,true,'Calle Madrid 500, cerca del malecón',-12.122,-77.043]
  ];
  const additionalPhotos = ['photo-1484154218962-a197022b5858','photo-1493809842364-78817add7ffb','photo-1560185007-c5ca9d2c014d','photo-1512917774080-9991f1c4c750','photo-1600566753190-17f0baa2a6c3','photo-1616486338812-3dadae4b4ace'];
  const allPhotos = [...photoIds, ...additionalPhotos];
  const galleryFor = i => Array.from({length:8}, (_,j) => `https://images.unsplash.com/${allPhotos[(i+j)%allPhotos.length]}?auto=format&fit=crop&w=1200&q=80`);
  extras.forEach((a,i) => {
    const id='catalog-v2-'+i;
    if (db.properties.some(p=>p.id===id)) return;
    db.properties.push({id,title:a[0],district:a[1],type:a[2],price:a[3],beds:a[4],baths:a[5],area:a[6],furnished:a[7],pets:a[8],address:a[9],lat:a[10],lng:a[11],owner:'rosa',photos:galleryFor(i+3),description:`${a[2]} de ${a[6]} m² en ${a[1]}, con ${a[4]} habitaciones y ${a[5]} baños. Espacios iluminados, distribución funcional y comercios cercanos. ${a[8]?'Se aceptan mascotas.':'No se aceptan mascotas.'} ${a[7]?'Se entrega amoblado para facilitar tu mudanza.':'Un espacio sin amoblar para que lo adaptes a tu estilo.'} Anuncio ficticio con fotografías ilustrativas para probar la plataforma.`,services:i%2?['Agua','Mantenimiento']:['Agua','Internet'],status:'active',updated:Date.now(),views:0,contacts:0,slots:['Martes 15:00','Jueves 15:00','Sábado 10:00','Sábado 11:00'],demo:true});
  });
  // Amplía solo las galerías iniciales; conserva cambios y anuncios del usuario.
  for (let i=0;i<6;i++) {
    const p=db.properties.find(p=>p.id==='home'+i);
    if (p?.demo && p.photos.length===5 && p.photos.every(src=>src.startsWith('https://images.unsplash.com/'))) {
      p.photos.push(...galleryFor(i).slice(5));
    }
  }
  db.verification ||= [];
  db.verification.forEach((v,i)=>{v.id ||= 'legacy-request-'+i;v.document ||= 'No indicado';});
  db.catalogVersion=2;
  save();
}

function isAdmin() { return user()?.role === 'admin'; }
function verificationBadge(u) {
  if (!u?.verified) return 'Verificación de identidad pendiente';
  return u.verificationMode==='local-review'?'✓ Aprobación local · Sin validación oficial':'✓ Identidad verificada · Cuenta de demostración';
}
function verification() {
  closeModal();
  if (location.hash==='#verificacion') render(); else location.hash='verificacion';
}
function requestStatus(status) {
  return ({pending:'Pendiente de revisión',approved:'Aprobada localmente',rejected:'Rechazada'})[status] || status;
}
function verificationPage() {
  if (!user() || !isOwner()) return `<section class="content">${empty('Verificación de propietarios','Ingresa con una cuenta de propietario para enviar y consultar tu solicitud.')}</section>`;
  const requests=db.verification.filter(v=>v.user===currentId).sort((a,b)=>b.created-a.created);
  const latest=requests[0];
  const canRequest=!user().verified && latest?.status!=='pending';
  return `<section class="content"><div class="section-heading"><div><span class="eyebrow">TU IDENTIDAD, CON SEGUIMIENTO</span><h1>Mi verificación</h1><p>Envía tu solicitud y consulta aquí el resultado de la revisión.</p></div><a href="#panel" class="button secondary">Volver a mi panel</a></div><div class="notice"><b>Revisión local para el proyecto académico.</b> La aprobación habilita la publicación en este navegador. No verifica un DNI ante RENIEC ni representa una validación oficial. Usa datos ficticios; no subas documentos personales.</div><div class="detail-grid"><div class="stack"><div class="box"><h3>Estado de tu cuenta</h3><span class="tag soft">${e(verificationBadge(user()))}</span>${latest?`<p>Última solicitud: <b>${requestStatus(latest.status)}</b><br>Enviada el ${new Date(latest.created).toLocaleString('es-PE')}</p>${latest.reason?`<p class="notice">Observación: ${e(latest.reason)}</p>`:''}`:'<p>Aún no has enviado ninguna solicitud.</p>'}${user().verified?'<p>Ya puedes publicar tu vivienda desde Mi panel.</p><a href="#panel" class="button">Ir a publicar</a>':''}</div>${canRequest?`<div class="box"><h3>${latest?'Enviar una nueva solicitud':'Solicitar revisión'}</h3><form id="verification-request"><div class="form-grid">${field('Nombre del solicitante *','name','text',user().name,'required minlength="3" maxlength="100"')}${selectField('Tipo de documento de referencia *','document',[['DNI','DNI'],['CE','Carné de extranjería']])}${field('Últimos 4 caracteres del documento de prueba *','documentSuffix','text','','required pattern="[A-Za-z0-9]{4}" maxlength="4" autocomplete="off"')}<label class="field full"><span>Comentario para la revisión</span><textarea name="note" maxlength="800" placeholder="Información adicional para el administrador local"></textarea></label><label class="inline full"><input type="checkbox" name="consent" required> Entiendo que esta es una revisión local de prueba y usaré datos ficticios.</label></div><div id="verification-error" role="alert"></div><div class="form-actions"><button class="button">Enviar solicitud</button></div></form></div>`:''}<div class="box"><h3>Historial de solicitudes</h3>${requests.map(v=>`<div class="request-item"><strong>${requestStatus(v.status)}</strong><p>${new Date(v.created).toLocaleString('es-PE')} · ${e(v.document)} ${v.documentSuffix?'•••• '+e(v.documentSuffix):''}</p>${v.reason?`<p>${e(v.reason)}</p>`:''}${v.reviewed?`<p class="muted">Revisada: ${new Date(v.reviewed).toLocaleString('es-PE')}</p>`:''}</div>`).join('')||'<p>Tu historial aparecerá aquí cuando envíes la primera solicitud.</p>'}</div></div><aside class="box"><h3>¿Quién revisa mi solicitud?</h3><p>El perfil de <b>Administración local</b> tiene una bandeja de solicitudes. Puede aprobarlas o rechazarlas con una observación.</p><ol class="instructions"><li>Envía la solicitud con tu cuenta.</li><li>Cierra sesión y entra en <b>Administración · Demo</b>.</li><li>Abre <b>Solicitudes</b> y revisa la petición.</li><li>Vuelve a tu cuenta para ver el resultado y publicar.</li></ol><p class="muted">Este perfil de demostración está disponible para probar el flujo en el mismo navegador.</p></aside></div></section>`;
}
let adminCharts = [];
let adminRange = 7;

function adminDistributionCard(id, title, unit, entries, visual = 'doughnut') {
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const rows = entries.map(([label, count]) => `<tr><th scope="row">${e(label)}</th><td>${Number(count).toLocaleString('es-PE')}</td></tr>`).join('');
  return `<div class="col-12 col-xl-6"><section class="box admin-distribution" data-admin-visual="${visual}" aria-labelledby="${id}-title">
    <div class="admin-card-heading"><div><span class="admin-card-kicker">RESUMEN</span><h2 id="${id}-title">${title}</h2></div><span class="admin-card-dot" aria-hidden="true"></span></div>
    <p class="admin-total"><strong>${total.toLocaleString('es-PE')}</strong> ${total === 1 ? unit.singular : unit.plural}</p>
    ${rows ? `<div class="admin-plot" hidden><canvas aria-hidden="true"></canvas></div><details><summary>Consultar datos</summary><div class="table-wrap"><table aria-labelledby="${id}-title"><thead><tr><th scope="col">Categor\u00eda</th><th scope="col">Cantidad</th></tr></thead><tbody>${rows}</tbody></table></div></details>` : '<p class="muted">Todav\u00eda no hay registros.</p>'}
  </section></div>`;
}

function adminDateKey(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function adminActivityEntries(days) {
  const today = new Date();
  const dates = Array.from({length:days}, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - index - 1));
    return {key:adminDateKey(date), label:date.toLocaleDateString('es-PE',{day:'numeric',month:days > 14?'short':undefined})};
  });
  const buckets = new Map(dates.map(day => [day.key,{requests:0,visits:0,messages:0}]));
  for (const request of db.verification) { const bucket=buckets.get(adminDateKey(request.created)); if(bucket) bucket.requests++; }
  for (const visit of db.visits) { const bucket=buckets.get(adminDateKey(visit.created || visit.date)); if(bucket) bucket.visits++; }
  for (const thread of db.messages) for (const message of thread.entries || []) { const bucket=buckets.get(adminDateKey(message.created)); if(bucket) bucket.messages++; }
  return {dates,buckets};
}

function adminDashboardPage() {
  if (!isAdmin()) return `<section class="content">${empty('Panel de administraci\u00f3n','Ingresa con Administraci\u00f3n \u00b7 Demo para consultar los indicadores locales.')}</section>`;
  const now=Date.now(), properties=db.properties, users=db.users;
  const active=properties.filter(p=>p.status==='active' && now-p.updated<30*86400000);
  const needsUpdate=properties.filter(p=>p.status==='paused' || (p.status==='active' && now-p.updated>=30*86400000));
  const pendingRequests=db.verification.filter(request=>request.status==='pending');
  const openVisits=db.visits.filter(visit=>['pending','confirmed'].includes(visit.status));
  const avgRent=active.length?Math.round(active.reduce((sum,p)=>sum+Number(p.price||0),0)/active.length):0;
  const totalViews=properties.reduce((sum,p)=>sum+Number(p.views||0),0);
  const totalContacts=properties.reduce((sum,p)=>sum+Number(p.contacts||0),0);
  const responseRate=totalViews?Math.round(totalContacts/totalViews*100):0;
  const byType=new Map(),byDistrict=new Map();
  for(const p of properties){const type=p.type||'Sin especificar',district=p.district||'Sin distrito';byType.set(type,(byType.get(type)||0)+1);byDistrict.set(district,(byDistrict.get(district)||0)+1);}
  const sortCounts=map=>[...map].sort(([a,x],[b,y])=>y-x||a.localeCompare(b,'es'));
  const byListingStatus=[['Activos',active.length],['Pausados o por actualizar',needsUpdate.length],['Separados',properties.filter(p=>p.status==='reserved').length],['Alquilados',properties.filter(p=>p.status==='rented').length]];
  const byRequestStatus=[['Pendientes',pendingRequests.length],['Aprobadas',db.verification.filter(x=>x.status==='approved').length],['Rechazadas',db.verification.filter(x=>x.status==='rejected').length]];
  const byRole=[['Propietarios',users.filter(x=>x.role==='owner').length],['Inquilinos',users.filter(x=>x.role==='tenant').length],['Administraci\u00f3n',users.filter(x=>x.role==='admin').length]];
  const activity=adminActivityEntries(adminRange);
  const events=[
    ...db.verification.map(item=>({date:item.created,label:item.name||db.users.find(u=>u.id===item.user)?.name||'Usuario',detail:'Solicitud de verificaci\u00f3n',state:requestStatus(item.status),href:'#solicitudes'})),
    ...db.visits.map(item=>({date:item.created||item.date,label:property(item.property)?.title||'Vivienda',detail:'Solicitud de visita',state:statusLabel[item.status]||item.status,href:'#actividad'})),
    ...db.messages.flatMap(thread=>(thread.entries||[]).map(item=>({date:item.created,label:property(thread.property)?.title||'Vivienda',detail:'Mensaje en una conversaci\u00f3n',state:'Registrado',href:'#actividad'})))
  ].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,5);
  const topHomes=[...properties].sort((a,b)=>(Number(b.contacts||0)-Number(a.contacts||0))||(Number(b.views||0)-Number(a.views||0))).slice(0,5);
  return `<section class="content admin-content" id="admin-dashboard">
    <div class="admin-hero"><div class="admin-hero-copy"><span class="admin-overline">CENTRO DE OPERACIONES / NIDO</span><h1>Hola, administraci\u00f3n.</h1><p>Revisa el movimiento del cat\u00e1logo, las visitas y las solicitudes desde un solo lugar.</p><div class="admin-hero-meta"><span>Datos guardados en este navegador</span><span>${new Date().toLocaleDateString('es-PE',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</span></div></div><div class="admin-hero-actions"><a class="button admin-button-light" href="#solicitudes">Revisar solicitudes</a><button class="button admin-button-ghost" type="button" data-admin-export>Descargar reporte CSV</button></div><div class="admin-hero-orbit" aria-hidden="true"></div></div>
    <div class="admin-kpi-grid" aria-label="Indicadores principales">
      <article class="admin-kpi admin-kpi-green"><div class="admin-kpi-top"><span>VIVIENDAS ACTIVAS</span><span class="admin-kpi-index">01</span></div><strong>${active.length.toLocaleString('es-PE')}</strong><p>${needsUpdate.length} pausadas o por actualizar</p></article>
      <article class="admin-kpi admin-kpi-amber"><div class="admin-kpi-top"><span>VERIFICACIONES</span><span class="admin-kpi-index">02</span></div><strong>${pendingRequests.length.toLocaleString('es-PE')}</strong><p>Solicitudes pendientes: <a href="#solicitudes">Revisar</a></p></article>
      <article class="admin-kpi admin-kpi-blue"><div class="admin-kpi-top"><span>VISITAS ABIERTAS</span><span class="admin-kpi-index">03</span></div><strong>${openVisits.length.toLocaleString('es-PE')}</strong><p>${db.visits.filter(v=>v.status==='pending').length} por confirmar &middot; ${db.visits.filter(v=>v.status==='confirmed').length} confirmadas</p></article>
      <article class="admin-kpi admin-kpi-lilac"><div class="admin-kpi-top"><span>CUENTAS LOCALES</span><span class="admin-kpi-index">04</span></div><strong>${users.length.toLocaleString('es-PE')}</strong><p>${users.filter(x=>x.role==='owner').length} propietarios &middot; ${users.filter(x=>x.role==='tenant').length} inquilinos</p></article>
    </div>
    <div class="admin-submetrics" aria-label="Indicadores complementarios"><div><span>Precio promedio activo</span><strong>${money(avgRent)} <small>/ mes</small></strong></div><div><span>Vistas acumuladas</span><strong>${totalViews.toLocaleString('es-PE')}</strong></div><div><span>Contactos acumulados</span><strong>${totalContacts.toLocaleString('es-PE')}</strong></div><div><span>Conversi\u00f3n vista a contacto</span><strong>${responseRate} %</strong></div><div><span>Rese\u00f1as registradas</span><strong>${db.reviews.length.toLocaleString('es-PE')}</strong></div></div>
    <div class="admin-section-heading"><div><span class="admin-card-kicker">LECTURA DEL SISTEMA</span><h2>As\u00ed se mueve Nido</h2><p>Distribuci\u00f3n del cat\u00e1logo, actividad y cuentas registradas.</p></div><span class="admin-local-label">Actualizado al abrir el panel</span></div>
    <div class="row g-3 admin-chart-grid">
      ${adminDistributionCard('admin-homes','Viviendas por tipo',{singular:'vivienda',plural:'viviendas'},sortCounts(byType))}
      ${adminDistributionCard('admin-status','Estado del cat\u00e1logo',{singular:'vivienda',plural:'viviendas'},byListingStatus)}
      ${adminDistributionCard('admin-districts','Principales distritos',{singular:'distrito',plural:'distritos'},sortCounts(byDistrict).slice(0,8),'bar')}
      ${adminDistributionCard('admin-requests','Solicitudes por estado',{singular:'solicitud',plural:'solicitudes'},byRequestStatus)}
      ${adminDistributionCard('admin-roles','Cuentas por perfil',{singular:'cuenta',plural:'cuentas'},byRole,'bar')}
      <div class="col-12 col-xl-6"><section class="box admin-distribution admin-activity" aria-labelledby="admin-activity-title"><div class="admin-card-heading"><div><span class="admin-card-kicker">SOLICITUDES, VISITAS Y MENSAJES</span><h2 id="admin-activity-title">Actividad reciente</h2></div><div class="admin-range" role="group" aria-label="Rango de actividad"><button type="button" data-admin-range="7" aria-pressed="${adminRange===7}">7 d\u00edas</button><button type="button" data-admin-range="30" aria-pressed="${adminRange===30}">30 d\u00edas</button></div></div><p class="admin-total">Eventos guardados durante el per\u00edodo elegido</p><div class="admin-plot" hidden><canvas aria-hidden="true"></canvas></div><details><summary>Consultar actividad por d\u00eda</summary><div class="table-wrap"><table><thead><tr><th scope="col">D\u00eda</th><th scope="col">Solicitudes</th><th scope="col">Visitas</th><th scope="col">Mensajes</th></tr></thead><tbody>${activity.dates.map(day=>{const bucket=activity.buckets.get(day.key);return `<tr><th scope="row">${e(day.label)}</th><td>${bucket.requests}</td><td>${bucket.visits}</td><td>${bucket.messages}</td></tr>`;}).join('')}</tbody></table></div></details></section></div>
    </div>
    <div class="admin-bottom-grid"><section class="box admin-panel"><div class="admin-card-heading"><div><span class="admin-card-kicker">SEGUIMIENTO</span><h2>Actividad del sistema</h2></div><a class="text-button" href="#actividad">Ver actividad</a></div>${events.length?`<ol class="admin-timeline">${events.map(event=>`<li><span class="admin-timeline-dot" aria-hidden="true"></span><div><a href="${event.href}"><strong>${e(event.detail)}</strong> &middot; ${e(event.label)}</a><small>${e(event.state)} &middot; ${new Date(event.date).toLocaleString('es-PE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small></div></li>`).join('')}</ol>`:'<div class="admin-empty"><span class="admin-empty-mark" aria-hidden="true"></span><p>A\u00fan no hay eventos. Las nuevas solicitudes, visitas y mensajes aparecer\u00e1n aqu\u00ed.</p></div>'}</section>
      <section class="box admin-panel"><div class="admin-card-heading"><div><span class="admin-card-kicker">ACCESOS DIRECTOS</span><h2>Acciones r\u00e1pidas</h2></div></div><div class="admin-quick-links"><a href="#solicitudes"><span class="admin-quick-index">01</span><span><strong>Revisar verificaciones</strong><small>${pendingRequests.length} pendientes de revisi\u00f3n</small></span></a><a href="#actividad"><span class="admin-quick-index blue">02</span><span><strong>Gestionar visitas</strong><small>${openVisits.length} pendientes o confirmadas</small></span></a><button type="button" data-admin-export><span class="admin-quick-index lilac">03</span><span><strong>Exportar reporte</strong><small>Viviendas y estados en CSV</small></span></button></div><div class="admin-health"><span class="admin-health-mark" aria-hidden="true"></span><div><strong>Almacenamiento local activo</strong><p>Los datos de este tablero pertenecen a este navegador y no se sincronizan entre dispositivos.</p></div></div></section></div>
    <section class="box admin-panel admin-homes-panel"><div class="admin-card-heading"><div><span class="admin-card-kicker">CAT\u00c1LOGO</span><h2>Viviendas con m\u00e1s inter\u00e9s</h2><p>Ordenadas por contactos y luego por vistas.</p></div><a href="#explorar" class="text-button">Abrir cat\u00e1logo</a></div><div class="table-wrap"><table class="admin-homes-table"><thead><tr><th scope="col">Vivienda</th><th scope="col">Distrito</th><th scope="col">Estado</th><th scope="col">Precio / mes</th><th scope="col">Vistas</th><th scope="col">Contactos</th></tr></thead><tbody>${topHomes.map(home=>`<tr><td><a href="#vivienda/${encodeURIComponent(home.id)}"><strong>${e(home.title)}</strong></a></td><td>${e(home.district)}</td><td><span class="admin-status-pill ${home.status==='active'?'is-active':home.status==='rented'?'is-done':'is-muted'}">${e(statusLabel[home.status]||home.status)}</span></td><td>${money(home.price)}</td><td>${Number(home.views||0).toLocaleString('es-PE')}</td><td>${Number(home.contacts||0).toLocaleString('es-PE')}</td></tr>`).join('')||'<tr><td colspan="6">Todav\u00eda no hay viviendas en el cat\u00e1logo.</td></tr>'}</tbody></table></div></section>
    <p class="admin-footnote">Panel de demostraci\u00f3n &middot; M\u00e9tricas calculadas con informaci\u00f3n local del navegador. Los datos semilla no representan operaciones reales.</p>
  </section>`;
}

function clearAdminCharts() {
  for (const chart of adminCharts) chart.destroy();
  adminCharts = [];
}

function drawAdminCharts() {
  if (typeof Chart !== 'function') return;
  const palette=['#285b48','#7ca36d','#c8dcaa','#e5b451','#8a9bd0','#cf8b72','#679eaa','#a58dc3'];
  for (const card of $$('#admin-dashboard .admin-distribution')) {
    const plot=$('.admin-plot',card),canvas=$('canvas',plot);
    if(!plot||!canvas||!canvas.getContext('2d')) continue;
    if(card.classList.contains('admin-activity')) {
      const {dates,buckets}=adminActivityEntries(adminRange);
      const chart=new Chart(canvas,{type:'line',data:{labels:dates.map(day=>day.label),datasets:[
        {label:'Solicitudes',data:dates.map(day=>buckets.get(day.key).requests),borderColor:'#285b48',backgroundColor:'#285b4820',fill:true,tension:.35,pointRadius:2},
        {label:'Visitas',data:dates.map(day=>buckets.get(day.key).visits),borderColor:'#d29b39',backgroundColor:'#d29b3920',fill:true,tension:.35,pointRadius:2},
        {label:'Mensajes',data:dates.map(day=>buckets.get(day.key).messages),borderColor:'#7284c2',backgroundColor:'#7284c220',fill:true,tension:.35,pointRadius:2}
      ]},options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},scales:{y:{beginAtZero:true,ticks:{precision:0,color:'#617066'},grid:{color:'#e7ece4'}},x:{ticks:{maxTicksLimit:adminRange===7?7:10,color:'#617066'},grid:{display:false}}},plugins:{legend:{position:'bottom',labels:{usePointStyle:true,boxWidth:7,color:'#405249'}}}}});
      adminCharts.push(chart);plot.hidden=false;continue;
    }
    const rows=$$('tbody tr',card).filter(row=>row.cells.length>1);
    const labels=rows.map(row=>row.cells[0].textContent),values=rows.map(row=>Number(row.cells[1].textContent));
    const doughnut=card.dataset.adminVisual==='doughnut';
    const chart=new Chart(canvas,{type:doughnut?'doughnut':'bar',data:{labels,datasets:[{label:'Cantidad',data:values,backgroundColor:palette,borderColor:'#fff',borderWidth:doughnut?3:0,borderRadius:doughnut?0:6,maxBarThickness:24,hoverOffset:doughnut?6:0}]},options:{responsive:true,maintainAspectRatio:false,animation:false,cutout:doughnut?'68%':undefined,indexAxis:doughnut?'x':'y',scales:doughnut?{}:{x:{beginAtZero:true,ticks:{precision:0,color:'#617066'},grid:{color:'#e7ece4'}},y:{grid:{display:false},ticks:{color:'#405249',autoSkip:false}}},plugins:{legend:{display:doughnut,position:'bottom',labels:{usePointStyle:true,boxWidth:8,padding:14,color:'#405249'}},tooltip:{callbacks:{label:context=>{const parsed=context.parsed;const value=typeof parsed==='object'?(parsed.x??parsed.y??0):parsed;return `${context.label}: ${value}`;}}}}}});
    adminCharts.push(chart);plot.hidden=false;const details=$('details',card);if(details)details.open=false;
  }
}

function bindAdminDashboard() {
  $$('[data-admin-range]').forEach(button=>button.onclick=()=>{adminRange=Number(button.dataset.adminRange);render();});
  $$('[data-admin-export]').forEach(button=>button.onclick=exportAdminReport);
}

function exportAdminReport() {
  if(!isAdmin()){toast('Inicia sesi\u00f3n como administraci\u00f3n para exportar el reporte.');return;}
  const rows=[['Secci\u00f3n','Registro','Categor\u00eda','Estado','Fecha','Valor']];
  for(const home of db.properties) rows.push(['Viviendas',home.title,home.district,statusLabel[home.status]||home.status,new Date(home.updated).toLocaleDateString('es-PE'),home.price]);
  for(const request of db.verification) rows.push(['Verificaciones','Solicitud',request.document||'Sin especificar',requestStatus(request.status),new Date(request.created).toLocaleDateString('es-PE'),'']);
  for(const visit of db.visits) rows.push(['Visitas',property(visit.property)?.title||'Vivienda',visit.slot||'',statusLabel[visit.status]||visit.status,new Date(visit.created||visit.date).toLocaleDateString('es-PE'),'']);
  const csv=rows.map(row=>row.map(value=>{let cell=String(value??'');if(/^[=+@\-\t\r]/.test(cell))cell="'"+cell;return '"'+cell.replace(/"/g,'""')+'"';}).join(',')).join('\r\n');
  download('reporte-administracion-nido.csv','\ufeff'+csv,'text/csv;charset=utf-8');
  toast('Reporte CSV descargado. No incluye correos ni referencias de documentos.');
}

function adminRequestsPage() {
  if (!isAdmin()) return `<section class="content">${empty('Bandeja de administración','Ingresa con Administración · Demo para revisar las solicitudes locales.')}</section>`;
  const requests=[...db.verification].sort((a,b)=>(a.status==='pending'?0:1)-(b.status==='pending'?0:1)||b.created-a.created);
  return `<section class="content"><div class="section-heading"><div><span class="eyebrow">ADMINISTRACIÓN LOCAL</span><h1>Solicitudes de verificación</h1><p>Revisa las solicitudes y deja una respuesta que el propietario podrá consultar.</p></div><span class="tag soft">${requests.filter(v=>v.status==='pending').length} pendientes</span></div><div class="notice">La aprobación es local y permite publicar en este prototipo. No equivale a comprobar la identidad ante un proveedor oficial.</div><div class="stack">${requests.map(v=>{const applicant=db.users.find(u=>u.id===v.user);return `<article class="box"><div class="section-heading"><div><h3>${e(v.name||applicant?.name||'Usuario no disponible')}</h3><p>${e(applicant?.email||'')} · ${new Date(v.created).toLocaleString('es-PE')}</p></div><span class="tag soft">${requestStatus(v.status)}</span></div><p><b>Documento de prueba:</b> ${e(v.document)} ${v.documentSuffix?'•••• '+e(v.documentSuffix):'· Solicitud antigua sin referencia'}</p>${v.note?`<p><b>Comentario:</b> ${e(v.note)}</p>`:''}${v.reason?`<p class="notice">Resultado: ${e(v.reason)}</p>`:''}${v.status==='pending'?`<button class="button small" data-review-request="${e(v.id)}">Revisar solicitud</button>`:`<p class="muted">Revisada por Administración local el ${new Date(v.reviewed||v.created).toLocaleString('es-PE')}</p>`}</article>`;}).join('')||empty('No hay solicitudes todavía','Los propietarios pueden enviar su solicitud desde Mi verificación.')}</div></section>`;
}
function submitVerification(values) {
  if (!isOwner() || user().verified) throw Error('Esta cuenta no necesita una nueva solicitud.');
  if (db.verification.some(v=>v.user===currentId&&v.status==='pending')) throw Error('Ya tienes una solicitud pendiente.');
  if (!['DNI','CE'].includes(values.document) || !/^[A-Za-z0-9]{4}$/.test(values.documentSuffix||'') || String(values.name||'').trim().length<3) throw Error('Completa el nombre y los cuatro caracteres del documento de prueba.');
  const request={id:uid(),user:currentId,name:values.name.trim(),document:values.document,documentSuffix:values.documentSuffix.toUpperCase(),note:String(values.note||'').trim(),status:'pending',created:Date.now()};
  db.verification.push(request);
  if (!save()) {db.verification.pop();throw Error('No se pudo guardar la solicitud. Inténtalo de nuevo.');}
  return request;
}
function decideVerification(id,status,reason) {
  if (!isAdmin()) throw Error('Solo Administración local puede revisar solicitudes.');
  const v=db.verification.find(v=>v.id===id);
  if (!v || v.status!=='pending') throw Error('Esta solicitud ya fue revisada o no existe.');
  const applicant=db.users.find(u=>u.id===v.user);
  if (!applicant || applicant.role!=='owner') throw Error('El solicitante no tiene una cuenta de propietario válida.');
  if (!['approved','rejected'].includes(status)) throw Error('Elige un resultado válido.');
  if (status==='rejected' && String(reason||'').trim().length<5) throw Error('Escribe el motivo del rechazo (al menos cinco caracteres).');
  const before={...v},beforeUser={...applicant};
  Object.assign(v,{status,reason:String(reason||'').trim()||(status==='approved'?'Solicitud aprobada para publicar en el sistema local.':''),reviewed:Date.now(),reviewer:currentId});
  applicant.verified=status==='approved';
  applicant.verificationMode=status==='approved'?'local-review':null;
  if (!save()) {Object.assign(v,before);Object.assign(applicant,beforeUser);throw Error('No se pudo guardar el resultado.');}
}
function bindVerification() {
  if ($('#verification-request')) $('#verification-request').onsubmit=event=>{
    event.preventDefault();
    try {submitVerification(Object.fromEntries(new FormData(event.target)));render();toast('Solicitud enviada. Puedes seguir su estado en Mi verificación.');}
    catch(error){$('#verification-error').innerHTML=`<p class="notice error">${e(error.message)}</p>`;}
  };
  $$('[data-review-request]').forEach(b=>b.onclick=()=>{
    if (!isAdmin()) return;
    const request=db.verification.find(v=>v.id===b.dataset.reviewRequest);
    modal('Revisar solicitud',`<p>Solicitante: <b>${e(request.name||db.users.find(u=>u.id===request.user)?.name)}</b></p><form id="review-request-form">${selectField('Resultado de la revisión','status',[['approved','Aprobar localmente'],['rejected','Rechazar y solicitar corrección']])}<label class="field"><span>Observación · obligatoria al rechazar</span><textarea name="reason" maxlength="800" placeholder="Explica el resultado al propietario"></textarea></label><div class="notice">Confirmar habilita o mantiene bloqueada la publicación en este navegador. Es una revisión de prueba.</div><div id="review-request-error" role="alert"></div><div class="form-actions"><button class="button">Guardar resultado</button></div></form>`);
    $('#review-request-form').onsubmit=event=>{event.preventDefault();const f=Object.fromEntries(new FormData(event.target));try{decideVerification(request.id,f.status,f.reason);closeModal();render();toast('Resultado guardado. El propietario ya puede consultarlo.');}catch(error){$('#review-request-error').innerHTML=`<p class="notice error">${e(error.message)}</p>`;}};
  });
}

function zoomControls(targetId, subject) {
  return `<div class="zoom-controls" role="group" aria-label="Ampliación ${subject}">
    <button type="button" class="icon-btn" data-zoom="-1" aria-controls="${targetId}" aria-label="Alejar ${subject}" disabled>−</button>
    <span role="status" aria-live="polite">100 %</span>
    <button type="button" class="icon-btn" data-zoom="1" aria-controls="${targetId}" aria-label="Acercar ${subject}">+</button>
  </div>`;
}

function bindZoom(viewport, controls) {
  const canvas = viewport.firstElementChild;
  const decrease = controls.querySelector('[data-zoom="-1"]');
  const increase = controls.querySelector('[data-zoom="1"]');
  let percent = 100;
  controls.onclick = event => {
    const button = event.target.closest('[data-zoom]');
    if (!button || button.disabled) return;
    const centerX = (viewport.scrollLeft + viewport.clientWidth / 2) / canvas.offsetWidth;
    const centerY = (viewport.scrollTop + viewport.clientHeight / 2) / canvas.offsetHeight;
    percent = Math.max(100, Math.min(300, percent + Number(button.dataset.zoom) * 50));
    canvas.style.width = percent + '%';
    canvas.style.height = percent + '%';
    viewport.scrollLeft = centerX * canvas.offsetWidth - viewport.clientWidth / 2;
    viewport.scrollTop = centerY * canvas.offsetHeight - viewport.clientHeight / 2;
    viewport.dataset.zoomed = String(percent > 100);
    controls.querySelector('[role="status"]').textContent = percent + ' %';
    decrease.disabled = percent === 100;
    increase.disabled = percent === 300;
    if (button.disabled) (button === decrease ? increase : decrease).focus();
  };
}

function galleryMarkup(p) {
  return `<section class="property-gallery" aria-label="Fotografías de la vivienda"><div class="gallery-toolbar"><p><b>${p.photos.length} fotografías</b> · Selecciona una para ampliarla</p><div class="inline"><button class="icon-btn" data-gallery-scroll="-1" aria-label="Desplazar fotografías a la izquierda">←</button><button class="icon-btn" data-gallery-scroll="1" aria-label="Desplazar fotografías a la derecha">→</button></div></div><div class="photo-strip" id="photo-strip" tabindex="0" aria-label="Galería horizontal de fotografías. Usa las flechas para recorrerlas.">${p.photos.map((src,i)=>`<button class="photo-tile" data-enlarge-photo="${i}" aria-label="Ampliar fotografía ${i+1} de ${p.photos.length}: ${e(p.title)}"><img src="${e(src)}" alt="${e(p.title)}: fotografía ${i+1}" ${i>1?'loading="lazy"':''}><span>${i+1} / ${p.photos.length} &nbsp; ⤢</span></button>`).join('')}</div></section>`;
}
function bindGallery(p) {
  $$('[data-gallery-scroll]').forEach(b=>b.onclick=()=>$('#photo-strip').scrollBy({left:Number(b.dataset.galleryScroll)*$('#photo-strip').clientWidth*.8,behavior:'smooth'}));
  const strip = $('#photo-strip');
  strip.onkeydown = event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const tiles = Array.from(strip.querySelectorAll('[data-enlarge-photo]'));
    const index = tiles.indexOf(event.target);
    const next = index < 0 ? (event.key === 'ArrowRight' ? 0 : tiles.length - 1)
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + tiles.length) % tiles.length;
    tiles[next]?.focus();
  };
  $$('[data-enlarge-photo]').forEach(b=>b.onclick=()=>openPhotoViewer(p,Number(b.dataset.enlargePhoto)));
}
function openPhotoViewer(p,index) {
  let current=index;
  const dialog=$('#modal');
  const draw=()=>{
    modal(p.title,`<div class="photo-viewer"><div class="photo-stage"><button class="icon-btn viewer-prev" id="photo-prev" aria-label="Fotografía anterior">←</button><div id="photo-viewport" tabindex="0" role="region" aria-label="Fotografía. Usa las flechas para desplazar la imagen ampliada."><img src="${e(p.photos[current])}" alt="${e(p.title)}: fotografía ampliada ${current+1} de ${p.photos.length}"></div><button class="icon-btn viewer-next" id="photo-next" aria-label="Fotografía siguiente">→</button></div>${zoomControls('photo-viewport','la fotografía')}<p class="photo-counter" role="status" aria-live="polite">Fotografía ${current+1} de ${p.photos.length}</p><div class="photo-thumbnails" aria-label="Seleccionar fotografía">${p.photos.map((src,i)=>`<button class="${i===current?'selected':''}" data-photo-thumb="${i}" aria-label="Ver fotografía ${i+1}" aria-pressed="${i===current}"><img src="${e(src)}" alt="" loading="lazy"></button>`).join('')}</div><p class="muted">Usa las flechas ← → del teclado, selecciona una miniatura o desliza la imagen. Escape para cerrar.</p></div>`);
    dialog.classList.add('photo-dialog');
    bindZoom($('#photo-viewport'), $('.photo-viewer .zoom-controls'));
    $('#photo-prev').onclick=()=>move(-1);
    $('#photo-next').onclick=()=>move(1);
    $$('[data-photo-thumb]').forEach(b=>b.onclick=()=>{current=Number(b.dataset.photoThumb);draw();$(`[data-photo-thumb="${current}"]`)?.focus({preventScroll:true});});
    $('.photo-thumbnails .selected')?.scrollIntoView({block:'nearest',inline:'nearest'});
    let startX=null;
    $('.photo-stage').ontouchstart=event=>{startX=event.changedTouches[0].screenX;};
    $('.photo-stage').ontouchend=event=>{if(startX===null || $('#photo-viewport').dataset.zoomed === 'true')return;const delta=event.changedTouches[0].screenX-startX;if(Math.abs(delta)>55)move(delta<0?1:-1);startX=null;};
  };
  const move=delta=>{const active=document.activeElement?.id;current=(current+delta+p.photos.length)%p.photos.length;draw();if(active==='photo-prev'||active==='photo-next')$('#'+active)?.focus({preventScroll:true});else $('.photo-thumbnails .selected')?.focus({preventScroll:true});};
  const onKey=event=>{if(event.target.id==='photo-viewport' && event.target.dataset.zoomed==='true')return;if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();move(event.key==='ArrowLeft'?-1:1);}};
  dialog.addEventListener('keydown',onKey);
  dialog.addEventListener('close',()=>{dialog.classList.remove('photo-dialog');dialog.removeEventListener('keydown',onKey);},{once:true});
  draw();
}
