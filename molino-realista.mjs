import * as T from 'three';
// Construccion visual, no dimensionamiento mecanico: salvo D/L/Dinterior del YAML.
export function construirMolino(m,index,segmento){
 const center=new T.Group(),rotor=new T.Group(),closed=new T.Group();center.position.set(index===0?-2.5:2,1.2,0);center.add(rotor);rotor.add(closed);
 const acero=new T.MeshStandardMaterial({color:'#78928e',metalness:.72,roughness:.35}),pintura=new T.MeshStandardMaterial({color:index===0?'#285c62':'#b27c32',metalness:.45,roughness:.4}),negro=new T.MeshStandardMaterial({color:'#202a2a',roughness:.95}),concreto=new T.MeshStandardMaterial({color:'#92938b',roughness:1});
 const R=m.D_m/2,L=m.L_m,ri=m.D_interior_m/2,mesh=(g,mat,parent,pos=[0,0,0])=>{const o=new T.Mesh(g,mat);o.position.fromArray(pos);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;};
 const cyl=(r,h,mat,parent,pos,rt=r)=>{const o=mesh(new T.CylinderGeometry(r,rt,h,48),mat,parent,pos);o.rotation.z=Math.PI/2;return o;};
 const box=(x,y,z,mat,parent,pos)=>mesh(new T.BoxGeometry(x,y,z),mat,parent,pos);
 const ring=(r,t,parent,x,mat=acero)=>{const o=mesh(new T.TorusGeometry(r,t,8,64),mat,parent,[x,0,0]);o.rotation.y=Math.PI/2;return o;};
 const shell=mesh(new T.CylinderGeometry(R,R,L,64,1,true),pintura,closed);shell.rotation.z=Math.PI/2;
 for(const s of [-1,1]){cyl(R,.13,pintura,closed,[s*(L/2+.02),0,0],R*.78);cyl(.20,.55,acero,center,[s*(L/2+.26),0,0]);
  box(.36,.38,.52,pintura,center,[s*(L/2+.22),-.17,0]);box(.60,.40,.72,concreto,center,[s*(L/2+.22),-.57,0]);
 }
 box(L+1.4,.24,1.65,concreto,center,[0,-1.08,0]);
 // Pernos y dientes instanciados, para conservar el presupuesto de dibujo.
 const dummy=new T.Object3D(),pernos=new T.InstancedMesh(new T.CylinderGeometry(.023,.023,.07,6),acero,96);
 for(let j=0;j<96;j++){const a=(j%24)*2*Math.PI/24;dummy.position.set((Math.floor(j/24)/3-.5)*L*.88,Math.sin(a)*(R+.02),Math.cos(a)*(R+.02));dummy.rotation.set(Math.PI/2-a,0,0);dummy.updateMatrix();pernos.setMatrixAt(j,dummy.matrix);}closed.add(pernos);
 const gx=-L/2+.18,rg=R+.11;
 // Brida anular solidaria al casco: el engranaje no flota separado de el.
 for(const dx of [-.07,.07]){const brida=mesh(new T.RingGeometry(R-.012,R+.13,64),acero,rotor,[gx+dx,0,0]);brida.rotation.y=Math.PI/2;brida.material.side=T.DoubleSide;}
 const bordeBrida=mesh(new T.CylinderGeometry(R+.13,R+.13,.14,64,1,true),acero,rotor,[gx,0,0]);bordeBrida.rotation.z=Math.PI/2;
 ring(rg,.075,rotor,gx);
 const dientes=new T.InstancedMesh(new T.BoxGeometry(.20,.10,.10),acero,64);
 for(let j=0;j<64;j++){const a=j*Math.PI/32;dummy.position.set(gx,Math.sin(a)*(rg+.05),Math.cos(a)*(rg+.05));dummy.rotation.set(-a,0,0);dummy.updateMatrix();dientes.setMatrixAt(j,dummy.matrix);}rotor.add(dientes);
 const py=-.52,pz=Math.sqrt((rg+.18)**2-py**2),pinon=cyl(.18,.25,acero,center,[gx,py,pz]);
 const dientesPinon=new T.InstancedMesh(new T.BoxGeometry(.075,.27,.065),acero,16);
 for(let j=0;j<16;j++){const a=j*Math.PI/8;dummy.position.set(Math.sin(a)*.19,0,Math.cos(a)*.19);dummy.rotation.set(0,a,0);dummy.updateMatrix();dientesPinon.setMatrixAt(j,dummy.matrix);}pinon.add(dientesPinon);
 cyl(.065,.55,acero,center,[gx-.34,py,pz]);
 box(.55,.40,.45,pintura,center,[gx-.65,py,pz]); // reductor y motor coaxiales al pinon
 const motor=cyl(.24,.72,pintura,center,[gx-1.32,py,pz]);
 for(let j=0;j<7;j++)ring(.245,.012,center,gx-1.62+j*.1,pintura).position.set(gx-1.62+j*.1,py,pz);
 box(2,.20,.85,concreto,center,[gx-.9,py-.35,pz]);
 // Chute abierto y trommel perforado: malla lineal de cilindro, sin textura externa.
 const chute=box(.42,.12,.40,acero,center,[-L/2-.48,.13,0]);chute.rotation.z=-.4;
 for(const z of [-.22,.22])box(.45,.35,.035,pintura,center,[-L/2-.48,.27,z]);
 const trommel=new T.Group();trommel.position.x=L/2+.48;center.add(trommel);
 const malla=new T.LineSegments(new T.WireframeGeometry(new T.CylinderGeometry(.27,.27,.58,24,6,true)),new T.LineBasicMaterial({color:'#657d7b'}));malla.rotation.z=Math.PI/2;trommel.add(malla);ring(.27,.025,trommel,-.29);ring(.27,.025,trommel,.29);
 const seg=segmento(ri,m.Vp),bed=mesh(new T.ExtrudeGeometry(seg.shape,{depth:L*.94,bevelEnabled:false,curveSegments:64}),new T.MeshStandardMaterial({color:'#4d4032',roughness:.95}),center,[-L*.47,0,0]);bed.rotation.y=Math.PI/2;
 // Contorno de Vp conservado para inspeccion; el lecho visible son las bolas.
 bed.visible=false;
 const cut=new T.Group();center.add(cut);cut.visible=false;
 const cascoCorte=mesh(new T.CylinderGeometry(R,R,L,64,1,true,Math.PI,Math.PI),pintura,cut);cascoCorte.rotation.z=Math.PI/2;
 const forros=mesh(new T.CylinderGeometry(ri,ri,L*.96,64,1,true,Math.PI,Math.PI),negro,cut);forros.rotation.z=Math.PI/2;forros.material.side=T.DoubleSide;
 for(let j=0;j<10;j++){const a=Math.PI+j*Math.PI/9;const o=box(L*.95,.06,.065,negro,cut,[0,Math.sin(a)*(ri-.025),Math.cos(a)*(ri-.025)]);o.rotation.x=-a;}
 const pulpa=mesh(new T.PlaneGeometry(L*.90,Math.sqrt(Math.max(0,ri*ri-seg.altura*seg.altura))*1.9),new T.MeshStandardMaterial({color:'#487a79',transparent:true,opacity:.18,depthWrite:false,roughness:.2,side:T.DoubleSide}),center,[0,seg.altura+.003,0]);pulpa.rotation.x=-Math.PI/2;
 // Distribucion geometrica irregular y reproducible, NO empaquetamiento fisico/DEM.
 let semilla=173+index;const azar=()=>{semilla=(1664525*semilla+1013904223)>>>0;return semilla/4294967296;};
 const rb=.045,celda=2*rb,celdas=new Map(),centros=[],fases=[];
 const clave=(x,y,z)=>[Math.floor(x/celda),Math.floor(y/celda),Math.floor(z/celda)];
 for(let intento=0;intento<70000&&centros.length<1000;intento++){
  const p=[(azar()*2-1)*(L*.46-rb),-ri+rb+azar()*(seg.altura+ri-2*rb),(azar()*2-1)*(ri-rb)];
  if(p[1]*p[1]+p[2]*p[2]>(ri-rb)**2)continue;
  const k=clave(...p);let libre=true;
  for(let a=-1;a<=1&&libre;a++)for(let b=-1;b<=1&&libre;b++)for(let c=-1;c<=1&&libre;c++)for(const q of celdas.get([k[0]+a,k[1]+b,k[2]+c].join(','))||[])if(p.reduce((s,v,j)=>s+(v-q[j])**2,0)<celda**2){libre=false;break;}
  if(!libre)continue;centros.push(p);fases.push(azar());const id=k.join(',');if(!celdas.has(id))celdas.set(id,[]);celdas.get(id).push(p);
 }
 const bolas=new T.InstancedMesh(new T.SphereGeometry(rb,10,8),new T.MeshStandardMaterial({color:'#b4b8b2',metalness:.65,roughness:.32}),centros.length);center.add(bolas);bolas.castShadow=true;bolas.frustumCulled=false;
 function cascada(t){for(let j=0;j<centros.length;j++){
  let [x,y,z]=centros[j];
  // Un subconjunto asciende por la pared y cae; trayectorias distintas, interiores.
  // Los demas centros conservan el lecho irregular. No son predicciones fisicas.
  if(j%9===0){const fase=(t*(.12+.035*fases[j])+fases[j])%1,rr=ri-rb-.02;
   if(fase<.45){const a=-.25-1.18*fase/.45;y=-Math.cos(a)*rr;z=Math.sin(a)*rr;}
   else if(fase<.84){const f=(fase-.45)/.39;y=-Math.cos(1.43)*rr+(-.91*rr+Math.cos(1.43)*rr)*f*f;z=-Math.sin(1.43)*rr+(rr*.18+Math.sin(1.43)*rr)*f;}
   else{const f=(fase-.84)/.16;y=(-.91+f*(.91-Math.cos(.25)))*rr;z=(.18+f*(-Math.sin(.25)-.18))*rr;}
   const d=Math.hypot(y,z);if(d>rr){y*=rr/d;z*=rr/d;}y=Math.min(-rb,y);
  }
  dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.updateMatrix();bolas.setMatrixAt(j,dummy.matrix);
 }bolas.instanceMatrix.needsUpdate=true;}
 cascada(0);
 return {m,center,rotor,shell,bed,segmento:seg,closed,cut,bolas,pulpa,trommel,cascada,radio_bola:rb,
  anclajes:{corona:[gx,rg+.1,0],pinon:[gx,py,pz],reductor:[gx-.65,py,pz],motor:[gx-1.32,py,pz]},
  mecanica:{pinon,ratioGeometrico:rg/.18},partes:['casco','tapas','munones','chute','trommel_malla','brida_corona','corona_64_dientes','pinon','reductor','motor','chumaceras','pedestales','cimentacion','pernos','forros','bolas_irregulares','pulpa']};
}
