// Muestreo y presentaciÃ³n de las salidas del worker Python.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:3}).format(n).replace(/[\u202f\u00a0]/g,' ');
const tick=n=>Math.abs(n)>=10000?n.toExponential(1).replace('.',','):fmt(n);
const label=d=>d==='rebose'?'Rebose':'Parrilla';
let referencia=null,base=null,masaActual=1000;
export async function prepararCurvas(masa=1000){
 if(!base){base={tonelaje:[]};for(const descarga of ['rebose','parrilla_nivel_bajo_humeda'])for(const tonelaje_t of [1,100,500,1000,5000,10000,26000]){const r=(await gemeloWeb.solicitar({escenario_lote:{tonelaje_t,descarga,variacion:'E0'}})).escenario_lote;base.tonelaje.push({...r,tiempo_dias:r.tiempo_h/24});}}
 referencia=structuredClone(base);masaActual=masa;return referencia;
}
// Barras lineales desde cero: cada escenario conserva su valor y su tonelaje legibles.
function chart(series,key,title,unit,axis,xlabel,actual){
 const rows=series.flatMap((s,i)=>s.rows.map(r=>({...r,nombre:s.name,indice:i}))),max=Math.max(...rows.map(r=>r[key]))||1,h=rows.length*54+70;
 return `<article class="pd-chart" data-axis="${axis}" data-key="${key}"><h3>${title} Â· ${unit}</h3><div class="pd-chart-scroll"><svg viewBox="0 0 560 ${h}" role="img" aria-label="${title}: barras lineales desde cero por tonelaje y descarga"><defs><pattern id="rayas-${key}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L8 0" stroke="#123047" stroke-width="2"/></pattern></defs>${rows.map((r,i)=>{const y=24+i*54,on=r.tonelaje_t===actual?.tonelaje_t&&r.descarga===actual?.descarga,w=r[key]/max*490;return `<g class="pd-barra${on?' pd-actual':''}" data-masa="${r.tonelaje_t}" data-descarga="${r.descarga}" data-value="${r[key]}">${on?`<rect x="2" y="${y-19}" width="550" height="53" rx="4" fill="#E9F1FA" stroke="#123047" stroke-width="2"/>`:''}<text x="12" y="${y}">${esc(fmt(r.tonelaje_t))} t Â· ${esc(r.nombre)}${on?' Â· lote actual':''}: ${exacto(r[key])} ${unit}</text><rect x="12" y="${y+8}" width="${w}" height="16" fill="#00ABE4" stroke="#123047" stroke-dasharray="${r.descarga!=='rebose'?'4 3':'none'}"/>${r.descarga!=='rebose'?`<rect x="12" y="${y+8}" width="${w}" height="16" fill="url(#rayas-${key})"/>`:''}</g>`;}).join('')}<path class="pd-eje" d="M12 ${h-27}H502"/><text x="12" y="${h-7}">0</text><text x="502" y="${h-7}" text-anchor="end">${exacto(max)} ${unit}</text></svg></div><p class="pd-chart-legend">Rebose: barra lisa. Parrilla: barra rayada y borde discontinuo.</p></article>`;
}
const exacto=n=>new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n).replace(/[\u202f\u00a0]/g,' ');
const number=(n,u)=>`<span class="pd-num" data-exacto="${n}">${exacto(n)} ${u}</span>`;
function table(rows){const cols=[['energia_kWh','EnergÃ­a','kWh'],['kWh_t','EnergÃ­a especÃ­fica','kWh/t'],['tiempo_dias','Tiempo','dÃ­as'],['Au_g','Oro','g'],['Cu_fino_t','Cobre fino','t'],['CO2_total_kg','COâ‚‚','kg']];return `<div class="pd-scroll"><table id="pd-lotes-preparados"><thead><tr><th>Lote Â· t</th><th>Descarga</th>${cols.map(([,n,u])=>`<th>${n} Â· ${u}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr data-descarga="${r.descarga}" data-masa="${r.tonelaje_t}"><td data-key="tonelaje_t" data-value="${r.tonelaje_t}">${fmt(r.tonelaje_t)} t</td><th>${label(r.descarga)}</th>${cols.map(([k,,u])=>`<td data-key="${k}" data-value="${r[k]}">${k==='tonelaje_t'?fmt(r[k])+' t':number(r[k],u)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
export function dibujarCurvas(guardados=[],modo='preparados',actual=null){
 if(!referencia)return;const series=['rebose','parrilla_nivel_bajo_humeda'].map(d=>({name:label(d),rows:referencia.tonelaje.filter(r=>r.descarga===d)}));
 if(actual&&!series.some(s=>s.rows.some(r=>r.tonelaje_t===actual.tonelaje_t&&r.descarga===actual.descarga))){const grupo=series.find(s=>s.rows[0].descarga===actual.descarga);grupo.rows.push({tonelaje_t:actual.tonelaje_t,descarga:actual.descarga,energia_kWh:actual.energia_kWh,kWh_t:actual.kWh_t,CO2_total_kg:actual.CO2_total_kg,Au_g:actual.oro_g,Cu_fino_t:actual.cobre_kg/1000,tiempo_dias:actual.dias});grupo.rows.sort((a,b)=>a.tonelaje_t-b.tonelaje_t);}
 if(modo==='nuevos')for(const s of guardados)series.push({name:s.nombre,rows:s.curvas.tonelaje.filter(r=>r.descarga===s.resumen.descarga)});
 document.querySelector('#pd-curvas').innerHTML=`<h3 class="pd-span">Resultados frente al tonelaje del lote</h3>${[['energia_kWh','EnergÃ­a','kWh'],['CO2_total_kg','Emisiones','kg COâ‚‚'],['Au_g','Oro recuperado','g'],['Cu_fino_t','Cobre fino','t'],['tiempo_dias','Tiempo de procesamiento','dÃ­as'],['kWh_t','EnergÃ­a especÃ­fica','kWh/t']].map(([k,n,u])=>chart(series,k,n,u,'tonelaje_t','Tonelaje del lote Â· t',actual)).join('')}<p class="pd-span">Barras con escala lineal desde cero y etiquetas de tonelaje y magnitud para cada escenario. El lote actual se resalta con un recuadro. Las magnitudes extensivas son proporcionales al lote por construcciÃ³n. La energÃ­a especÃ­fica es constante para cada descarga. Tiempo en dÃ­as de 24 horas, con la capacidad diaria calculada.</p>`;
 document.querySelector('#pd-tabla').innerHTML='<h3>Lotes preparados por descarga</h3>'+table(referencia.tonelaje);
 document.querySelector('#pd-leyenda').textContent=modo==='preparados'?'Siete lotes y dos tipos de descarga Â· 14 resultados calculados de solo lectura.':'Referencia y escenarios guardados. Los perfiles coincidentes se superponen.';
 const list=document.querySelector('#pd-guardados');if(list)list.innerHTML=guardados.map((s,i)=>`<li>${esc(s.nombre)} Â· ${fmt(s.resumen.tonelaje_t)} t Â· ${label(s.resumen.descarga)} <button type="button" data-borrar="${i}" aria-label="Borrar ${esc(s.nombre)}">Borrar</button></li>`).join('');
}
export function obtenerCurvas(){return structuredClone(referencia);}


