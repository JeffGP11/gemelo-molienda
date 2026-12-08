// Sensibilidades del solver existente: no hay ajuste ni interpolación de resultados físicos.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n).replace(/[\u202f\u00a0]/g,' ');
const nombre=d=>d==='rebose'?'Rebose':'Parrilla';
let datos=null;
export async function prepararSensibilidad(){
 if(datos)return datos;
 const a=await(await fetch('./assets/modelo.json')).json(),c=JSON.parse(a.fuentes['config/escenarios_tesis.json']),min=c.minimo.Q_tpd,max=c.maximo.Q_tpd,base=c.Q_base_tpd;
 const caudales=[...new Set([...Array.from({length:15},(_,i)=>min+(max-min)*i/14),base])].sort((a,b)=>a-b),puntos=[];
 for(const descarga of ['rebose','parrilla_nivel_bajo_humeda'])for(const caudal_tpd of caudales){const r=(await gemeloWeb.solicitar({escenario_lote:{tonelaje_t:1000,descarga,variacion:'E0',caudal_tpd}})).escenario_lote;puntos.push({...r,caudal_solicitado_tpd:caudal_tpd,medido:[min,base,max].includes(caudal_tpd)});}
 datos={min,max,base,puntos,ocupacion:JSON.parse(a.fuentes['config/contexto.json']||a.fuentes['config/contexto.json']).configuracion_calibrada.ocupabilidad};return datos;
}
function grafico(series,key,title,unit,axis,xtitle,{difference=false,actual=null}={}){
 const rows=series.flatMap(s=>s.rows),xs=rows.map(r=>r[axis]),ys=rows.map(r=>r[key]),xmin=Math.min(...xs),xmax=Math.max(...xs),lo=Math.min(...ys),hi=Math.max(...ys),pad=(hi-lo)*.08||Math.abs(hi)*.02||.01,ymin=Math.max(lo*.9,lo-pad),ymax=hi+pad;
 const mobile=innerWidth<=650,W=mobile?420:560,left=mobile?110:110,right=W-35,x=v=>left+(v-xmin)/(xmax-xmin||1)*(right-left),y=v=>240-(v-ymin)/(ymax-ymin)*190;
 const ticks=difference?[1,5000,10000,26000]:[datos.min,datos.base,datos.max];
 const description=(s,r)=>`${fmt(r[axis])} ${difference?'t':'t/día operado'} · ${s.name}: ${fmt(r[key])} ${unit}${difference?' · +'+fmt(r.porcentaje)+' %':''}`;
 return `<article class="pd-chart ${difference?'pd-diferencia':'pd-sensibilidad'}" data-key="${key}" data-scale="linear" data-ymin="${ymin}" data-ymax="${ymax}"><h3>${title} · ${unit}</h3><svg viewBox="0 0 ${W} 315" style="--pd-tick-size:${mobile?18:15}px" role="img" aria-label="${title}; ejes lineales ajustados al rango"><path class="pd-eje" fill="none" d="M${left} 35V240H${right}"/>${[0,.5,1].map(f=>`<path d="M${left} ${y(ymin+f*(ymax-ymin))}H${right}" stroke="#E9F1FA"/><text x="${left-10}" y="${y(ymin+f*(ymax-ymin))+5}" text-anchor="end">${fmt(ymin+f*(ymax-ymin))}</text>`).join('')}${ticks.map((v,i)=>`<text x="${x(v)}" y="269" text-anchor="${i===0?'start':i===ticks.length-1?'end':'middle'}">${difference?new Intl.NumberFormat('fr-FR').format(v).replace(/[\u202f\u00a0]/g,' '):fmt(v)}</text>`).join('')}<text x="${(left+right)/2}" y="305" text-anchor="middle">${xtitle}</text>${!difference?`<path d="M${x(datos.base)} 35V240" stroke="#123047" stroke-dasharray="2 4"/>`:''}${series.map(s=>`<g><polyline class="pd-linea" style="stroke-dasharray:${s.descarga==='rebose'?'none':'7 5'}" points="${s.rows.map(r=>x(r[axis])+','+y(r[key])).join(' ')}"/>${s.rows.map(r=>{const marked=difference||r.medido,px=x(r[axis]),py=y(r[key]),current=difference&&r.tonelaje_t===actual?.tonelaje_t;return `<g class="pd-${difference?'delta':'caudal'}-punto${marked?' pd-caudal-marcado':''}" data-x="${r[axis]}" data-value="${r[key]}" data-descarga="${s.descarga}" tabindex="0" role="img" aria-label="${esc(description(s,r))}"><title>${esc(description(s,r))}</title>${current?`<circle cx="${px}" cy="${py}" r="10" fill="#E9F1FA" stroke="#123047" stroke-width="2"/>`:''}${s.descarga==='rebose'?`<circle cx="${px}" cy="${py}" r="${marked?6:2}" fill="#00ABE4" stroke="#123047"/>`:`<rect x="${px-(marked?3:2)}" y="${py-(marked?3:2)}" width="${marked?6:4}" height="${marked?6:4}" fill="#FFFFFF" stroke="#123047"/>`}</g>`;}).join('')}</g>`).join('')}</svg><p>${difference?'Diferencia calculada = parrilla − rebose.':'Rebose: línea continua y círculos. Parrilla: discontinua y cuadrados. Línea vertical: caso base.'}</p><ul class="pd-etiquetas-puntos">${series.flatMap(s=>s.rows.filter(r=>difference||r.medido).map(r=>`<li>${esc(description(s,r))}</li>`)).join('')}</ul></article>`;
}
// Comparación por tonelada: cada panel con su propia escala desde cero; solo salidas del modelo (fila de 1 t).
const sg=n=>(n>0?'+':n<0?'-':'')+fmt(Math.abs(n))+' %';
function comparacion(tonelajes){
 const r=tonelajes.find(x=>x.descarga==='rebose'&&x.tonelaje_t===1),p=tonelajes.find(x=>x.descarga!=='rebose'&&x.tonelaje_t===1);
 const mobile=innerWidth<=650;
 const paneles=[['energia_molino_kWh','Energía del molino','kWh/t'],['kWh_t','Energía total','kWh/t'],['kgCO2_t','CO₂ total','kg CO₂/t'],['P80_um','Tamaño P80','µm']].map(([k,t,u])=>{
  const pct=(p[k]/r[k]-1)*100,ymax=Math.max(r[k],p[k])*1.3,h=v=>v/ymax*150,bars=[['rebose',r[k],60,'#00ABE4','Rebose'],['parrilla',p[k],170,'#123047','Parrilla']];
  const barra=([d,v,x,c,n])=>{
   const top=215-h(v),etiquetaPct=d==='parrilla'?`<text class="pd-comp-pct" data-pct="${pct}" x="${x+40}" y="${top-27}" text-anchor="middle" font-weight="700">${sg(pct)}</text>`:'';
   return `<g class="pd-comp-barra" data-descarga="${d}" data-value="${v}" tabindex="0" role="img" aria-label="${n}: ${fmt(v)} ${u}${d==='parrilla'?' ('+sg(pct)+' frente a rebose)':''}"><title>${n}: ${fmt(v)} ${u}</title><rect x="${x}" y="${top}" width="80" height="${h(v)}" fill="${c}" stroke="#123047" stroke-width="2"/><text x="${x+40}" y="${top-8}" text-anchor="middle" font-weight="700">${fmt(v)}</text>${etiquetaPct}<text x="${x+40}" y="238" text-anchor="middle">${n}</text></g>`;
  };
  return `<article class="pd-chart pd-comparacion" data-key="${k}" data-scale="linear-cero" data-pct="${pct}"><h3>${t} · ${u}</h3><svg viewBox="0 0 300 250" style="--pd-tick-size:15px" role="img" aria-label="${t}: rebose ${fmt(r[k])} ${u}, parrilla ${fmt(p[k])} ${u}, cambio ${sg(pct)}; escala desde cero"><path class="pd-eje" fill="none" d="M40 25V215H290"/><text x="34" y="220" text-anchor="end">0</text>${bars.map(barra).join('')}</svg></article>`;
 }).join('');
 const rest=[r,p].map(x=>x.kWh_t-x.energia_molino_kWh),igual=Math.abs(rest[1]-rest[0])<=1e-9*Math.abs(rest[0]),tot=Math.max(r.kWh_t,p.kWh_t),W=mobile?420:560,L=95,sc=(W-L-15)/tot;
 const fila=[['Rebose',r,rest[0],40],['Parrilla',p,rest[1],115]].map(([n,x,q,y])=>{
  const wm=x.energia_molino_kWh*sc,wq=q*sc;
  return `<g class="pd-pila" data-descarga="${n.toLowerCase()}"><text x="${L-8}" y="${y+31}" text-anchor="end">${n}</text><text x="${L}" y="${y-9}">Total ${fmt(x.kWh_t)} kWh/t</text><g class="pd-pila-segmento" data-segmento="molino" data-value="${x.energia_molino_kWh}" tabindex="0" role="img" aria-label="${n}, molino: ${fmt(x.energia_molino_kWh)} kWh/t"><title>${n}, molino: ${fmt(x.energia_molino_kWh)} kWh/t</title><rect x="${L}" y="${y}" width="${wm}" height="44" fill="#00ABE4" stroke="#123047" stroke-width="2"/><text x="${L+wm/2}" y="${y+28}" text-anchor="middle" font-weight="700">${fmt(x.energia_molino_kWh)}</text></g><g class="pd-pila-segmento" data-segmento="resto" data-value="${q}" tabindex="0" role="img" aria-label="${n}, resto de la planta: ${fmt(q)} kWh/t"><title>${n}, resto de la planta: ${fmt(q)} kWh/t</title><rect x="${L+wm}" y="${y}" width="${wq}" height="44" fill="#E9F1FA" stroke="#123047" stroke-width="2"/><text x="${L+wm+wq/2}" y="${y+28}" text-anchor="middle" font-weight="700">${fmt(q)}</text></g></g>`;
 }).join('');
 const dm=sg((p.energia_molino_kWh/r.energia_molino_kWh-1)*100),dt=sg((p.kWh_t/r.kWh_t-1)*100);
 const explica=igual?`El resto de la planta (energía total menos molino) es ${fmt(rest[0])} kWh/t en ambas descargas. El molino sube ${dm} con parrilla, pero la energía total solo ${dt}, porque ese resto no cambia.`:`Resto de la planta (energía total menos molino): ${fmt(rest[0])} kWh/t con rebose y ${fmt(rest[1])} kWh/t con parrilla. El molino cambia ${dm} y la energía total ${dt}.`;
 const pila=`<article class="pd-chart pd-comparacion pd-span pd-composicion" data-scale="linear-cero" data-igual="${igual}"><h3>Composición de la energía por tonelada · kWh/t</h3><svg viewBox="0 0 ${W} 215" style="--pd-tick-size:${mobile?18:15}px" role="img" aria-label="Energía total por tonelada separada en molino y resto de la planta, para rebose y parrilla">${fila}<rect x="${L}" y="180" width="14" height="14" fill="#00ABE4" stroke="#123047"/><text x="${L+20}" y="193">Molino</text><rect x="${L+(mobile?100:110)}" y="180" width="14" height="14" fill="#E9F1FA" stroke="#123047"/><text x="${L+(mobile?120:130)}" y="193">Resto de la planta</text></svg><p>${explica}</p></article>`;
 return `<p class="pd-span">Valores por tonelada calculados por el modelo. El porcentaje es el cambio de parrilla respecto de rebose. Cada panel tiene su propia escala, que parte de cero. Estos valores no dependen del tonelaje del lote.</p>${paneles}${pila}`;
}
export function dibujarSensibilidades(tonelajes,actual){
 if(!datos)return '';
 const a=comparacion(tonelajes);
 const series=['rebose','parrilla_nivel_bajo_humeda'].map(d=>({name:nombre(d),descarga:d,rows:datos.puntos.filter(r=>r.descarga===d)}));
 const b=[['kWh_t','Energía específica','kWh/t'],['kgCO2_t','Emisiones específicas','kg CO₂/t'],['P80_um','Tamaño P80','µm']].map(([key,title,unit])=>grafico(series,key,title,unit,'caudal_tpd','Caudal · t/día operado')).join('');
 return `<h3 id="pd-diferencias-titulo" class="pd-span">A. Comparación de descargas por tonelada</h3>${a}<h3 id="pd-caudal-titulo" class="pd-span">B. Magnitudes por tonelada frente al caudal</h3>${b}<p class="pd-span">El caudal es una sensibilidad calculada, con los demás parámetros del caso base. Cada punto es una corrida del modelo. No hay medición de P80 de planta. Las tres marcas de caudal proceden de datos medidos; las magnitudes representadas son calculadas.</p>`;
}
export function obtenerSensibilidad(){return structuredClone(datos);}
