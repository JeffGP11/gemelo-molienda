// Presentacion de la serie mensual real anonimizada (corrida RG-003). No calcula nada del proceso: solo dibuja cifras ya generadas.
const $=s=>document.querySelector(s),fmt=n=>Number.isFinite(n)?n.toLocaleString('es-EC',{maximumFractionDigits:2}):'sin dato';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COL={modelo:'#116d68',medido:'#bd8c30',barra:'#33887c'};
function grafico(el,{titulo,unidad,labels,series,nota}){
 const W=540,H=250,x0=58,x1=520,y0=24,y1=196,vals=series.flatMap(s=>s.v).filter(Number.isFinite),max=Math.max(1e-9,...vals)*1.08,n=labels.length;
 const x=i=>x0+(x1-x0)*(n===1?.5:i/(n-1)),y=v=>y1-(y1-y0)*v/max,ancho=(x1-x0)/n*.62;
 const ticks=[0,.25,.5,.75,1].map(f=>f*max);
 let g=ticks.map(t=>`<line x1="${x0}" x2="${x1}" y1="${y(t)}" y2="${y(t)}" stroke="#e1e8e5"/><text x="${x0-6}" y="${y(t)+4}" text-anchor="end">${fmt(t>=100?Math.round(t):+t.toFixed(2))}</text>`).join('');
 g+=labels.map((l,i)=>i%3===0||i===n-1?`<text x="${x(i)}" y="${y1+18}" text-anchor="middle">${l}</text>`:'').join('');
 for(const s of series){
  if(s.tipo==='barra')g+=s.v.map((v,i)=>Number.isFinite(v)?`<rect x="${x(i)-ancho/2}" y="${y(v)}" width="${ancho}" height="${y1-y(v)}" fill="${s.color}"><title>${labels[i]} · ${s.nombre}: ${fmt(v)} ${unidad}</title></rect>`:'').join('');
  else{
   const tramos=[];let t=[];s.v.forEach((v,i)=>{if(Number.isFinite(v))t.push(`${x(i)},${y(v)}`);else if(t.length){tramos.push(t);t=[];}});if(t.length)tramos.push(t);
   g+=tramos.map(p=>p.length>1?`<polyline points="${p.join(' ')}" fill="none" stroke="${s.color}" stroke-width="3"${s.trazo?' stroke-dasharray="7 5"':''}/>`:'').join('');
   g+=s.v.map((v,i)=>Number.isFinite(v)?`<circle cx="${x(i)}" cy="${y(v)}" r="3.4" fill="${s.color}"><title>${labels[i]} · ${s.nombre}: ${fmt(v)} ${unidad}</title></circle>`:'').join('');
  }
 }
 const leyenda=series.map(s=>`<span class="leyenda"><i style="background:${s.color}"></i>${esc(s.nombre)}</span>`).join('');
 el.innerHTML=`<h3>${esc(titulo)} <small>· ${esc(unidad)}</small></h3><div class="leyendas">${leyenda}</div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}">${g}</svg>${nota?`<p class="nota-grafico">${esc(nota)}</p>`:''}`;
}
export async function iniciarEjemplo(){
 const raiz=$('#ejemplo-real'),d=await (await fetch('./assets/ejemplo-real.json')).json(),M=d.meses,L=M.map(m=>m.etiqueta),v=k=>M.map(m=>m[k]);
 $('#ejemplo-periodo').textContent=`${d.periodo.desde} a ${d.periodo.hasta} · ${d.periodo.meses} meses · corrida ${d.corrida}`;
 $('#ejemplo-notas').innerHTML=Object.entries({Medido:d.notas.medido,Modelado:d.notas.modelado,Calculado:d.notas.calculado,Supuesto:d.notas.supuesto}).map(([k,t])=>`<li><strong>${k}.</strong> ${esc(t)}</li>`).join('');
 grafico($('#ej-toneladas'),{titulo:'Toneladas registradas por mes',unidad:'t',labels:L,series:[{nombre:'Medidas (registro)',v:v('t_total'),color:COL.barra,tipo:'barra'}]});
 grafico($('#ej-energia'),{titulo:'Energía eléctrica: medida frente a modelada',unidad:'kWh',labels:L,series:[{nombre:'Medida',v:v('elec_obs_kWh'),color:COL.medido,trazo:true},{nombre:'Modelada',v:v('elec_mod_kWh'),color:COL.modelo}]});
 grafico($('#ej-kwht'),{titulo:'Energía específica de la planta',unidad:'kWh/t',labels:L,series:[{nombre:'Calculada con dato medido',v:v('kWh_t_planta'),color:COL.modelo}],nota:'Electricidad medida / toneladas registradas; no intensidad modelada.'});
 grafico($('#ej-co2'),{titulo:'Emisiones de CO₂ calculadas',unidad:'kg/mes',labels:L,series:[{nombre:'Calculadas con consumos medidos',v:v('co2_total_kg'),color:COL.barra,tipo:'barra'}],nota:'Electricidad y combustibles registrados × factores de emisión del modelo; no emisiones medidas.'});
 grafico($('#ej-costo'),{titulo:'Costo de energía comprada (calculado)',unidad:'USD/mes',labels:L,series:[{nombre:'Calculado (datos mixtos)',v:v('costo_energia_USD'),color:COL.barra,tipo:'barra'}],nota:'Electricidad modelada y combustibles medidos × precios 2026 del modelo; sin cargo por demanda. No es costo contable.'});
 grafico($('#ej-p80'),{titulo:'P80 del producto modelado',unidad:'µm',labels:L,series:[{nombre:'P80 modelado',v:v('P80_um'),color:COL.modelo}],nota:'Los meses sin producción modelada quedan vacíos.'});
 const cols=[['t_total','Toneladas medidas · t'],['elec_obs_kWh','Energía medida · kWh'],['elec_mod_kWh','Energía modelada · kWh'],['kWh_t_planta','Calculado con dato medido · kWh/t'],['co2_total_kg','CO₂ calculado con consumos medidos · kg'],['costo_energia_USD','Costo calculado (datos mixtos) · USD'],['P80_um','P80 modelado · µm']];
 $('#ejemplo-tabla').innerHTML=`<thead><tr><th>Mes</th>${cols.map(c=>`<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${M.map(m=>`<tr><td>${m.etiqueta}</td>${cols.map(([k])=>`<td data-mes="${m.etiqueta}" data-campo="${k}" data-valor="${m[k]}">${fmt(m[k])}</td>`).join('')}</tr>`).join('')}</tbody>`;
 const alternar=()=>{raiz.hidden=$('#modo').value!=='simulador';};$('#modo').addEventListener('change',alternar);
 return d;
}
