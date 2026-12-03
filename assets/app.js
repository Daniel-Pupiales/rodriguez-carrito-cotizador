'use strict';
const $ = id => document.getElementById(id);
const modalEquipo = new bootstrap.Modal($('modalEquipo'));
const modalHistorial = new bootstrap.Modal($('modalHistorial'));
let inventarioGlobal = [], csrfToken = '', ivaBp = 0, timer, version = 0, comprando = false;
const carrito = new Map();
const dinero = n => '$' + Number(n).toFixed(2);
const cents = n => Math.round(Number(n) * 100);
const esc = v => String(v ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function aviso(text, error=false) { $('mensaje').className='alert '+(error?'alert-danger':'alert-success'); $('mensaje').textContent=text; }
async function api(path, method='GET', data) {
  const headers = {'X-CSRF-Token':csrfToken};
  if (data !== undefined) headers['Content-Type']='application/json';
  const res=await Demo.request('api/'+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data),credentials:'same-origin',cache:'no-store'});
  if(res.status===401) { location.href='index.html'; throw new Error('Inicia sesión.'); }
  const out=await res.json().catch(()=>{throw new Error('Respuesta inválida de la demostración.');});
  if(!res.ok || out.estado==='error') throw new Error(out.mensaje || `Error HTTP ${res.status}`);
  return out;
}
async function cargarEquipos() {
  const actual=++version;
  try {
    const datos=await api('equipos.php?q='+encodeURIComponent($('buscador').value.trim()));
    if(actual!==version) return;
    inventarioGlobal=datos; renderizarTabla(datos);
  } catch(e) { if(actual===version) { inventarioGlobal=[]; renderizarTabla([]); aviso(e.message,true); } }
}
function filtrarTabla() { clearTimeout(timer); return cargarEquipos(); }
function renderizarTabla(equipos) {
  $('tablaEquipos').innerHTML=equipos.map(eq=>`<tr><td>${esc(eq.sku)}</td><td><span class="badge bg-secondary">${esc(eq.categoria||'Sin categoría')}</span> ${esc(eq.marca)} ${esc(eq.modelo)}</td><td>${dinero(eq.precio_unitario)}</td><td>${esc(eq.stock)} unid.</td><td class="text-nowrap"><button class="btn btn-sm btn-success" data-action="add" data-id="${Number(eq.id)}" ${Number(eq.stock)<=0?'disabled':''}>Agregar</button> <button class="btn btn-sm btn-outline-secondary" data-action="edit" data-id="${Number(eq.id)}">Editar</button> <button class="btn btn-sm btn-outline-danger" data-action="delete" data-id="${Number(eq.id)}">Eliminar</button></td></tr>`).join('') || '<tr><td colspan="5" class="text-center">No se encontraron equipos.</td></tr>';
}
function abrirModal() { $('formEquipo').reset(); $('eq_id').value=''; $('tituloModal').textContent='Registrar equipo'; modalEquipo.show(); }
function editarEquipo(eq) {
  for (const [id,key] of Object.entries({eq_id:'id',eq_sku:'sku',eq_categoria:'categoria',eq_marca:'marca',eq_modelo:'modelo',eq_precio:'precio_unitario',eq_stock:'stock'})) $(id).value=eq[key]??'';
  $('tituloModal').textContent='Editar equipo'; modalEquipo.show();
}
async function guardarEquipo() {
  if(!$('formEquipo').reportValidity()) return;
  const id=$('eq_id').value;
  const datos={id,sku:$('eq_sku').value,categoria:$('eq_categoria').value,marca:$('eq_marca').value,modelo:$('eq_modelo').value,precio_unitario:$('eq_precio').value,stock:$('eq_stock').value};
  try { await api('equipos.php',id?'PUT':'POST',datos); modalEquipo.hide(); aviso('Equipo guardado.'); await cargarEquipos(); }
  catch(e) { alert(e.message); }
}
async function eliminarEquipo(id) {
  if(!confirm('¿Retirar este equipo del inventario? Su historial se conservará.')) return;
  try { await api('equipos.php?id='+id,'DELETE'); carrito.delete(id); renderCarrito(); aviso('Equipo retirado.'); await cargarEquipos(); } catch(e) { aviso(e.message,true); }
}
function agregar(eq) {
  if(comprando) return;
  const id=Number(eq.id), cantidad=(carrito.get(id)?.cantidad||0)+1;
  if(cantidad>Number(eq.stock)||cantidad>100000) return aviso('No hay más stock disponible.',true);
  carrito.set(id,{...eq,cantidad}); renderCarrito();
}
function renderCarrito() {
  let sub=0;
  $('tablaCarrito').innerHTML=[...carrito.values()].map(eq=>{
    const importe=cents(eq.precio_unitario)*eq.cantidad; sub+=importe;
    return `<tr><td>${esc(eq.sku)} — ${esc(eq.marca)} ${esc(eq.modelo)}</td><td>${dinero(eq.precio_unitario)}</td><td><input aria-label="Cantidad" class="form-control" style="width:100px" type="number" min="1" max="${Math.min(100000,Number(eq.stock))}" step="1" value="${eq.cantidad}" data-id="${Number(eq.id)}" ${comprando?'disabled':''}></td><td>${dinero(importe/100)}</td><td><button class="btn btn-outline-danger btn-sm" data-id="${Number(eq.id)}" ${comprando?'disabled':''}>Quitar</button></td></tr>`;
  }).join('')||'<tr><td colspan="5">El carrito está vacío.</td></tr>';
  const iva=Math.round(sub*ivaBp/10000);
  $('subtotal').textContent=dinero(sub/100); $('iva').textContent=dinero(iva/100); $('total').textContent=dinero((sub+iva)/100);
  $('tasa').textContent=ivaBp/100; $('comprar').disabled=comprando||!carrito.size; $('vaciar').disabled=comprando||!carrito.size;
}
async function comprar() {
  if(comprando||!carrito.size) return;
  if(!$('cliente').value.trim()) return alert('Indica el nombre del cliente.');
  comprando=true; renderCarrito(); $('resultadoCompra').textContent='';
  try {
    const r=await api('cotizar.php','POST',{cliente:$('cliente').value.trim(),carrito:[...carrito.values()].map(e=>({id:Number(e.id),cantidad:e.cantidad}))});
    carrito.clear(); $('resultadoCompra').innerHTML=`<div class="alert alert-success mt-3">Compra CT-${String(Number(r.id)).padStart(8,'0')} guardada. Total definitivo: ${dinero(r.total)}. <a href="reporte.html?formato=pdf&tipo=factura&id=${Number(r.id)}">Abrir / imprimir PDF</a></div>`;
    await cargarEquipos();
  } catch(e) { $('resultadoCompra').textContent=e.message+' Si se perdió la conexión, verifica el historial antes de reintentar.'; }
  finally { comprando=false; renderCarrito(); }
}
async function verHistorial() {
  $('tablaHistorial').innerHTML='<tr><td colspan="5">Cargando...</td></tr>'; modalHistorial.show();
  try {
    const datos=await api('historial.php');
    $('tablaHistorial').innerHTML=datos.map(r=>`<tr><td>CT-${String(Number(r.id)).padStart(8,'0')}</td><td>${esc(r.nombre_cliente)}</td><td>${esc(r.fecha)}</td><td>${dinero(r.total)}</td><td><a href="reporte.html?formato=pdf&tipo=factura&id=${Number(r.id)}">Factura PDF</a></td></tr>`).join('')||'<tr><td colspan="5">No hay compras registradas.</td></tr>';
  } catch(e) { $('tablaHistorial').innerHTML=`<tr><td colspan="5">${esc(e.message)}</td></tr>`; }
}
document.addEventListener('DOMContentLoaded',async()=>{
  try {const s=await api('sesion.php'); csrfToken=s.csrf; ivaBp=s.iva_bp; } catch(e) {aviso(e.message,true); return;}
  $('buscador').addEventListener('input',()=>{ ++version; clearTimeout(timer); timer=setTimeout(cargarEquipos,250); });
  $('buscador').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();filtrarTabla();}});
  $('buscar').addEventListener('click',filtrarTabla); $('limpiar').addEventListener('click',()=>{$('buscador').value='';filtrarTabla();});
  $('tablaEquipos').addEventListener('click',e=>{const b=e.target.closest('button[data-action]'); if(!b||comprando)return; const id=Number(b.dataset.id),eq=inventarioGlobal.find(x=>Number(x.id)===id);if(!eq)return; if(b.dataset.action==='add')agregar(eq);if(b.dataset.action==='edit')editarEquipo(eq);if(b.dataset.action==='delete')eliminarEquipo(id);});
  $('tablaCarrito').addEventListener('change',e=>{if(comprando||!e.target.matches('input[data-id]'))return;const eq=carrito.get(Number(e.target.dataset.id));if(!eq)return;const q=Number(e.target.value);if(!Number.isInteger(q)||q<1||q>Math.min(100000,Number(eq.stock)))alert('Cantidad fuera del stock disponible.');else eq.cantidad=q;renderCarrito();});
  $('tablaCarrito').addEventListener('click',e=>{if(comprando)return;const b=e.target.closest('button[data-id]');if(b){carrito.delete(Number(b.dataset.id));renderCarrito();}});
  $('vaciar').addEventListener('click',()=>{carrito.clear();renderCarrito();}); $('comprar').addEventListener('click',comprar);
  $('salir').addEventListener('click',async()=>{try{await api('logout.php','POST');location.href='index.html';}catch(e){aviso(e.message,true);}});
  $('formEquipo').addEventListener('submit',e=>{e.preventDefault();guardarEquipo();});
  renderCarrito(); await cargarEquipos();
});
