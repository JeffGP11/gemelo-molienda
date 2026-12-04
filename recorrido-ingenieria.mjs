import * as T from 'three';
// Equipos auxiliares, vetas, burbujas y posiciones: ilustracion, sin modelo fisico.
export function crearRecorrido(scene){
 const grupo=new T.Group();scene.add(grupo);let data,tiempo=0,lupa='rocas';
 const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.6,metalness:.25});
 const acero=mat('#627f80'),verde=mat('#486c63'),carbon=mat('#171f20'),espuma=mat('#e6e2c6');
 const mesh=(g,m,p)=>{const o=new T.Mesh(g,m);o.position.fromArray(p);o.castShadow=true;o.receiveShadow=true;grupo.add(o);return o;};
 const banda=mesh(new T.BoxGeometry(1,.13,.70),carbon,[-6,1.1,0]);
 const rodillos=[];for(let j=0;j<8;j++){const o=mesh(new T.CylinderGeometry(.13,.13,.8,12),acero,[-7+j*.4,.99,0]);o.rotation.x=Math.PI/2;rodillos.push(o);}
 const patas=[];for(const x of [-7,-5])for(const z of [-.3,.3])patas.push(mesh(new T.BoxGeometry(.09,1,.09),acero,[x,.5,z]));
 const tanques=[];for(let j=0;j<3;j++){
  const x=6.25+j*1.3;
  const cuerpo=mesh(new T.CylinderGeometry(.48,.48,1.35,32,1,true),verde,[x,.9,1.7]);
  const pulpa=mesh(new T.CircleGeometry(.44,32),new T.MeshStandardMaterial({color:'#516d64',transparent:true,opacity:.7,side:T.DoubleSide}),[x,1.40,1.7]);pulpa.rotation.x=-Math.PI/2;
  const aro=mesh(new T.TorusGeometry(.48,.035,8,32),acero,[x,1.575,1.7]);aro.rotation.x=Math.PI/2;
  mesh(new T.BoxGeometry(1.05,.25,1.05),mat('#96988b'),[x,.125,1.7]);
  tanques.push({x,cuerpo});
 }
 const dummy=new T.Object3D(),granosCarbon=new T.InstancedMesh(new T.SphereGeometry(.035,6,4),carbon,90);grupo.add(granosCarbon);
 for(let j=0;j<90;j++){const t=j*2.39996,r=.35*Math.sqrt((j%30)/30),i=Math.floor(j/30);dummy.position.set(tanques[i].x+Math.cos(t)*r,1.405,1.7+Math.sin(t)*r);dummy.updateMatrix();granosCarbon.setMatrixAt(j,dummy.matrix);}
 mesh(new T.BoxGeometry(1.75,.65,1),acero,[9.8,.7,-.1]);
 const superficie=mesh(new T.PlaneGeometry(1.65,.90),verde,[9.8,1.04,-.1]);superficie.rotation.x=-Math.PI/2;
 const burbujas=new T.InstancedMesh(new T.SphereGeometry(.045,6,4),espuma,100);grupo.add(burbujas);
 // Tuberias de recuperacion esquematicas; no se atribuye agua ni caudal nuevo.
 for(const p of [[[5.6,3.2,1.7],[6.25,2.0,1.7],[6.25,1.55,1.7]],[[6.7,1.3,1.7],[7.1,1.3,1.7]],[[8,1.3,1.7],[8.4,1.3,1.7]]]){
  grupo.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...v))),16,.045,6,false),acero));
 }
 function actualizar(n){data=n;const primero=n.molinos.find(m=>m.en_marcha),x=(primero.id==='A'?-2.5:2)-primero.L_m/2-.2,len=x+7.5;
  banda.scale.x=len;banda.position.x=(-7.5+x)/2;rodillos.forEach((o,j)=>o.position.x=-7.5+len*(j+.5)/8);patas.forEach((o,j)=>o.position.x=-7.5+len*(j<2?.15:.85));
  const fmt=v=>v==null?'no calculado':v.toLocaleString('es-EC',{maximumFractionDigits:3});
  const rec=n.recuperacion,periodo=rec.periodo==='lote'?'por lote':'por mes';
  document.getElementById('recorrido-datos').innerHTML=`<section><h4>Banda y alimentacion</h4><p>Vetas ilustrativas (pirita/calcopirita); densidad visual ligada a ley de entrada ${fmt(n.ley_cabeza_g_t)} g/t. No mineralogia predicha.</p></section><section><h4>Cianuracion CIL con carbon · ilustrativa</h4><p>Oro recuperado <b data-recuperacion="Au_g_mes">${fmt(n.recuperacion.Au_g_mes)}</b> g ${periodo} · <b data-recuperacion="fraccion_Au">${n.recuperacion.fraccion_Au.toLocaleString('es-EC',{style:'percent',maximumFractionDigits:3})}</b></p><p>Recuperacion del modelo existente, independiente del P80. No se simula la cinetica de estos tanques.</p></section><section><h4>Flotacion de cobre · ilustrativa</h4><p>Concentrado <b data-recuperacion="concentrado_Cu_t_mes">${fmt(n.recuperacion.concentrado_Cu_t_mes)}</b>${n.recuperacion.concentrado_Cu_t_mes==null?'':' t '+periodo}</p><p>Cu fino calculado <b data-recuperacion="Cu_fino_t" data-valor="${rec.Cu_fino_t}">${fmt(rec.Cu_fino_t)}</b> t ${periodo}. ${rec.nota_cobre||''}. Espuma y burbujas ilustrativas.</p></section><small>Trayectorias, posiciones de granos, vetas, burbujas y equipos auxiliares son ilustrativos. Granos: diametro P80 a escala visual comun ×20; sin tamano minimo artificial. Flechas: direccion ilustrativa, no granos ni tamano. Agua y %solidos no calculados.</small>`;
  const seccion=document.createElement('section');seccion.className='lupa-granos';seccion.innerHTML='<h4>Lupa de granulometria</h4><label>Muestra <select id="lupa-muestra"><option value="rocas">Entrada a producto</option><option value="A">Ciclon A</option><option value="B">Ciclon B</option></select></label><div id="lupa-svg"></div><small>Una escala grafica comun por muestra; circulos con diametro P80, no posicion ni forma real de granos.</small>';document.getElementById('recorrido-datos').append(seccion);
  const selector=document.getElementById('lupa-muestra');selector.value=lupa;selector.onchange=()=>{lupa=selector.value;dibujarLupa();};dibujarLupa();
 }
 function dibujarLupa(){
  const ultimo=data.molinos.filter(m=>m.en_marcha).at(-1).id;
  const ids=lupa==='rocas'?['fresca','descarga_'+ultimo,'producto']:['alimentacion_ciclon_'+lupa,'descarga_ciclon_'+lupa,'rebose_'+lupa];
  const corrientes=ids.map(id=>data.corrientes.find(c=>c.id===id)),escala=90/Math.max(1,...corrientes.map(c=>c.P80_um||0));
  document.getElementById('lupa-svg').innerHTML='<svg viewBox="0 0 390 155" aria-label="Muestras P80 a escala comun">'+corrientes.map((c,j)=>`<g data-muestra="${c.id}" data-escala="${escala}"><circle cx="${65+j*130}" cy="60" r="${c.P80_um==null?0:c.P80_um*escala/2}" fill="${j===1?'#a76232':'#57777b'}"/><text x="${65+j*130}" y="120" text-anchor="middle">${lupa==='rocas'&&j===1?'Descarga '+ultimo:c.id.replace('alimentacion_ciclon','alim').replace('descarga_ciclon','gruesos').replace('rebose','finos')}</text><text x="${65+j*130}" y="140" text-anchor="middle">${c.P80_um==null?'no calculado':c.P80_um.toLocaleString('es-EC',{maximumFractionDigits:3})+' µm'}</text></g>`).join('')+'</svg>';
 }
 function avanzar(dt){tiempo+=dt;for(const o of rodillos)o.rotation.y=tiempo*2;
  for(let j=0;j<100;j++){const a=j*2.39996;dummy.position.set(9.8+Math.sin(a)*.75,1.05+.04*Math.sin(tiempo*2+j),-.1+Math.cos(j*1.77)*.38);dummy.scale.setScalar(.6+.4*Math.sin(j+tiempo)**2);dummy.updateMatrix();burbujas.setMatrixAt(j,dummy.matrix);}burbujas.instanceMatrix.needsUpdate=true;
 }
 avanzar(0);
 return {grupo,actualizar,avanzar,snapshot:()=>({tanques:3,carbon:90,burbujas:100,recuperacion:data?.recuperacion,ley:data?.ley_cabeza_g_t,ilustrativo:true})};
}
