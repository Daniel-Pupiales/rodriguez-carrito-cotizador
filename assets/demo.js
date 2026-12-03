/* Simulación local. No es autenticación real ni acceso a Oracle. */
const Demo = (() => {
  const EMAIL = 'docente@cotizatech.com', PASSWORD = 'CotizaDemo2026!';
  const KEY='cotizatech.demo.v1', SESSION='cotizatech.demo.session';
  const authenticated=()=>sessionStorage.getItem(SESSION)==='1';
  const initial=()=>({equipos:structuredClone(DATOS_DEMO),compras:[],nextEquipo:35,nextCompra:1});
  function state(){const raw=localStorage.getItem(KEY);return raw?JSON.parse(raw):initial();}
  function save(s){localStorage.setItem(KEY,JSON.stringify(s));}
  function reset(){localStorage.removeItem(KEY);}
  function response(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});}
  function fail(message,status=422){return response({estado:'error',mensaje:message},status);}
  function text(v,max){return typeof v==='string' && v.trim() && v.trim().length<=max?v.trim():null;}
  async function request(path,opts={}){
    try {
      const u=new URL(path,'https://demo.invalid/'), endpoint=u.pathname.split('/').pop(), method=(opts.method||'GET').toUpperCase();
      const d=opts.body?JSON.parse(opts.body):{};
      if(endpoint==='auth.php'&&method==='POST'){
        if(String(d.email).trim().toLowerCase()!==EMAIL||d.password!==PASSWORD)return fail('Credenciales incorrectas.',401);
        sessionStorage.setItem(SESSION,'1');return response({estado:'exito'});
      }
      if(!authenticated())return fail('Inicia sesión.',401);
      if(endpoint==='sesion.php')return response({id:1,csrf:'demo-local',iva_bp:0});
      if(endpoint==='logout.php'&&method==='POST'){sessionStorage.removeItem(SESSION);return response({estado:'exito'});}
      const s=state();
      if(endpoint==='equipos.php'){
        if(method==='GET'){
          const terms=(u.searchParams.get('q')||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
          return response(s.equipos.filter(e=>e.activo&&terms.every(t=>[e.sku,e.categoria,e.marca,e.modelo].join(' ').toLowerCase().includes(t))).sort((a,b)=>b.id-a.id));
        }
        if(method==='DELETE'){
          const e=s.equipos.find(e=>e.id===Number(u.searchParams.get('id'))&&e.activo);if(!e)return fail('Equipo no encontrado.',404);e.activo=0;
        }else if(method==='POST'||method==='PUT'){
          const sku=text(d.sku,80),categoria=text(d.categoria,100),marca=text(d.marca,100),modelo=text(d.modelo,200),precio=Number(d.precio_unitario),stock=Number(d.stock);
          if(!sku||!categoria||!marca||!modelo||d.precio_unitario===''||d.stock===''||!Number.isFinite(precio)||precio<0||precio>9999999999.99||!Number.isInteger(stock)||stock<0||stock>999999999)return fail('Completa los campos y verifica precio y stock.');
          const id=method==='POST'?s.nextEquipo:Number(d.id);
          if(s.equipos.some(e=>e.sku.toLowerCase()===sku.toLowerCase()&&e.id!==id))return fail('El SKU ya existe.',409);
          const item={id,sku,categoria,marca,modelo,precio_unitario:Math.round(precio*100)/100,stock,activo:1};
          if(method==='POST'){s.equipos.push(item);s.nextEquipo++;}else{const i=s.equipos.findIndex(e=>e.id===id&&e.activo);if(i<0)return fail('Equipo no encontrado.',404);s.equipos[i]=item;}
        }else return fail('Método no admitido.',405);
        save(s);return response({estado:'exito'},method==='POST'?201:200);
      }
      if(endpoint==='cotizar.php'&&method==='POST'){
        const cliente=text(d.cliente,150);if(!cliente||!Array.isArray(d.carrito)||!d.carrito.length||d.carrito.length>100)return fail('Cliente o carrito inválido.');
        const quantities=new Map();for(const item of d.carrito){const id=Number(item.id),q=Number(item.cantidad);if(!Number.isInteger(id)||!Number.isInteger(q)||q<1||q>100000)return fail('Cantidad inválida.');quantities.set(id,(quantities.get(id)||0)+q);}
        const detalles=[];let sub=0;
        for(const [id,q] of quantities){const e=s.equipos.find(x=>x.id===id&&x.activo);if(!e||q>e.stock||q>100000)return fail('Stock insuficiente.',409);const unit=Math.round(e.precio_unitario*100);sub+=unit*q;if(!Number.isSafeInteger(sub)||sub>99999999999999)return fail('Importe demasiado grande.');detalles.push({equipo_id:id,sku:e.sku,descripcion:e.marca+' '+e.modelo,cantidad:q,precio_lista:unit/100,importe:unit*q/100});}
        const id=s.nextCompra++;const cabecera={id,nombre_cliente:cliente,fecha:new Date().toLocaleString('es-EC',{timeZone:'America/Guayaquil'}),subtotal:sub/100,tasa_iva:0,iva:0,total:sub/100};
        for(const it of detalles)s.equipos.find(e=>e.id===it.equipo_id).stock-=it.cantidad;
        s.compras.unshift({cabecera,detalles});save(s);return response({estado:'exito',id,total:cabecera.total},201);
      }
      if(endpoint==='historial.php'&&method==='GET'){
        if(u.searchParams.has('id')){const r=s.compras.find(r=>r.cabecera.id===Number(u.searchParams.get('id')));return r?response(r):fail('Compra no encontrada.',404);}
        return response(s.compras.map(r=>r.cabecera));
      }
      return fail('Ruta no disponible en modo demostración.',404);
    }catch(e){return fail('No se pudieron guardar o leer los datos locales. Verifica que el navegador permita almacenamiento.',500);}
  }
  return {authenticated,state,reset,request};
})();
