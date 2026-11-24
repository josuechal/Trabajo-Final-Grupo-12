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
function adminDistributionCard(id, title, unit, entries) {
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const countedUnit = total === 1 ? unit.singular : unit.plural;
  const rows = entries.map(([label, count]) =>
    `<tr><th scope="row">${e(label)}</th><td>${count}</td></tr>`
  ).join('');
  return `<div class="col-12 col-lg-6">
    <section class="box admin-distribution" aria-labelledby="${id}-title">
      <h2 id="${id}-title">${title}</h2>
      <p class="admin-total"><strong>${total}</strong> ${countedUnit} en total</p>
      ${rows ? `<div class="admin-plot" hidden><canvas aria-hidden="true"></canvas></div>
        <details open><summary>Ver datos de ${unit.plural}</summary>
          <table aria-labelledby="${id}-title"><thead><tr><th scope="col">Categoría</th><th scope="col">Cantidad</th></tr></thead><tbody>${rows}</tbody></table>
        </details>` : '<p>Todavía no hay registros.</p>'}
    </section>
  </div>`;
}

function adminDashboardPage() {
  if (!isAdmin()) return `<section class="content">${empty('Panel de administración','Ingresa con Administración · Demo para consultar los indicadores locales.')}</section>`;
  const housingTypes = new Map();
  for (const home of db.properties) {
    const type = home.type || 'Sin especificar';
    housingTypes.set(type, (housingTypes.get(type) || 0) + 1);
  }
  const byType = [...housingTypes].sort(([a, n], [b, m]) => m - n || a.localeCompare(b, 'es'));
  const byStatus = [
    ['pending', 'Pendientes'], ['approved', 'Aprobadas'], ['rejected', 'Rechazadas']
  ].map(([status, label]) => [label, db.verification.filter(request => request.status === status).length]);
  return `<section class="content" id="admin-dashboard">
    <div class="section-heading"><div><span class="eyebrow">ADMINISTRACIÓN LOCAL</span>
      <h1>Panel de administración</h1><p>Viviendas y solicitudes registradas en este navegador.</p></div>
      <a class="button" href="#solicitudes">Revisar solicitudes</a>
    </div>
    <div class="row g-3">
      ${adminDistributionCard('admin-homes', 'Viviendas por tipo', {singular:'vivienda', plural:'viviendas'}, byType)}
      ${adminDistributionCard('admin-requests', 'Solicitudes por estado', {singular:'solicitud', plural:'solicitudes'}, byStatus)}
    </div>
  </section>`;
}

let adminCharts = [];
function clearAdminCharts() {
  for (const chart of adminCharts) chart.destroy();
  adminCharts = [];
}

function drawAdminCharts() {
  if (typeof Chart !== 'function') return;
  for (const card of $$('#admin-dashboard .admin-distribution')) {
    const plot = $('.admin-plot', card);
    if (!plot) continue;
    const rows = $$('tbody tr', card);
    const canvas = $('canvas', plot);
    if (!canvas.getContext('2d')) continue;
    plot.hidden = false;
    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: rows.map(row => row.cells[0].textContent),
        datasets: [{
          label: 'Cantidad', data: rows.map(row => Number(row.cells[1].textContent)),
          backgroundColor: '#285b48', borderRadius: 4, maxBarThickness: 22
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false, indexAxis: 'y',
        scales: {
          x: {beginAtZero: true, suggestedMax: 1, ticks: {precision: 0, color: '#213e35'}},
          y: {grid: {display: false}, ticks: {color: '#213e35', autoSkip: false}}
        },
        plugins: {legend: {display: false}}
      }
    });
    adminCharts.push(chart);
    $('details', card).open = false;
  }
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
