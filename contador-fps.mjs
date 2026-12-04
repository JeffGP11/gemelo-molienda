// Instrumentacion de render: no interviene en las entradas ni en simular().
export function resumirFPS(cuadros,inicio,fin){
 const completos=Math.min(20,Math.floor((fin-inicio)/1000));
 if(completos<20)return {completos};
 const desde=fin-20000;
 const ventanas=Array.from({length:20},(_,i)=>cuadros.filter(t=>t>=desde+i*1000&&t<desde+(i+1)*1000).length);
 const ordenados=[...ventanas].sort((a,b)=>a-b);
 return {completos,ventanas,mediana:(ordenados[9]+ordenados[10])/2,minimo:ordenados[0]};
}
export function crearContadorFPS(host){
 if(new URLSearchParams(location.search).get('fps')!=='1')return null;
 const panel=document.createElement('aside');panel.id='contador-fps';
 panel.style.cssText='position:absolute;top:32px;right:6px;z-index:4;max-width:245px;padding:8px;background:#fff;border:1px solid #116d68;border-radius:5px;font:11px/1.3 system-ui;color:#172d33';
 const texto=document.createElement('output'),boton=document.createElement('button');boton.textContent='Reiniciar tramo';
 boton.style.cssText='display:block;padding:4px;margin-top:5px;font-size:11px';
 panel.append(texto,boton);host.append(panel);
 let cuadros=[],inicio=performance.now(),ultimo=0;
 function reiniciar(){cuadros=[];inicio=performance.now();ultimo=0;texto.textContent='FPS: esperando 20 s visibles (ventanas de 1 s)';delete panel.dataset.mediana;delete panel.dataset.minimo;}
 boton.onclick=reiniciar;
 document.addEventListener('visibilitychange',()=>{reiniciar();if(document.hidden)texto.textContent='FPS: pagina oculta; tramo descartado';});
 reiniciar();
 return {cuadro(now){
  if(document.hidden)return;
  cuadros.push(now);while(cuadros.length&&cuadros[0]<now-21000)cuadros.shift();
  if(now-ultimo<500)return;ultimo=now;
  const r=resumirFPS(cuadros,inicio,now);
  if(r.completos<20){texto.textContent=`FPS: ${r.completos}/20 s visibles; ventanas de 1 s`;return;}
  texto.textContent=`FPS ultimos 20 s (ventanas de 1 s): mediana ${r.mediana}; minimo ${r.minimo}. ${innerWidth} px. ${r.minimo>=30?'Cumple >=30':'No cumple >=30'}`;
  panel.dataset.mediana=r.mediana;panel.dataset.minimo=r.minimo;
 }};
}
