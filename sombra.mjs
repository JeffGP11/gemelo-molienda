const $=s=>document.querySelector(s),fmt=v=>v===null?'Sin dato (no cero)':typeof v==='number'?v.toLocaleString('es-EC',{maximumSignificantDigits:14}):String(v);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const anon=s=>$('#anonimo').checked?String(s).replace(/referencia|referencia|referencia|Planta\s*[1-5]/gi,'planta de referencia'):String(s);
export async function iniciarSombra(){
 const datos=await (await fetch('./assets/sombra-rg003.json')).json();let serie=datos.series[0],indice=0,timer=null;
 $('#sombra-serie').innerHTML=datos.series.map(s=>`<option value="${s.id}">${esc(s.titulo)}</option>`).join('');
 $('#sombra-origen').textContent=datos.modo+' · Libro SHA-256 '+datos.sha256_libro+'. '+datos.faltantes;
 function seleccionar(id,i=0){serie=datos.series.find(s=>s.id===id);indice=Math.max(0,Math.min(i,serie.filas.length-1));$('#sombra-serie').value=id;dibujar();}
 function dibujar(){
  const r=serie.filas[indice];$('#sombra-posicion').max=serie.filas.length-1;$('#sombra-posicion').value=indice;
  $('#sombra-etiqueta').textContent=anon(serie.titulo)+' · '+r.etiqueta+' · '+(indice+1)+'/'+serie.filas.length;
  const etiquetas={modelo:'Modelo',medido:'Medido',diferencia:'Modelo − medido',error_pct:'Diferencia · %'};
  $('#sombra-comparacion').innerHTML=`<table><thead><tr><th>Magnitud</th><th>Modelo</th><th>Medido</th><th>Modelo − medido</th><th>Diferencia · %</th></tr></thead><tbody>${r.comparaciones.map((c,j)=>`<tr data-comparacion="${j}"><td>${esc(c.nombre)} · ${esc(c.unidad)}</td>${['modelo','medido','diferencia','error_pct'].map(k=>`<td data-magnitud="${k}" data-etiqueta="${etiquetas[k]}">${esc(fmt(c[k]))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const banderas=Object.entries(r.original).filter(([k])=>/bandera|valido|fuera|tipo|estado|no_estacionario/.test(k));
  const nombres={banderas:'Avisos de la fuente',valido_energia:'Válido para ajuste energético',Q_fuera_envolvente:'Caudal fuera de envolvente',no_estacionario:'Sin estado estacionario',t2_fuera_de_rango:'Balance de dos estados: horas fuera de [0,24]',tipo:'Tipo de estado',estado_mas_cercano:'Estado más cercano'};
  $('#sombra-banderas').textContent='Banderas conservadas: '+(banderas.length?banderas.map(([k,v])=>anon(nombres[k]||k)+': '+(typeof v==='boolean'?(v?'Sí':'No'):fmt(v))).join(' · '):'sin banderas en esta hoja');
  $('#sombra-original').innerHTML=`<table><thead><tr><th>Campo de la corrida</th><th>Valor original</th></tr></thead><tbody>${serie.campos.map(k=>`<tr><th>${esc(anon(k))}</th><td>${esc(anon(fmt(r.original[k])))}</td></tr>`).join('')}</tbody></table>`;
  $('#sombra-historial').innerHTML=`<table><thead><tr><th>Periodo</th><th>Modelo</th><th>Medido</th><th>Diferencia</th><th>% registrado / definido</th></tr></thead><tbody>${serie.filas.map((f,i)=>{const c=f.comparaciones[0];return `<tr data-periodo="${i}"${i===indice?' aria-current="true"':''}><th><button data-indice="${i}">${esc(f.etiqueta)}</button></th>${['modelo','medido','diferencia','error_pct'].map(k=>`<td>${esc(fmt(c[k]))}</td>`).join('')}</tr>`;}).join('')}</tbody></table>`;
  $('#sombra-historial').querySelectorAll('button').forEach(b=>b.onclick=()=>{indice=Number(b.dataset.indice);dibujar();});
 }
 $('#sombra-serie').onchange=()=>seleccionar($('#sombra-serie').value);
 $('#sombra-posicion').oninput=()=>{indice=Number($('#sombra-posicion').value);dibujar();};
 $('#sombra-anterior').onclick=()=>{indice=Math.max(0,indice-1);dibujar();};$('#sombra-siguiente').onclick=()=>{indice=Math.min(serie.filas.length-1,indice+1);dibujar();};
 $('#sombra-reproducir').onclick=()=>{if(timer){clearInterval(timer);timer=null;$('#sombra-reproducir').textContent='Reproducir';}else{$('#sombra-reproducir').textContent='Pausar';timer=setInterval(()=>{indice=(indice+1)%serie.filas.length;dibujar();},1200);}};
 $('#anonimo').addEventListener('change',dibujar);
 $('#modo').onchange=()=>{$('#simulador').hidden=$('#modo').value!=='simulador';$('#sombra').hidden=$('#modo').value!=='sombra';if($('#modo').value==='simulador'&&timer)$('#sombra-reproducir').click();};
 dibujar();window.sombraGemelo={seleccionar,datos,get actual(){return {serie:serie.id,indice,fila:serie.filas[indice]};}};
}
