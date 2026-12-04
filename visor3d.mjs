import * as THREE from 'three';
import {OrbitControls} from './vendor/three-0.160.0/OrbitControls.js';
import {crearProceso} from './visor-proceso.mjs';
import {crearContadorFPS} from './contador-fps.mjs';
import {construirMolino} from './molino-realista.mjs';
import {crearRecorrido} from './recorrido-ingenieria.mjs';

// Solo geometria: unidades de escena = metros; ningun calculo de proceso.
export function segmento(R,Vp){
 let lo=-R,hi=R;
 for(let i=0;i<55;i++){const h=(lo+hi)/2,a=(R*R*(Math.asin(h/R)+Math.PI/2)+h*Math.sqrt(Math.max(0,R*R-h*h)))/(Math.PI*R*R);if(a<Vp)lo=h;else hi=h;}
 const h=(lo+hi)/2,start=Math.PI-Math.asin(h/R),end=2*Math.PI+Math.asin(h/R),puntos=[];
 for(let i=0;i<=160;i++){const t=start+(end-start)*i/160;puntos.push(new THREE.Vector2(R*Math.cos(t),R*Math.sin(t)));}
 return {shape:new THREE.Shape(puntos),altura:h,puntos};
}

export function iniciarVisor(host){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#dde5e6');scene.fog=new THREE.Fog('#dde5e6',22,55);
 const camera=new THREE.PerspectiveCamera(42,1,.05,100);camera.position.set(8,6,10);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(1);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
 renderer.domElement.setAttribute('aria-label','Visor 3D esquematico de dos molinos y sus ciclones');renderer.domElement.setAttribute('role','img');host.append(renderer.domElement);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.target.set(0,1,0);controls.minDistance=2;controls.maxDistance=50;
 scene.add(new THREE.HemisphereLight(0xe9f4ff,0x696858,2));const light=new THREE.DirectionalLight(0xfff1d9,3.5);light.position.set(-4,9,5);light.castShadow=true;light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-10,right:10,top:8,bottom:-8});scene.add(light);
 const piso=new THREE.Mesh(new THREE.PlaneGeometry(60,60),new THREE.MeshStandardMaterial({color:'#969f9d',roughness:.96}));piso.rotation.x=-Math.PI/2;piso.position.y=-.02;piso.receiveShadow=true;scene.add(piso);
 const grid=new THREE.GridHelper(24,24,0x89938f,0xa4ada9);grid.position.y=-.01;scene.add(grid);
 const conjunto=new THREE.Group();scene.add(conjunto);
 const reducido=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let data=null,items=[],ciclones=[],vista='general',manual=false,pausado=reducido,velocidad=1,tour=null;
 const proceso=crearProceso(scene,camera,host),ingenieria=crearRecorrido(scene),frames=[],contadorFPS=crearContadorFPS(host);
 const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.65,metalness:.25,...extra});
 const tuberia=(points,color)=>{const geom=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),32,.035,8,false);conjunto.add(new THREE.Mesh(geom,mat(color)));};
 function ciclon(x,z,id){
  const g=new THREE.Group();g.position.set(x,2.55,z);
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.45,32),mat('#217d77'));g.add(body);
  const cone=new THREE.Mesh(new THREE.ConeGeometry(.25,.65,32),mat('#1b5c5c'));cone.rotation.z=Math.PI;cone.position.y=-.54;g.add(cone);
  const pieza=(geo,pos,color='#587b7a')=>{const o=new THREE.Mesh(geo,mat(color));o.position.fromArray(pos);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;};
  pieza(new THREE.CylinderGeometry(.07,.07,.48,24),[0,.35,0]); // buscador de vortice/rebose
  pieza(new THREE.CylinderGeometry(.045,.045,.19,20),[0,-.93,0]); // apex
  const tangencial=pieza(new THREE.CylinderGeometry(.07,.07,.43,24),[-.20,.12,.21]);tangencial.rotation.z=Math.PI/2;
  const mx=id==='A'?-2.5:2,m=data.molinos.find(m=>m.id===id),sx=mx+m.L_m/2+.48;
  const cajon=new THREE.Mesh(new THREE.BoxGeometry(.7,.48,.65),mat('#345b5b'));cajon.position.set(sx,.55,-.45);cajon.castShadow=true;conjunto.add(cajon);
  const abierto=new THREE.Mesh(new THREE.PlaneGeometry(.59,.53),mat('#304546',{side:THREE.DoubleSide}));abierto.rotation.x=-Math.PI/2;abierto.position.set(sx,.795,-.45);conjunto.add(abierto);
  const bomba=new THREE.Mesh(new THREE.TorusGeometry(.16,.075,10,28),mat('#396b76'));bomba.position.set(id==='A'?-.8:3.35,1.65,-.5);conjunto.add(bomba);
  const motorBomba=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.35,20),mat('#496265'));motorBomba.rotation.x=Math.PI/2;motorBomba.position.copy(bomba.position).add(new THREE.Vector3(0,0,-.3));conjunto.add(motorBomba);
  const pieBomba=new THREE.Mesh(new THREE.BoxGeometry(.35,1.36,.40),mat('#747e77'));pieBomba.position.copy(bomba.position).add(new THREE.Vector3(0,-.91,-.16));pieBomba.castShadow=true;conjunto.add(pieBomba);
  conjunto.add(g);ciclones.push({id,grupo:g,partes:['entrada_tangencial','cilindro','cono','buscador_vortice','apex','cajon','bomba']});
 }
 function actualizar(nuevos){
  if(data&&nuevos.molinos.every((m,i)=>m.D_m===items[i].m.D_m&&m.L_m===items[i].m.L_m&&m.D_interior_m===items[i].m.D_interior_m&&m.Vp===items[i].m.Vp)){
   data=nuevos;items.forEach((i,j)=>{i.m=data.molinos[j];});textos();proceso.actualizar(data,items,ciclones);ingenieria.actualizar(data);return;
  }
  const antes=items.map(i=>i.rotor.rotation.x),primera=!data;
  data=nuevos;items=[];ciclones=[];
  conjunto.traverse(o=>{o.geometry?.dispose();if(o.material){for(const m of [o.material].flat())m.dispose();}});conjunto.clear();
  for(const [j,m] of data.molinos.entries()){
   const item=construirMolino(m,j,segmento);item.rotor.rotation.x=antes[j]||0;item.cascada(item.rotor.rotation.x);conjunto.add(item.center);items.push(item);
  }
  ciclon(-.15,0,'A');ciclon(4.2,-.3,'B');
  textos();proceso.actualizar(data,items,ciclones);ingenieria.actualizar(data);if(primera)ver(vista);else aplicarEstadoVista();
 }
 function textos(){
  const fmt=v=>v===null?'no calculado':v.toLocaleString('es-EC',{maximumFractionDigits:3});
  document.getElementById('visor-panel').innerHTML='<h3>Operacion del modelo</h3>'+`<p>P80 producto <strong data-panel="P80_um">${fmt(data.indicadores.P80_um)}</strong> µm</p><p>Energia <strong data-panel="kWh_t">${fmt(data.indicadores.kWh_t)}</strong> kWh/t</p>`+data.molinos.map(m=>`<section><h4>Molino ${m.id} · ${m.rotulo}</h4><p>${m.en_marcha?'En marcha':'detenido'}</p><p><b>${fmt(m.potencia_kW)}</b> / ${fmt(m.placa_kW)} kW placa</p><p><b>${fmt(m.rpm)}</b> rpm · ${m.Cs.toLocaleString('es-EC',{style:'percent',maximumFractionDigits:1})} critica (entrada supuesta)</p><p>Descarga ${fmt(m.caudal_tph)} t/h solidos<br>P80 ${fmt(m.P80_um)} µm</p></section>`).join('')+'<p class="panel-alertas">'+(data.alertas.join(' · ')||'Sin alertas adicionales')+'</p><small>Agua: no calculado. % solidos: no calculado. Movimiento ilustrativo, no simulacion de particulas. Piezas auxiliares esquematicas.</small>';
  document.getElementById('visor-datos').innerHTML=data.molinos.map(m=>`<div><strong>Molino ${m.id} · ${m.rotulo.replaceAll("'",'′').replace('x','×')}</strong><br>${m.D_m} m × ${m.L_m} m · ${m.en_marcha?'en marcha':'detenido'}<br>${m.rpm.toFixed(3)} rpm · Vp ${m.Vp}</div>`).join('');
  document.getElementById('visor-fuente').textContent=data.fuente_rpm+' · Forros: '+data.forros.espesor_m+' m · '+data.forros.procedencia;
  document.querySelector('.visor .leyenda').textContent=data.molinos.filter(m=>m.en_marcha).length===2?
   'Azul: alimentación y pulpa simbólica · marrón: gruesos · dorado: producto. Marcadores con velocidad visual proporcional al caudal de sólidos; no son velocidades hidráulicas. % sólidos no calculado. No se modela el ángulo de la carga.':
   'Un molino: circuito cerrado contrafactual; conexión real no verificada. Velocidad de marcadores proporcional al caudal de sólidos; no velocidad hidráulica. % sólidos y ángulo de carga no calculados.';
 }
 function aplicarEstadoVista(){
  proceso.vista(vista);
  for(const i of items){i.closed.visible=vista!=='corte';i.cut.visible=vista==='corte';}
  document.querySelectorAll('[data-vista3d]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.vista3d===vista));
 }
 function ver(v){
  vista=v;aplicarEstadoVista();
  const posiciones={general:[[7,5.5,9],[-.4,1.1,0]],corte:[[.9,3.5,4.8],[-2.5,1.25,0]],transmision:[[-6,3.2,4.3],[-3.8,.9,1]],clasificacion:[[2,3.7,4],[.1,2.1,0]],alimentacion:[[-7,3.8,4],[-5.5,1.2,0]],recuperacion:[[11,4.5,6],[8,1.2,1.1]]};
  camera.position.fromArray(posiciones[v][0]);controls.target.fromArray(posiciones[v][1]);controls.update();
  if(v==='general')encuadrarGeneral();
  else if(host.clientWidth<500&&v!=='corte'){camera.position.set(11,8,16);controls.update();}
 }
 function encuadrarGeneral(){
  conjunto.updateWorldMatrix(true,true);ingenieria.grupo.updateWorldMatrix(true,true);
  const puntos=[],caja=new THREE.Box3();
  // Ajustar las piezas visibles, no las esquinas vacias de una unica caja de planta.
  for(const raiz of [conjunto,ingenieria.grupo])raiz.traverseVisible(o=>{
   if(!o.isMesh&&!o.isLineSegments)return;const b=new THREE.Box3().setFromObject(o);if(b.isEmpty())return;caja.union(b);
   for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])puntos.push(new THREE.Vector3(x,y,z));
  });
  const esfera=caja.getBoundingSphere(new THREE.Sphere());
  const medio=Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*Math.min(1,camera.aspect));
  const movil=camera.aspect<1,direccion=(movil?new THREE.Vector3(3,6,2):new THREE.Vector3(1.35,1.25,1.6)).normalize(),centro=esfera.center.clone();
  let distancia=esfera.radius/Math.sin(medio)*1.05;
  for(let paso=0;paso<12;paso++){
   camera.position.copy(centro).addScaledVector(direccion,distancia);camera.lookAt(centro);camera.updateMatrixWorld();
   let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
   for(const punto of puntos){const p=punto.clone().project(camera);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y);}
   const alto=distancia*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
   centro.addScaledVector(new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion),(x0+x1)/2*alto*camera.aspect);
   centro.addScaledVector(new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion),((y0+y1)/2+(movil?-.02:.04))*alto);
   distancia*=Math.max(.7,Math.min(1.5,Math.max((x1-x0)/1.88,(y1-y0)/(movil?1.34:1.58))));
  }
  controls.target.copy(centro);camera.position.copy(centro).addScaledVector(direccion,distancia);controls.update();
 }
 function avanzar(dt){for(const i of items){i.rotor.rotation.x+=i.m.omega_rad_s*dt;i.trommel.rotation.x=i.rotor.rotation.x;i.cascada(i.rotor.rotation.x);}proceso.avanzar(dt);ingenieria.avanzar(dt);}
 function detenerRecorrido(){clearInterval(tour);tour=null;document.getElementById('recorrido').setAttribute('aria-pressed','false');document.getElementById('recorrido-paso').textContent='Recorrido detenido';}
 host.addEventListener('pointerdown',detenerRecorrido);host.addEventListener('wheel',detenerRecorrido,{passive:true});
 document.getElementById('recorrido').onclick=()=>{if(tour){detenerRecorrido();return;}const pasos=['alimentacion','recuperacion','general','corte','transmision','clasificacion'];let i=0;const paso=()=>{ver(pasos[i]);document.getElementById('recorrido-paso').textContent=(i+1)+'/6 · '+document.querySelector('[data-vista3d="'+pasos[i]+'"]').textContent;i=(i+1)%pasos.length;};paso();tour=setInterval(paso,3000);document.getElementById('recorrido').setAttribute('aria-pressed','true');};
 const pausa=document.getElementById('pausa');function estadoPausa(){pausa.textContent=pausado?'Reanudar':'Pausa';pausa.setAttribute('aria-pressed',pausado);}estadoPausa();
 pausa.onclick=()=>{pausado=!pausado;if(pausado)detenerRecorrido();estadoPausa();};
 document.getElementById('velocidad-dibujo').oninput=e=>{velocidad=Number(e.target.value)/100;document.getElementById('velocidad-valor').textContent=e.target.value+' %';};
 let previo=performance.now();function animate(now){const dt=(now-previo)/1000;previo=now;frames.push(now);if(frames.length>1800)frames.shift();if(!manual&&!pausado)avanzar(dt*velocidad);controls.update();proceso.dibujar();renderer.render(scene,camera);contadorFPS?.cuadro(now);requestAnimationFrame(animate);}requestAnimationFrame(animate);
 const resize=new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(data&&vista==='general')encuadrarGeneral();});resize.observe(host);
 const api={actualizar,ver,avanzar,dibujarInspeccion:()=>{proceso.dibujar();renderer.render(scene,camera);},pausarParaInspeccion:v=>{manual=v;},frames:()=>[...frames],snapshot:()=>({vista,tiempo_animacion_ms:previo,proceso:proceso.snapshot(),ingenieria:ingenieria.snapshot(),topologia:data?.topologia,
  molinos:items.map(i=>({id:i.m.id,rotacion:i.rotor.rotation.x,omega:i.m.omega_rad_s,en_marcha:i.m.en_marcha,Vp:i.m.Vp,partes:i.partes,bolas:i.bolas.count,corte_abierto:i.cut.visible,casco_cerrado_visible:i.closed.visible,lecho_visible_en_corte:i.cut.visible&&!i.closed.visible&&i.bolas.visible,
   diametro:i.shell.geometry.parameters.radiusTop*2,largo:i.shell.geometry.parameters.height,radio_corte:i.m.D_interior_m/2,
   radio_bola:i.radio_bola,bolas_centros:Array.from({length:i.bolas.count},(_,j)=>Array.from(i.bolas.instanceMatrix.array.slice(j*16+12,j*16+15))),
   contorno:i.bed.geometry.parameters.shapes.getPoints(160).map(p=>[p.x,p.y])})),ciclones:ciclones.map(c=>({id:c.id,x:c.grupo.position.x,y:c.grupo.position.y,partes:c.partes})),
  canvas:{ancho:renderer.domElement.clientWidth,alto:renderer.domElement.clientHeight,webgl:!!renderer.getContext()},camara:camera.position.toArray(),objetivo:controls.target.toArray(),controles:{raton:controls.enableRotate,tactil:controls.touches}})};
 api.tema=t=>{const color=t==='oscuro'?'#0b0f12':'#dbe0e4';scene.background.set(color);scene.fog.color.set(color);};
 document.querySelectorAll('[data-vista3d]').forEach(b=>b.onclick=()=>{detenerRecorrido();ver(b.dataset.vista3d);});window.visorGemelo=api;return api;
}
