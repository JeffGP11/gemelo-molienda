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
const exacto=n=>new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n).replace(/[\u202f\u00a0]/g,' ');
const number=(n,u)=>`<span class="pd-num" data-exacto="${n}">${exacto(n)} ${u}</span>`;
function table(rows){const cols=[['energia_kWh','Energía','kWh'],['kWh_t','Energía específica','kWh/t'],['tiempo_dias','Tiempo','días'],['Au_g','Oro','g'],['Cu_fino_t','Cobre fino','t'],['CO2_total_kg','CO₂','kg']];return `<div class="pd-scroll"><table id="pd-lotes-preparados"><thead><tr><th>Lote · t</th><th>Descarga</th>${cols.map(([,n,u])=>`<th>${n} · ${u}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr data-descarga="${r.descarga}" data-masa="${r.tonelaje_t}"><td data-key="tonelaje_t" data-value="${r.tonelaje_t}">${fmt(r.tonelaje_t)} t</td><th>${label(r.descarga)}</th>${cols.map(([k,,u])=>`<td data-key="${k}" data-value="${r[k]}">${k==='tonelaje_t'?fmt(r[k])+' t':number(r[k],u)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
const UNIDADES=[['energia_kWh','Energía total','kWh/t','kWh'],['molino','Energía del molino','kWh/t','kWh'],['CO2','CO₂','kg CO₂/t','kg CO₂'],['Au_g','Oro','g/t','g'],['Cu_kg','Cobre fino','kg/t','kg'],['conc_kg','Concentrado','kg/t','kg'],['glp_kg','GLP','kg/t','kg'],['P80','P80','µm',null],['tph','Caudal','t/h',null]];
// Valores por tonelada tomados de la fila de 1 t del modelo; los totales del lote son ese valor por el tonelaje.
function porTonelada(rows,masa){
 const filas=['rebose','parrilla_nivel_bajo_humeda'].map(d=>{const r=rows.find(x=>x.descarga===d&&x.tonelaje_t===1);return {descarga:d,energia_kWh:r.kWh_t,molino:r.energia_molino_kWh,CO2:r.kgCO2_t,Au_g:r.Au_g,Cu_kg:r.Cu_fino_t*1000,conc_kg:r.concentrado_t*1000,glp_kg:r.GLP_kg/r.tonelaje_t,P80:r.P80_um,tph:r.tonelaje_t/r.tiempo_h};});
 const celda=(f,[k,,u,total],lote)=>lote?(total?number(f[k]*masa,total):'<span aria-label="no se multiplica por el tonelaje">—</span>'):number(f[k],u);
 const tr=(f,lote)=>`<tr data-descarga="${f.descarga}" data-tipo="${lote?'lote':'unitario'}"><th>${label(f.descarga)} · ${lote?'lote actual '+fmt(masa)+' t':'por tonelada'}</th>${UNIDADES.map(c=>`<td data-key="${c[0]}" data-value="${lote&&c[3]?f[c[0]]*masa:f[c[0]]}">${celda(f,c,lote)}</td>`).join('')}</tr>`;
 return `<h3 id="pd-por-tonelada-titulo" class="pd-span">Valores por tonelada</h3><p class="pd-span">Rebose y parrilla, calculados por el modelo. Las filas de lote actual multiplican el valor por tonelada por el tonelaje del lote (${fmt(masa)} t); P80 y caudal no se multiplican.</p><div class="pd-scroll pd-span"><table id="pd-por-tonelada"><thead><tr><th>Descarga</th>${UNIDADES.map(([,n,u])=>`<th>${n} · ${u}</th>`).join('')}</tr></thead><tbody>${filas.map(f=>tr(f,false)).join('')}${filas.map(f=>tr(f,true)).join('')}</tbody></table></div>`;
}
export function dibujarCurvas(guardados=[],modo='preparados',actual=null){
 if(!referencia)return;const masa=actual?.tonelaje_t??masaActual;
 document.querySelector('#pd-curvas').innerHTML=porTonelada(referencia.tonelaje,masa)+dibujarSensibilidades(referencia.tonelaje,actual);
 document.querySelector('#pd-tabla').innerHTML='<h3>Lotes preparados por descarga</h3>'+table(referencia.tonelaje);
 document.querySelector('#pd-leyenda').textContent=modo==='preparados'?'Siete lotes y dos tipos de descarga · 14 resultados calculados de solo lectura.':'Referencia y escenarios guardados (lista debajo).';
 const list=document.querySelector('#pd-guardados');if(list)list.innerHTML=guardados.map((s,i)=>`<li>${esc(s.nombre)} · ${fmt(s.resumen.tonelaje_t)} t · ${label(s.resumen.descarga)} <button type="button" data-borrar="${i}" aria-label="Borrar ${esc(s.nombre)}">Borrar</button></li>`).join('');
}
export function obtenerCurvas(){return structuredClone(referencia);}



export {obtenerSensibilidad};
