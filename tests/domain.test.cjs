const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
function context(){
  const source=fs.readFileSync('app.js','utf8').split("$('#close-modal').onclick=closeModal;")[0];
  const c=vm.createContext({crypto:webcrypto,TextEncoder,localStorage:{getItem:()=>null,setItem:()=>{}},sessionStorage:{getItem:()=>null},console});
  vm.runInContext(fs.readFileSync('features.js','utf8'),c);
  vm.runInContext(source,c);return c;
}
test('El escenario de Lucía encuentra una habitación amoblada en San Miguel hasta S/ 900',()=>{
  const c=context();assert.equal(vm.runInContext("Object.assign(filters,{query:'San Miguel',max:'900',type:'Habitación',furnished:true,baths:'1'}); filtered().map(p=>p.id).join(',')",c),'home0');
});
test('El escenario de Diego encuentra dos habitaciones y mascotas entre S/ 1800 y S/ 2200',()=>{
  const c=context();assert.equal(vm.runInContext("Object.assign(filters,{min:'1800',max:'2200',beds:'2',pets:true}); filtered().map(p=>p.district).sort().join(',')",c),'Miraflores,Surquillo');
});
test('Los anuncios pausados, separados y vencidos no aparecen en resultados',()=>{
  const c=context();assert.equal(vm.runInContext("db.properties[0].status='paused'; db.properties[1].updated=Date.now()-31*86400000; db.properties[2].status='reserved'; activeProperties().length",c),3);
});
test('El radio de puntos de interés descarta viviendas lejanas',()=>{
  const c=context();assert.equal(vm.runInContext("Object.assign(filters,{query:'PUCP',radius:'1'}); filtered().every(p=>distance([p.lat,p.lng],landmarks.pucp)<=1)",c),true);
  assert.equal(vm.runInContext("Object.assign(filters,{query:'PUCP',radius:'5'}); filtered().some(p=>p.district==='San Miguel')",c),true);
});
test('Los filtros de área y precio y el orden ascendente se combinan',()=>{
  const c=context();assert.equal(vm.runInContext("Object.assign(filters,{area:'65',max:'2200',sort:'low'}); filtered().map(p=>p.price).join(',')",c),'1650,1850,2100');
});
test('El contenido de usuarios se escapa para insertarlo como HTML',()=>{
  const c=context();assert.equal(vm.runInContext("e('<img src=x onerror=alert(1)>')",c),'&lt;img src=x onerror=alert(1)&gt;');
});
test('Las contraseñas usan una derivación estable con sal individual',async()=>{
  const c=context();const a=await vm.runInContext("hashPassword('prueba-123','sal-a')",c);const b=await vm.runInContext("hashPassword('prueba-123','sal-a')",c);const d=await vm.runInContext("hashPassword('prueba-123','sal-b')",c);assert.equal(a,b);assert.notEqual(a,d);assert.equal(a.length,64);
});
test('La actualización añade 12 viviendas y preserva datos previos sin duplicarse',()=>{
  const c=context();
  vm.runInContext("db.properties[0].status='paused'; db.properties[0].title='Mi cambio'; db.verification.push({user:'rosa',status:'pending',created:1}); migrateCatalog(); migrateCatalog();",c);
  assert.equal(vm.runInContext('db.properties.length',c),18);
  assert.equal(vm.runInContext("db.properties[0].title+' / '+db.properties[0].status",c),'Mi cambio / paused');
  assert.equal(vm.runInContext("db.verification[0].id",c),'legacy-request-0');
  assert.equal(vm.runInContext("db.properties.every(p=>p.photos.length>=8)",c),true);
  assert.equal(vm.runInContext("db.users.filter(u=>u.role==='admin').length",c),1);
});
test('Un propietario envía una solicitud y el administrador la aprueba para publicar',()=>{
  const c=context();
  vm.runInContext("migrateCatalog(); db.users.push({id:'nuevo',name:'Propietario de prueba',role:'owner',verified:false}); currentId='nuevo'; submitVerification({name:'Propietario de prueba',document:'DNI',documentSuffix:'1234'});",c);
  assert.throws(()=>vm.runInContext("submitVerification({name:'Propietario de prueba',document:'DNI',documentSuffix:'1234'})",c),/pendiente/);
  assert.throws(()=>vm.runInContext("decideVerification(db.verification[0].id,'approved','')",c),/Administración/);
  vm.runInContext("currentId='admin-demo'; decideVerification(db.verification[0].id,'approved','Revisión de prueba completada');",c);
  assert.equal(vm.runInContext("db.users.find(u=>u.id==='nuevo').verified",c),true);
  assert.equal(vm.runInContext('db.verification[0].status',c),'approved');
  assert.throws(()=>vm.runInContext("decideVerification(db.verification[0].id,'rejected','Otra revisión')",c),/ya fue revisada/);
});
test('El rechazo requiere motivo y permite corregir con una nueva solicitud',()=>{
  const c=context();
  vm.runInContext("migrateCatalog(); db.users.push({id:'nuevo',name:'Propietario de prueba',role:'owner',verified:false}); currentId='nuevo'; submitVerification({name:'Propietario de prueba',document:'CE',documentSuffix:'AB12'}); currentId='admin-demo';",c);
  assert.throws(()=>vm.runInContext("decideVerification(db.verification[0].id,'rejected','')",c),/motivo/);
  vm.runInContext("decideVerification(db.verification[0].id,'rejected','Corrige la referencia del documento'); currentId='nuevo'; submitVerification({name:'Nombre corregido',document:'CE',documentSuffix:'CD34'});",c);
  assert.equal(vm.runInContext('db.verification.length',c),2);
  assert.equal(vm.runInContext("user().verified",c),false);
  assert.equal(vm.runInContext('db.verification[1].status',c),'pending');
});
test('Las galerías incluyen todas las fotografías y controles de ampliación accesibles',()=>{
  const c=context();vm.runInContext('migrateCatalog()',c);
  const markup=vm.runInContext('galleryMarkup(db.properties[0])',c);
  assert.equal((markup.match(/data-enlarge-photo=/g)||[]).length,8);
  assert.ok(markup.includes('Galería horizontal'));
  assert.ok(markup.includes('Ampliar fotografía 8 de 8'));
});

test('El panel de administración refleja los totales locales y el resultado de cada revisión',()=>{
  const c=context();
  vm.runInContext(`migrateCatalog();
    db.users.push({id:'nuevo',name:'Nuevo propietario',role:'owner',verified:false});
    currentId='nuevo';
    submitVerification({name:'Nuevo propietario',document:'DNI',documentSuffix:'1234'});`,c);
  assert.doesNotMatch(vm.runInContext('adminDashboardPage()',c),/id="admin-dashboard"/);
  const panel=vm.runInContext("currentId='admin-demo'; adminDashboardPage()",c);
  assert.match(panel,/<strong>18<\/strong> viviendas en total/);
  assert.match(panel,/<th scope="row">Pendientes<\/th><td>1<\/td>/);
  assert.match(panel,/<details open>/);
  vm.runInContext("decideVerification(db.verification[0].id,'approved',''); drawAdminCharts()",c);
  const reviewed=vm.runInContext('adminDashboardPage()',c);
  assert.match(reviewed,/<th scope="row">Aprobadas<\/th><td>1<\/td>/);
  assert.match(reviewed,/<th scope="row">Pendientes<\/th><td>0<\/td>/);
});
