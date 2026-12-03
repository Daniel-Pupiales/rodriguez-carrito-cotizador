# CotizaTech Vercel — demostración académica
Copia adaptada de CotizaTech Oracle 21c. No usa PHP ni Oracle; conserva la interfaz, simula inventario, CRUD, carrito, compras, historial, Excel XLSX y facturas/reportes imprimibles a PDF. Datos iniciales: 13 equipos del script de migración original. Se guardan en LocalStorage de cada navegador y no se sincronizan entre dispositivos. Restaurar datos reinicia la demostración. IVA 0% académico.

Acceso de demostración (público): docente@cotizatech.com / CotizaDemo2026!
La validación en JavaScript no ofrece autenticación segura. No alojar información sensible ni usar contraseñas reales. En la versión original Oracle no cambia nada.

Despliegue: crea repositorio GitHub privado vacío. Sube el contenido de esta carpeta (index.html, dashboard.html, reporte.html, assets, vercel.json). Importa en Vercel (Hobby), Framework Other, Root ./, Output Directory ., sin build. Verifica el dominio de producción y prueba login en incógnito. El diseño original utiliza Bootstrap y Bootstrap Icons desde CDN; Excel usa SheetJS CDN.

PDF: abre el reporte o factura y pulsa Imprimir / guardar PDF; selecciona Guardar como PDF. Excel: botón de Excel descarga XLSX auténtico si la biblioteca CDN está disponible. Para probar localmente usa un servidor HTTP, no file://.
