import * as THREE from 'three';
const fmt=v=>v===null||v===undefined?'no calculado':v.toLocaleString('es-EC',{maximumFractionDigits:3});
const textoRotulo=s=>String(s).replace(/\bAlimentacion\b/g,'Alimentación').replace(/\balimentacion\b/g,'alimentación').replace(/\bCiclon\b/g,'Ciclón').replace(/\bciclon\b/g,'ciclón');
const escape=s=>textoRotulo(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Escala SOLO visual: no es velocidad hidraulica ni modelo de transporte.
const ESCALA_VISUAL=.10;
const ESCALA_TAMANO=.000020,DENSIDAD_MARCADORES=64; // geometria: x20 respecto a micrometros reales
export function crearProceso(scene,camera,host){
 const group=new THREE.Group();scene.add(group);
 const layer=document.createElement('div');layer.className='rotulos-proceso';host.append(layer);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('lineas-rotulos');host.append(svg);
 const selector=document.getElementById('rotulo-enfocado');selector.onchange=()=>{selector.dataset.manual='true';};
 let data,flows=[],labels=[],vista='general',mecanismos=[],itemsActuales=[];
 const posiciones=new Float32Array(8192*3),dummy=new THREE.Object3D();
 const nube=new THREE.InstancedMesh(new THREE.SphereGeometry(.5,16,12),new THREE.MeshStandardMaterial({color:'#ffffff',flatShading:true,roughness:.9}),8192);nube.frustumCulled=false;group.add(nube);
 // Radio inscrito de las caras: controla el error de teselacion en cualquier vista.
 let radioInscrito=Infinity;const gp=nube.geometry.getAttribute('position'),gi=nube.geometry.index,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),normal=new THREE.Vector3(),borde=new THREE.Vector3();
 for(let j=0;j<gi.count;j+=3){a.fromBufferAttribute(gp,gi.getX(j));b.fromBufferAttribute(gp,gi.getX(j+1));c.fromBufferAttribute(gp,gi.getX(j+2));normal.subVectors(b,a).cross(borde.subVectors(c,a)).normalize();radioInscrito=Math.min(radioInscrito,Math.abs(a.dot(normal)));}
 // Las flechas hacen legible la direccion cuando los finos quedan subpixel.
 // No son granos y no codifican tamano ni un caudal adicional.
 const flechas=new THREE.InstancedMesh(new THREE.ConeGeometry(.025,.12,6),new THREE.MeshBasicMaterial({color:'#ffffff'}),64),eje=new THREE.Vector3(0,1,0);flechas.frustumCulled=false;group.add(flechas);
 const trazoVeta=new THREE.CatmullRomCurve3(Array.from({length:9},(_,j)=>{const x=-.32+j*.08,y=.10*Math.sin(j*.7);return new THREE.Vector3(x,y,Math.sqrt(.25-x*x-y*y)+.005);}));
 const vetas=new THREE.InstancedMesh(new THREE.TubeGeometry(trazoVeta,16,.006,4,false),new THREE.MeshBasicMaterial({color:'#d4b644'}),2048);vetas.frustumCulled=false;group.add(vetas);let cantidadVetas=0;
 let radioVeta=0;const verticesVeta=vetas.geometry.getAttribute('position');for(let j=0;j<verticesVeta.count;j++)radioVeta=Math.max(radioVeta,Math.hypot(verticesVeta.getX(j),verticesVeta.getY(j),verticesVeta.getZ(j)));
 function rotulo(id,pos,html,clase='corriente'){
  let r=labels.find(x=>x.id===id);if(!r){const el=document.createElement('div');el.className='rotulo-3d '+clase;el.dataset.rotulo=id;layer.append(el);const line=document.createElementNS('http://www.w3.org/2000/svg','line');svg.append(line);r={id,el,pos,clase,line};labels.push(r);}
  r.pos=pos;r.el.innerHTML=html;r.usado=true;return r;
 }
 const xyz=p=>new THREE.Vector3(...p);
 function ruta(c){
  const m=data.molinos.find(m=>m.id===c.destino),x=m?.id==='A'?-2.5:2,entrada=m?[x-m.L_m/2-.2,1.2,0]:[0,1,0];
  if(c.id==='fresca')return [[-7.5,1.25,0],[-5.6,1.25,0],entrada];
  if(c.id==='producto')return [[3.8,3.5,1.7],[4.8,3.5,1.7],[5.6,3.2,1.7]];
  const id=c.id.endsWith('_A')?'A':'B',mol=data.molinos.find(m=>m.id===id),a=id==='A',mx=a?-2.5:2,cx=a?-.15:4.2,cz=a?0:-.3;
  if(c.id.startsWith('descarga_ciclon')){
   if(a&&c.destino==='B')return [[cx,1.6,cz],[.3,1.5,.55],entrada];
   return [[cx,1.6,cz],[cx-.3,.55,-1.3],[entrada[0],.55,-1.3],entrada];
  }
  if(c.id.startsWith('descarga_'))return [[mx+mol.L_m/2+.2,1.2,0],[mx+mol.L_m/2+.75,1.2,0],[mx+mol.L_m/2+.48,.80,-.45],[a?-.8:3.35,1.65,-.5]];
  if(c.id.startsWith('alimentacion_'))return [[a?-.8:3.35,1.65,-.5],[cx-.4,2.2,cz-.2],[cx,2.72,cz]];
  return [[cx,2.95,cz],[cx,3.5,1.7],[3.8,3.5,1.7]];
 }
 function setFlujo(id,points,q,color,meta=null){
  const key=JSON.stringify(points);let f=flows.find(f=>f.id===id);
  if(!f){f={id,fase:0,recorrido:0};flows.push(f);}
  if(f.key!==key){f.key=key;f.curve=new THREE.CatmullRomCurve3(points.map(xyz));f.largo=f.curve.getLength();f.particulas=Math.ceil(f.largo*DENSIDAD_MARCADORES);
   if(f.pipe){group.remove(f.pipe);f.pipe.geometry.dispose();f.pipe.material.dispose();}
   if(meta){f.pipe=new THREE.Mesh(new THREE.TubeGeometry(f.curve,32,.047,6,false),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.32}));group.add(f.pipe);}
  }
  f.q=q;f.meta=meta;f.color=new THREE.Color(id==='fresca'?'#727770':color);f.usado=true;
  f.P80=meta?meta.P80_um:data.corrientes.find(c=>c.id==='alimentacion_ciclon_'+id.slice(-1))?.P80_um??null;f.diametro=f.P80===null?0:f.P80*ESCALA_TAMANO;f.emitidas??=0;
  if(meta)rotulo(id,f.curve.getPointAt(.52),`<b>${escape(meta.nombre)}</b><span data-valor="caudal_tph">${fmt(q)} t/h sólidos</span><span data-valor="P80_um">${meta.P80_um==null?'P80: no calculado':'P80 '+fmt(meta.P80_um)+' µm'}</span><span data-valor="solidos_pct">% sólidos: ${fmt(meta.solidos_pct)}</span><span data-valor="agua">agua: no calculado</span>`);
 }
 function piezas(items){
  for(const i of items){
   const {m,center,rotor}=i,R=m.D_m/2,xg=-m.L_m/2+.16;
   if(!i.mecanica){
    const mat=new THREE.MeshStandardMaterial({color:'#5c7773',roughness:.7});
    const corona=new THREE.Mesh(new THREE.TorusGeometry(R+.07,.065,6,40),mat);corona.rotation.y=Math.PI/2;corona.position.x=xg;rotor.add(corona);
    const teeth=new THREE.InstancedMesh(new THREE.BoxGeometry(.14,.12,.10),mat,24),dummy=new THREE.Object3D();
    for(let k=0;k<24;k++){const t=k*2*Math.PI/24;dummy.position.set(xg,Math.sin(t)*(R+.1),Math.cos(t)*(R+.1));dummy.rotation.x=-t;dummy.updateMatrix();teeth.setMatrixAt(k,dummy.matrix);}rotor.add(teeth);
    const motor=new THREE.Mesh(new THREE.BoxGeometry(.7,.36,.42),mat);motor.position.set(xg,-.73,1.28);center.add(motor);
    const pinon=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.25,16),mat);pinon.rotation.z=Math.PI/2;pinon.position.set(xg,-.58,.76);center.add(pinon);
    for(const signo of [-1,1]){const munon=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,.4,16),mat);munon.rotation.z=Math.PI/2;munon.position.x=signo*(m.L_m/2+.16);center.add(munon);}
    const labio=new THREE.Mesh(new THREE.TorusGeometry(.18,.03,6,20),mat);labio.rotation.y=Math.PI/2;labio.position.x=m.L_m/2+.35;center.add(labio);
    i.mecanica={pinon,ratioGeometrico:(R+.07)/.17};
   }
   const base=center.position;
   for(const [id,p,text] of [['motor',[xg,-.7,1.4],'Motor · rpm no calculado'],['pinon',[xg,-.3,.9],'Piñón esquemático'],['corona',[xg,R+.2,0],'Corona montada en brida'],['munones',[-m.L_m/2-.3,.1,0],'Muñones'],['rebalse',[m.L_m/2+.4,.1,0],'Descarga por rebalse*'],['trommel',[m.L_m/2+.75,.3,0],'Trommel con malla'],['reductor',[xg-.5,-.3,R+.48],'Reductor esquemático'],['chumaceras',[-m.L_m/2-.22,-.2,0],'Chumaceras / pedestales'],['forros',[0,-R*.6,0],'Forros de caucho (corte)']])
    rotulo('pieza_'+m.id+'_'+id,xyz(i.anclajes?.[id]||p).add(base),escape(text),'mecanica');
  }
  mecanismos=items;
 }
 function actualizar(nuevos,items,ciclones){
  data=nuevos;itemsActuales=items;labels.forEach(l=>l.usado=false);flows.forEach(f=>f.usado=false);
  for(const c of data.corrientes){const color=c.id.includes('rebose')||c.id==='producto'?'#dfb334':c.id.includes('ciclon')&&!c.id.startsWith('alimentacion')?'#a76232':'#1a9bb7';setFlujo(c.id,ruta(c),c.caudal_tph,color,c);}
  for(const c of ciclones){
   const entrada=data.corrientes.find(f=>f.id==='alimentacion_ciclon_'+c.id),rebose=data.corrientes.find(f=>f.id==='rebose_'+c.id),p=[];
   for(let j=0;j<=60;j++){const t=j/60,rad=.21*(1-.75*t);p.push([c.grupo.position.x+rad*Math.cos(t*Math.PI*6),2.77-t*1.04,c.grupo.position.z+rad*Math.sin(t*Math.PI*6)]);}
   setFlujo('giro_ciclon_'+c.id,p,entrada.caudal_tph,'#54bbd0');
   for(const [nombre,dx,y,dz] of [['Buscador de vórtice',0,3.1,0],['Apex',0,1.62,0],['Entrada tangencial',-.3,2.72,.21],['Bomba de pulpa',c.id==='A'?-.65:-.85,1.65,-.5]])rotulo('pieza_ciclon_'+c.id+'_'+nombre,xyz([c.grupo.position.x+dx,y,c.grupo.position.z+dz]),escape(nombre)+' (esquemático)','mecanica');
   rotulo('equipo_ciclon_'+c.id,xyz([c.grupo.position.x,3.1,c.grupo.position.z]),`<b>Ciclón ${c.id}</b><span>${fmt(entrada.caudal_tph)} t/h sólidos</span><span>P80 rebose ${fmt(rebose.P80_um)} µm</span><span>% sólidos: no calculado</span>`,'equipo');
  }
  for(const i of items)rotulo('equipo_molino_'+i.m.id,i.center.position.clone().add(xyz([0,1.1,0])),`<b>Molino ${i.m.id} · ${data.recuperacion.periodo==='lote'?'':i.m.rotulo.replaceAll("'",'′').replace('x','×')}</b><span data-valor="potencia_kW">${fmt(i.m.potencia_kW)}${data.recuperacion.periodo==='lote'?' kW calculados':' / '+fmt(i.m.placa_kW)+' kW placa'}</span><span data-valor="rpm">${fmt(i.m.rpm)} rpm · ${i.m.en_marcha?'en marcha':'detenido'}</span><span data-valor="caudal_tph">Descarga ${fmt(i.m.caudal_tph)} t/h sólidos</span><span data-valor="P80_um">P80 salida ${fmt(i.m.P80_um)} µm</span><span>% sólidos: no calculado</span>`,'equipo');
  rotulo('equipo_banda',xyz([-6.1,1.6,0]),'<b>Banda transportadora</b><span>Vetas ilustrativas</span><span>Posiciones de granos ilustrativas</span>','equipo');
  rotulo('equipo_CIL',xyz([7.5,2.0,1.7]),'<b>CIL con carbón - ilustrativo</b><span>'+fmt(data.recuperacion.Au_g_mes)+' g Au '+(data.recuperacion.periodo==='lote'?'por lote':'por mes')+'</span><span>'+data.recuperacion.fraccion_Au.toLocaleString('es-EC',{style:'percent',maximumFractionDigits:3})+' recuperado</span>','equipo');
  rotulo('equipo_flotacion',xyz([9.8,1.7,-.1]),'<b>Flotación - ilustrativa</b><span data-metal="concentrado_t">Concentrado: '+fmt(data.recuperacion.concentrado_Cu_t_mes)+' t '+(data.recuperacion.periodo==='lote'?'por lote':'por mes')+'</span><span data-metal="cobre_t">Cu fino: '+fmt(data.recuperacion.Cu_fino_t)+' t '+(data.recuperacion.periodo==='lote'?'por lote':'por mes')+'</span><span>'+escape(data.recuperacion.nota_cobre||'')+'</span><span>Espuma/burbujas ilustrativas</span>','equipo');
  piezas(items);
  for(const f of flows.filter(f=>!f.usado)){if(f.pipe){group.remove(f.pipe);f.pipe.geometry.dispose();f.pipe.material.dispose();}}flows=flows.filter(f=>f.usado);
  for(const l of labels.filter(l=>!l.usado)){l.el.remove();l.line.remove();}labels=labels.filter(l=>l.usado);
  const elegido=selector.value;selector.innerHTML='<option value="todos">Todos</option>'+labels.filter(l=>l.clase!=='mecanica').map(l=>`<option value="${l.id}">${escape(l.el.querySelector('b')?.textContent||l.id)}</option>`).join('');selector.value=labels.some(l=>l.id===elegido)?elegido:'todos';
  document.getElementById('visor-alertas').textContent=data.alertas.length?data.alertas.join(' · '):'Sin alertas adicionales del modelo';
  document.getElementById('corrientes-datos').innerHTML=`<table><thead><tr><th>Corriente · sólidos</th><th>t/h</th><th>P80 µm</th><th>% sólidos</th><th>Agua</th></tr></thead><tbody>${data.corrientes.map(c=>`<tr data-corriente="${c.id}"><th>${escape(c.nombre)}</th><td>${fmt(c.caudal_tph)}</td><td>${fmt(c.P80_um)}</td><td>${fmt(c.solidos_pct)}</td><td>agua: no calculado</td></tr>`).join('')}</tbody></table>`;
 }
 function avanzar(dt){
  for(const f of flows){const velocidad=f.q===null?.15:f.q*ESCALA_VISUAL,delta=velocidad*dt/f.largo;f.emitidas+=Math.floor((f.fase+delta)*f.particulas)-Math.floor(f.fase*f.particulas);f.recorrido+=velocidad*dt;f.fase=(f.fase+delta)%1;}
  for(const i of mecanismos)i.mecanica.pinon.rotation.x=-i.rotor.rotation.x*i.mecanica.ratioGeometrico;
 }
 function dibujar(){
  let k=0,nVetas=0,nFlechas=0;
  for(const f of flows){f.bufferInicio=k;
   for(let j=0;j<3;j++){const t=(f.fase+j/3)%1;dummy.position.copy(f.curve.getPointAt(t));dummy.quaternion.setFromUnitVectors(eje,f.curve.getTangentAt(t).normalize());dummy.scale.setScalar(1);dummy.updateMatrix();flechas.setMatrixAt(nFlechas,dummy.matrix);flechas.setColorAt(nFlechas++,f.color);}
   for(let j=0;j<f.particulas;j++){
   const p=f.curve.getPointAt((f.fase+j/f.particulas)%1);
   if(f.id==='fresca'){p.z+=Math.sin(j*2.39996)*.22;p.y+=.04+(.5+.5*Math.sin(j*1.71))*.08;}
   posiciones[k*3]=p.x;posiciones[k*3+1]=p.y;posiciones[k*3+2]=p.z;
   dummy.position.copy(p);dummy.rotation.set(j*.71,j*.39,j*.17);dummy.scale.setScalar(f.diametro);dummy.updateMatrix();nube.setMatrixAt(k,dummy.matrix);nube.setColorAt(k,f.color);k++;
   if(f.id==='fresca'&&((Math.sin(j*12.9898)*43758.5453)%1+1)%1<data.ley_cabeza_g_t/12){
    for(let v=0;v<2;v++){dummy.position.copy(p);dummy.rotation.set(0,0,v?1.1:-.35);dummy.scale.setScalar(f.diametro);dummy.updateMatrix();vetas.setMatrixAt(nVetas++,dummy.matrix);}
   }
  }}
  nube.count=k;nube.instanceMatrix.needsUpdate=true;if(nube.instanceColor)nube.instanceColor.needsUpdate=true;vetas.count=nVetas;vetas.instanceMatrix.needsUpdate=true;cantidadVetas=nVetas;
  flechas.count=nFlechas;flechas.instanceMatrix.needsUpdate=true;if(flechas.instanceColor)flechas.instanceColor.needsUpdate=true;
  const w=host.clientWidth,h=host.clientHeight,small=w<500,ancho=small?112:148;let index=0;
  if(!selector.dataset.manual)selector.value=vista==='clasificacion'?'equipo_ciclon_A':vista==='alimentacion'?'equipo_banda':vista==='recuperacion'?'equipo_CIL':'equipo_molino_A';
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
  for(const l of labels){const p=l.pos.clone().project(camera),mostrar=(l.clase!=='mecanica'||vista==='corte'||vista==='transmision'||vista==='clasificacion'||document.getElementById('piezas-visibles').checked)&&(l.clase!=='corriente'||vista!=='corte')&&document.getElementById('rotulos-visibles').checked&&(selector.value==='todos'||l.id===selector.value||l.clase==='mecanica');
   l.el.hidden=!mostrar||(vista==='clasificacion'&&l.clase==='mecanica'&&!l.id.startsWith('pieza_ciclon_'))||p.z>1||p.z< -1||Math.abs(p.x)>1.15||Math.abs(p.y)>1.15;
   l.line.style.display=l.el.hidden?'none':'';
   const ax=(p.x*.5+.5)*w,ay=(-p.y*.5+.5)*h;
   if(!l.el.hidden){let x=ax,y=ay;
    if(l.clase==='mecanica'){if(l.id.endsWith('pinon')){x+=55;y-=15;}if(l.id.endsWith('reductor')){x-=25;y+=10;}if(l.id.endsWith('motor'))y+=30;if(l.id.endsWith('munones'))y-=24;if(l.id.endsWith('trommel'))y-=20;}
    if(selector.value!=='todos'&&l.clase!=='mecanica'){x=w/2;y=85;}
    else if(l.clase==='corriente'){const n=data.corrientes.findIndex(c=>c.id===l.id);x=n<5?ancho/2+4:w-ancho/2-4;y=65+(n%5)*(h-110)/5;}
    else if(l.clase==='equipo'){
     const n=['equipo_molino_A','equipo_ciclon_A','equipo_molino_B','equipo_ciclon_B'].indexOf(l.id);
     if(n>=0){if(w<700){x=w/2;y=110+n*(h-185)/4;}else{x=w*(n%2===0?.36:.64);y=h*(n<2?.25:.65);}}
    }
    l.el.style.transform=`translate(-50%,-50%) translate(${x}px,${y}px)`;
    for(const [k,v] of Object.entries({x1:ax,y1:ay,x2:x,y2:y}))l.line.setAttribute(k,v);
   }
  }
 }
 return {actualizar,avanzar,dibujar,vista:v=>{vista=v;},snapshot:()=>({escala_visual:ESCALA_VISUAL,escala_tamano:ESCALA_TAMANO,vetas:cantidadVetas,envolvente_veta_relativa:radioVeta*2,diametro_inscrito_relativo:radioInscrito*2,corrientes:flows.map(f=>({id:f.id,caudal_tph:f.q,P80_um:f.P80,diametro_visual:f.diametro,diametro_matrix:Math.hypot(...Array.from(nube.instanceMatrix.array.slice(f.bufferInicio*16,f.bufferInicio*16+3))),particulas:f.particulas,emitidas:f.emitidas,largo:f.largo,recorrido:f.recorrido,fase:f.fase,posicion0:Array.from(posiciones.slice(f.bufferInicio*3,f.bufferInicio*3+3)),posiciones:Array.from({length:12},(_,j)=>Array.from(posiciones.slice((f.bufferInicio+j)*3,(f.bufferInicio+j)*3+3)))})),rotulos:labels.map(l=>({id:l.id,texto:l.el.innerText,html:l.el.innerHTML})),piezas:mecanismos.map(i=>({id:i.m.id,pinon:!!i.mecanica})),puntos_dibujados:nube.count})};
}
