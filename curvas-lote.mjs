// Muestreo y presentación de las salidas del worker Python.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:3}).format(n).replace(/[\u202f\u00a0]/g,' ');
const tick=n=>Math.abs(n)>=10000?n.toExponential(1).replace('.',','):fmt(n);
const label=d=>d==='rebose'?'Rebose':'Parrilla';
let referencia=null,base=null,masaActual=1000;
export async function prepararCurvas(masa=1000){
 if(!base)base=(await gemeloWeb.solicitar({curvas_lote:{tonelaje_t:1000}})).curvas_lote;
 if(!referencia||masa!==masaActual){
  referencia=structuredClone(base);const intensivas=new Set(['kWh_t','kgCO2_t','P80_um','caudal_tpd','recuperacion_Au_pct','kWh_gAu','fraccion_masa_Au','fraccion_masa_Cu','fraccion_valor_Au','fraccion_valor_Cu']);
  for(const grupo of ['caudal','tesis'])for(const row of referencia[grupo])for(const [k,v]of Object.entries(row))if(typeof v==='number'&&!intensivas.has(k))row[k]=v*masa/1000;
  masaActual=masa;
 }
 return referencia;
}
function chart(series,key,title,unit,axis,xlabel){
 const rows=series.flatMap(s=>s.rows),xmin=Math.min(...rows.map(r=>r[axis])),xmax=Math.max(...rows.map(r=>r[axis])),values=rows.map(r=>r[key]),lo=Math.min(...values),hi=Math.max(...values),pad=(hi-lo)*.08||Math.max(Math.abs(hi)*.05,.01),ymin=lo-pad,ymax=hi+pad;
 const x=v=>78+(v-xmin)/(xmax-xmin||1)*440,y=v=>210-(v-ymin)/(ymax-ymin)*160;
 return `<article class="pd-chart" data-axis="${axis}" data-key="${key}"><h3>${title} · ${unit}</h3><svg viewBox="0 0 560 280" role="img" aria-label="${title} frente a ${xlabel}"><path class="pd-eje" fill="none" d="M78 40V210H518"/>${[0,.5,1].map(f=>`<text x="68" y="${y(ymin+f*(ymax-ymin))+4}" text-anchor="end">${esc(tick(ymin+f*(ymax-ymin)))}</text>`).join('')}${[0,.5,1].map(f=>`<text x="${x(xmin+f*(xmax-xmin))}" y="233" text-anchor="${f===0?'start':f===1?'end':'middle'}">${esc(fmt(xmin+f*(xmax-xmin)))}</text>`).join('')}<text x="295" y="265" text-anchor="middle">${xlabel}</text>${series.map((s,i)=>`<g class="pd-series" data-name="${esc(s.name)}"><path class="pd-area" d="M${x(s.rows[0][axis])},210 L${s.rows.map(r=>`${x(r[axis])},${y(r[key])}`).join(' L')} L${x(s.rows.at(-1)[axis])},210 Z"/><polyline class="pd-linea" style="stroke-dasharray:${i===0?'none':`${3+i*2} ${3+i}`}" points="${s.rows.map(r=>`${x(r[axis])},${y(r[key])}`).join(' ')}"/>${s.rows.map(r=>`<circle class="pd-punto" cx="${x(r[axis])}" cy="${y(r[key])}" r="3"><title>${esc(s.name)}: ${fmt(r[axis])} ${axis==='tonelaje_t'?'t':'t/d'}; ${fmt(r[key])} ${unit}</title></circle>`).join('')}</g>`).join('')}</svg><ul class="pd-chart-legend">${series.map((s,i)=>`<li><span aria-hidden="true" style="border-top-style:${i?'dashed':'solid'}"></span>${esc(s.name)}</li>`).join('')}</ul></article>`;
}
function table(rows,axis){const cols=axis==='tonelaje_t'?[['tonelaje_t','Lote · t'],['energia_kWh','Energía · kWh'],['CO2_total_kg','CO₂ · kg'],['Au_g','Oro · g']]:[['caudal_tpd','Caudal · t/d operado'],['kWh_t','Energía · kWh/t'],['P80_um','P80 · µm'],['kWh_gAu','Energía por oro · kWh/g']];return `<div class="pd-scroll"><table><thead><tr><th>Serie</th>${cols.map(([,n])=>`<th>${n}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><th>${esc(r.serie)}</th>${cols.map(([k])=>`<td data-key="${k}" data-value="${r[k]}">${fmt(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
export function dibujarCurvas(guardados=[],modo='preparados'){
 if(!referencia)return;const descargas=['rebose','parrilla_nivel_bajo_humeda'];
 const make=axis=>[...descargas.map(d=>({name:`Referencia · ${label(d)}`,rows:referencia[axis].filter(r=>r.descarga===d)})),...(modo==='nuevos'?guardados.map(s=>({name:s.nombre,rows:s.curvas[axis].filter(r=>r.descarga===s.resumen.descarga)})):[])];
 const a=make('tonelaje'),b=make('caudal');
 document.querySelector('#pd-curvas').innerHTML=`<h3 class="pd-span">Frente al tonelaje del lote</h3>${[['energia_kWh','Energía','kWh'],['CO2_total_kg','Emisiones','kg CO₂'],['Au_g','Oro recuperado','g']].map(([k,n,u])=>chart(a,k,n,u,'tonelaje_t','Tonelaje del lote · t')).join('')}<p class="pd-span">Escala lineal de 1 a 26 000 t. Son rectas por construcción: las magnitudes extensivas se escalan por la masa del lote, con condiciones operativas constantes.</p><div class="pd-span">${table(a.flatMap(s=>s.rows.map(r=>({...r,serie:s.name}))),'tonelaje_t')}</div><h3 class="pd-span">Frente al caudal operativo</h3>${[['kWh_t','Energía específica','kWh/t'],['P80_um','Tamaño del producto','µm'],['kWh_gAu','Energía por gramo de oro','kWh/g']].map(([k,n,u])=>chart(b,k,n,u,'caudal_tpd','Caudal · t/día operado')).join('')}<p class="pd-span">Escala lineal entre los extremos medidos: 69,576–142,191 t/día operado. Cada punto se evalúa en el modelo. La recuperación de oro no depende del caudal en el modelo de Stewart adoptado, sin efecto del P80; la energía por gramo sí cambia.</p><div class="pd-span">${table(b.flatMap(s=>s.rows.map(r=>({...r,serie:s.name}))),'caudal_tpd')}</div>`;
 document.querySelector('#pd-tabla').innerHTML=`<h3>Escenarios de la tesis E0–E4 · ${fmt(masaActual)} t</h3><p>Referencia calculada; selección de escenarios de solo lectura.</p>${table(referencia.tesis.map(r=>({...r,serie:`${r.variacion} · ${label(r.descarga)}`})),'tonelaje_t')}`;
 document.querySelector('#pd-leyenda').textContent=modo==='preparados'?'Series de referencia y escenarios E0–E4.':'Referencia y escenarios guardados. Los perfiles coincidentes se superponen.';
 const list=document.querySelector('#pd-guardados');if(list)list.innerHTML=guardados.map((s,i)=>`<li>${esc(s.nombre)} · ${fmt(s.resumen.tonelaje_t)} t · ${label(s.resumen.descarga)} <button type="button" data-borrar="${i}" aria-label="Borrar ${esc(s.nombre)}">Borrar</button></li>`).join('');
}
export function obtenerCurvas(){return structuredClone(referencia);}

