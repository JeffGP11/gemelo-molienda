import {prepararSensibilidad,dibujarSensibilidades,obtenerSensibilidad} from './sensibilidades-lote.mjs';
﻿// Muestreo y presentación de las salidas del worker Python.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:3}).format(n).replace(/[\u202f\u00a0]/g,' ');
const tick=n=>Math.abs(n)>=10000?n.toExponential(1).replace('.',','):fmt(n);
const label=d=>d==='rebose'?'Rebose':'Parrilla';
let referencia=null,base=null,masaActual=1000;
export async function prepararCurvas(masa=1000){
 if(!base){base={tonelaje:[]};for(const descarga of ['rebose','parrilla_nivel_bajo_humeda'])for(const tonelaje_t of [1,100,500,1000,5000,10000,26000]){const r=(await gemeloWeb.solicitar({escenario_lote:{tonelaje_t,descarga,variacion:'E0'}})).escenario_lote;base.tonelaje.push({...r,tiempo_dias:r.tiempo_h/24});}}
 await prepararSensibilidad();referencia=structuredClone(base);masaActual=masa;return referencia;
}
// Ambos ejes logarítmicos conservan como recta la proporcionalidad entre magnitud y lote.
function chart(series,key,title,unit,axis,xlabel,actual){
 const rows=series.flatMap(s=>s.rows),xmin=1,xmax=Math.max(26000,...rows.map(r=>r[axis])),lo=Math.min(...rows.map(r=>r[key])),hi=Math.max(...rows.map(r=>r[key]));
 const ymin=10**Math.floor(Math.log10(lo)),ymax=10**(Math.floor(Math.log10(hi))+1),lx=Math.log10(xmax),ly=Math.log10(ymax/ymin);
 const mobile=innerWidth<=650,W=mobile?420:560,left=mobile?105:90,right=W-40;
 const x=v=>left+Math.log10(v)/lx*(right-left),y=v=>245-Math.log10(v/ymin)/ly*200;
 const xticks=[1,10,100,1000,10000],yticks=[];for(let e=Math.round(Math.log10(ymin));e<=Math.round(Math.log10(ymax));e++)yticks.push(10**e);
 const description=(s,r)=>s.name+': '+fmt(r[axis])+' t; '+exacto(r[key])+' '+unit;
 return `<article class="pd-chart" data-axis="${axis}" data-key="${key}" data-scale="log-log"><h3>${title} · ${unit}</h3><div class="pd-chart-scroll"><svg viewBox="0 0 ${W} 320" style="--pd-tick-size:${mobile?18:15}px" role="img" aria-label="${title} frente al tonelaje; ejes logarítmicos"><path class="pd-eje" fill="none" d="M${left} 35V245H${right}"/>${yticks.map(v=>`<path d="M${left} ${y(v)}H${right}" stroke="#E9F1FA"/><text x="${left-10}" y="${y(v)+5}" text-anchor="end">${fmt(v)}</text>`).join('')}${xticks.map(v=>`<path d="M${x(v)} 245v6" stroke="#123047"/><text x="${x(v)}" y="273" text-anchor="middle">${fmt(v)}</text>`).join('')}<text x="${(left+right)/2}" y="309" text-anchor="middle">Tonelaje del lote · t (log)</text><text x="${left}" y="22">${unit} (log)</text>${series.map(s=>`<g class="pd-series" data-name="${esc(s.name)}"><polyline class="pd-linea" style="stroke-dasharray:${s.rows[0].descarga==='rebose'?'none':'7 5'}" points="${s.rows.map(r=>x(r[axis])+','+y(r[key])).join(' ')}"/>${s.rows.map(r=>{const current=r.tonelaje_t===actual?.tonelaje_t&&r.descarga===actual?.descarga,px=x(r[axis]),py=y(r[key]),desc=description(s,r)+(current?' · lote actual':'');return `<g class="pd-punto-escenario${current?' pd-actual':''}" tabindex="0" role="img" aria-label="${esc(desc)}" data-masa="${r.tonelaje_t}" data-descarga="${r.descarga}" data-value="${r[key]}"><title>${esc(desc)}</title>${current?`<circle cx="${px}" cy="${py}" r="10" fill="#E9F1FA" stroke="#123047" stroke-width="2"/>`:''}${r.descarga==='rebose'?`<circle cx="${px}" cy="${py}" r="6" fill="#00ABE4" stroke="#123047"/>`:`<rect x="${px-3}" y="${py-3}" width="6" height="6" fill="#FFFFFF" stroke="#123047" stroke-width="2"/>`}</g>`;}).join('')}</g>`).join('')}</svg></div><p class="pd-chart-legend">Rebose: línea continua y círculos. Parrilla: línea discontinua y cuadrados. Lote actual: anillo.</p>${actual?`<p class="pd-lote-actual">Lote actual · ${fmt(actual.tonelaje_t)} t · ${label(actual.descarga)}: ${exacto(rows.find(r=>r.tonelaje_t===actual.tonelaje_t&&r.descarga===actual.descarga)[key])} ${unit}</p>`:''}<details class="pd-valores"><summary>Valores de cada punto</summary><ul>${series.flatMap(s=>s.rows.map(r=>`<li>${esc(description(s,r))}</li>`)).join('')}</ul></details></article>`;
}
const exacto=n=>new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n).replace(/[\u202f\u00a0]/g,' ');
const number=(n,u)=>`<span class="pd-num" data-exacto="${n}">${exacto(n)} ${u}</span>`;
function table(rows){const cols=[['energia_kWh','Energía','kWh'],['kWh_t','Energía específica','kWh/t'],['tiempo_dias','Tiempo','días'],['Au_g','Oro','g'],['Cu_fino_t','Cobre fino','t'],['CO2_total_kg','CO₂','kg']];return `<div class="pd-scroll"><table id="pd-lotes-preparados"><thead><tr><th>Lote · t</th><th>Descarga</th>${cols.map(([,n,u])=>`<th>${n} · ${u}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr data-descarga="${r.descarga}" data-masa="${r.tonelaje_t}"><td data-key="tonelaje_t" data-value="${r.tonelaje_t}">${fmt(r.tonelaje_t)} t</td><th>${label(r.descarga)}</th>${cols.map(([k,,u])=>`<td data-key="${k}" data-value="${r[k]}">${k==='tonelaje_t'?fmt(r[k])+' t':number(r[k],u)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
export function dibujarCurvas(guardados=[],modo='preparados',actual=null){
 if(!referencia)return;const series=['rebose','parrilla_nivel_bajo_humeda'].map(d=>({name:label(d),rows:referencia.tonelaje.filter(r=>r.descarga===d)}));
 if(actual&&!series.some(s=>s.rows.some(r=>r.tonelaje_t===actual.tonelaje_t&&r.descarga===actual.descarga))){const grupo=series.find(s=>s.rows[0].descarga===actual.descarga);grupo.rows.push({tonelaje_t:actual.tonelaje_t,descarga:actual.descarga,energia_kWh:actual.energia_kWh,kWh_t:actual.kWh_t,CO2_total_kg:actual.CO2_total_kg,Au_g:actual.oro_g,Cu_fino_t:actual.cobre_kg/1000,tiempo_dias:actual.dias});grupo.rows.sort((a,b)=>a.tonelaje_t-b.tonelaje_t);}
 if(modo==='nuevos')for(const s of guardados)series.push({name:s.nombre,rows:s.curvas.tonelaje.filter(r=>r.descarga===s.resumen.descarga)});
 document.querySelector('#pd-curvas').innerHTML=`<h3 class="pd-span">Resultados frente al tonelaje del lote</h3>${[['energia_kWh','Energía','kWh'],['CO2_total_kg','Emisiones','kg CO₂'],['Au_g','Oro recuperado','g'],['Cu_fino_t','Cobre fino','t'],['tiempo_dias','Tiempo de procesamiento','días'],['kWh_t','Energía específica','kWh/t']].map(([k,n,u])=>chart(series,k,n,u,'tonelaje_t','Tonelaje del lote · t',actual)).join('')}<p class="pd-span">Curvas con ambos ejes logarítmicos: la proporcionalidad se ve como una recta. Cada punto ofrece su valor con dos decimales al pasar el cursor, y en la lista accesible y la tabla. El lote actual se resalta con un anillo. Las magnitudes extensivas son proporcionales al lote por construcción. La energía específica es constante para cada descarga. Tiempo en días de 24 horas, con la capacidad diaria calculada.</p>`;
 document.querySelector('#pd-curvas').insertAdjacentHTML('beforeend',dibujarSensibilidades(referencia.tonelaje,actual));
 document.querySelector('#pd-tabla').innerHTML='<h3>Lotes preparados por descarga</h3>'+table(referencia.tonelaje);
 document.querySelector('#pd-leyenda').textContent=modo==='preparados'?'Siete lotes y dos tipos de descarga · 14 resultados calculados de solo lectura.':'Referencia y escenarios guardados. Los perfiles coincidentes se superponen.';
 const list=document.querySelector('#pd-guardados');if(list)list.innerHTML=guardados.map((s,i)=>`<li>${esc(s.nombre)} · ${fmt(s.resumen.tonelaje_t)} t · ${label(s.resumen.descarga)} <button type="button" data-borrar="${i}" aria-label="Borrar ${esc(s.nombre)}">Borrar</button></li>`).join('');
}
export function obtenerCurvas(){return structuredClone(referencia);}



export {obtenerSensibilidad};
