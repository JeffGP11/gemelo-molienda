// Presentación, controles y geometría SVG. Todos los puntos y estados vienen de Python.
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=n=>Number.isFinite(n)?n.toLocaleString('es-EC',{maximumFractionDigits:3}):'No calculado';
export function iniciarRediseño({poner,leer,recalcular,sensibilidad,base,rangos,casos,visor}){
 const columna=document.createElement('div');columna.className='visor-columna';const escena=$('.visor');escena.before(columna);columna.append(escena);
 const indicadores=$('#indicadores');$('.visor-escena').after(indicadores);
 const aviso=document.createElement('p');aviso.id='aviso-costos';aviso.className='content-warning';indicadores.after(aviso);
 const avisoTabla=document.createElement('p');avisoTabla.id='aviso-costos-tabla';avisoTabla.className='content-warning';$('#comparacion').parentElement.after(avisoTabla);
 const alertas=$('.alerts');$('#alertas-superiores').append(alertas);
 $('#calcular').hidden=true;
 // Mantener el ejemplo real de P-047 visible al abrir y el visor primero en el área interactiva.
 for(const selector of ['#visor-datos','#recorrido-datos','#corrientes-datos','#visor-fuente']){
  const el=$(selector),d=document.createElement('details'),sum=document.createElement('summary');sum.textContent=({'#visor-datos':'Dimensiones y operación','#recorrido-datos':'Recorrido de ingeniería y lupa','#corrientes-datos':'Balance por corriente','#visor-fuente':'Fuentes y supuestos'})[selector];el.before(d);d.append(sum,el);
 }
 function tema(t){document.body.dataset.tema=t;$('#tema').textContent=t==='oscuro'?'Tema claro':'Tema oscuro';visor?.tema(t);}
 let guardado;try{guardado=localStorage.getItem('gemelo-tema');}catch{}tema(guardado==='claro'?'claro':'oscuro');
 $('#tema').onclick=()=>{const t=document.body.dataset.tema==='oscuro'?'claro':'oscuro';tema(t);try{localStorage.setItem('gemelo-tema',t);}catch{}};
 let version=0,temporizador;
 $('#escenarios').replaceChildren();$('#experimentos').replaceChildren();
 $('#sensibilidad-eje').closest('section').hidden=true;
 // El núcleo visible permanece junto a controles; detalle y avisos completos siguen accesibles debajo.
 const detalle=document.createElement('details');detalle.className='card detalle-visor';detalle.innerHTML='<summary>Supuestos y fuentes · visor y costos</summary>';
 $('.resultados').prepend(detalle);
 for(const el of [...document.querySelectorAll('.visor>details,.visor>p,.visor>small')])if(!el.classList.contains('eyebrow')&&!el.classList.contains('leyenda')&&el.id!=='aviso-costos')detalle.append(el);
 for(const el of [$('#procedencia'),$('#ecuaciones-vivas')])detalle.append(el);
 const documentacion=document.createElement('details');documentacion.innerHTML='<summary>Supuestos y fuentes · documentación</summary>';
 $('#navegacion').before(documentacion);documentacion.append($('#navegacion'),$('#explicacion'));
 const opciones=document.createElement('details');opciones.className='opciones-vista';opciones.innerHTML='<summary>Rótulos y piezas</summary>';
 $('.visor-vistas').after(opciones);document.querySelectorAll('.visor>.visor-control').forEach(el=>opciones.append(el));
 const movil=matchMedia('(max-width: 999px)'),plegar=()=>document.querySelectorAll('.grupo-control').forEach(el=>el.open=!movil.matches);plegar();movil.addEventListener('change',plegar);
 return {invalidar(){version++;clearTimeout(temporizador);$('#sensibilidad-estado').textContent='Curva anterior desactualizada; esperando entradas válidas y cálculo vigente.';$('#sensibilidad').replaceChildren();},mostrar(data){
  version++;clearTimeout(temporizador);
  const p=data.presentacion;
  aviso.textContent=p.aviso_costos;avisoTabla.textContent=p.aviso_costos+' Total de emisiones: incluye GLP base Excel.';
  $('#operacion-escena').textContent=p.estado;
  $('#alertas').innerHTML=p.alertas.map(a=>`<li class="gravedad-${a.gravedad}"><strong>${esc(a.texto)}</strong><p>${esc(a.accion)}</p></li>`).join('')+'<li class="gravedad-ok">Sin alertas adicionales; las limitaciones siguen vigentes.</li>';
  $('#ecuaciones-vivas').innerHTML=p.ecuaciones.map(e=>`<p class="math"><strong>${esc(e.texto)}</strong><br><small>${esc(e.fuente)}</small></p>`).join('');

 }};
}
