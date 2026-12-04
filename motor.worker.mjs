import {loadPyodide} from './runtime/pyodide.mjs';
let py;
async function iniciar(){
 const asset=await (await fetch('./assets/modelo.json')).json();
 py=await loadPyodide({indexURL:new URL('./runtime/',import.meta.url).href});
 await py.loadPackage(['numpy','scipy','pandas','pyyaml']);
 for(const [f,source] of Object.entries(asset.fuentes)){
  const target='/app/'+f; py.FS.mkdirTree(target.slice(0,target.lastIndexOf('/')));py.FS.writeFile(target,source);
 }
 py.FS.writeFile('/app/puente.py',await (await fetch('./puente.py')).text());
 await py.runPythonAsync("import sys\nsys.path.insert(0,'/app')\nfrom puente import ejecutar_json, medir_dinamico, sensibilidad_json\nimport pandas as pd\ndef sin_excel(*a,**k): raise RuntimeError('Excel deshabilitado en web')\npd.read_excel=sin_excel");
 postMessage({tipo:'listo',version:py.version,sha256:asset.sha256});
}
const listo=iniciar().catch(e=>{postMessage({tipo:'error',error:String(e)});throw e;});
const cache=new Map();let cola=[],procesando=false;
onmessage=({data})=>{cola.push(data);procesar();};
async function procesar(){
 if(procesando)return;procesando=true;
 while(cola.length){
 const indice=cola.findIndex(d=>d.accion!=='sensibilidad'),data=cola.splice(indice<0?0:indice,1)[0];
 try{
  await listo;py.globals.set('web_entrada',JSON.stringify(data.entradas));
  let salida;
  if(data.accion==='sensibilidad'){
   const clave=JSON.stringify([data.eje,data.entradas]);
   if(!cache.has(clave)){
    const indice=data._indice||0;py.globals.set('web_sensibilidad',JSON.stringify({entradas:data.entradas,eje:data.eje,indice}));
    const parte=JSON.parse(await py.runPythonAsync('sensibilidad_json(web_sensibilidad)'));
    const parcial=data._parcial||{...parte,puntos:[]};parcial.puntos.push(...parte.puntos);
    if(indice<14){cola.push({...data,_indice:indice+1,_parcial:parcial});await new Promise(r=>setTimeout(r,0));continue;}
    cache.set(clave,parcial);if(cache.size>24)cache.delete(cache.keys().next().value);
   }
   salida={sensibilidad:cache.get(clave)};
  }else salida=data.accion==='medir_dinamico'?{medicion:JSON.parse(await py.runPythonAsync('medir_dinamico()'))}:JSON.parse(await py.runPythonAsync('ejecutar_json(web_entrada)'));
  postMessage({tipo:'resultado',id:data.id,...salida});
 }catch(e){postMessage({tipo:'error',id:data.id,error:String(e)});}
 }
 procesando=false;
}
