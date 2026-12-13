"""Adaptador de presentación: observa salidas de simular, sin cambiar gemelo.

Interceptores temporales (siempre restaurados) exponen el detalle que api.py
ya solicita y los GJ que energia.emisiones ya devuelve. No se repite el solver.
Pasante acumulado: misma definición usada en molienda.pasante, líneas 34-35.
"""
import json
import numpy as np
import yaml
from gemelo import api, escenarios, energia


def calcular_web(entradas):
    if 'curvas_lote' in entradas:
        return {'curvas_lote': calcular_curvas_lote(**entradas['curvas_lote'])}
    if 'escenario_lote' in entradas:
        return {'escenario_lote': calcular_escenario_lote(**entradas['escenario_lote'])}
    if 'tonelaje_t' in entradas:
        return calcular_lote_web(entradas['tonelaje_t'])
    detalle = {}
    evaluar_original, emisiones_original = escenarios.evaluar, energia.emisiones

    def observar_evaluar(*args, **kwargs):
        r = evaluar_original(*args, **kwargs)
        detalle['estado'] = r.get('_detalle', {}).get('estacionario')
        detalle['configuracion'] = r.get('_detalle', {}).get('configuracion')
        return r

    def observar_emisiones(*args, **kwargs):
        r = emisiones_original(*args, **kwargs)
        detalle['energia_GJ'] = r[1]
        return r

    try:
        escenarios.evaluar, energia.emisiones = observar_evaluar, observar_emisiones
        resultado = api.simular(entradas)
    finally:
        escenarios.evaluar, energia.emisiones = evaluar_original, emisiones_original
    graficos = {}
    if resultado['estado'] == 'calculado':
        e = detalle['estado']
        f = e['producto'] / e['producto'].sum()
        graficos = dict(tamano_um=e['xu'].tolist(),
                        pasante_fraccion=np.cumsum(f[::-1])[::-1].tolist(),
                        energia_GJ=detalle['energia_GJ'])
    vista3d = {}
    if resultado['estado'] == 'calculado':
        nominal = yaml.safe_load((api.CONFIG / 'circuito_ref.yaml').read_text(encoding='utf8'))
        molinos = []
        for i, potencia in enumerate(resultado['potencia_por_molino']):
            n = nominal['molinos'][i]
            diametro_interior = potencia['D_interior_m']
            molinos.append(dict(id=potencia['molino'], rotulo=n['nombre'].replace('MARCY ', ''),
                                D_m=n['D_m'], L_m=n['L_m'], D_interior_m=diametro_interior,
                                B_mm=n['B_mm'], Vp=entradas['Vp'], Cs=entradas['Cs'],
                                en_marcha=potencia['en_marcha'], rpm=potencia['rpm'], omega_rad_s=potencia['omega_rad_s'],
                                potencia_kW=potencia['potencia_kW'],placa_kW=potencia['placa_kW'],
                                caudal_tph=potencia['caudal_descarga_tph'],P80_um=potencia['P80_descarga_um'],solidos_pct=potencia['solidos_pct']))
        vista3d = dict(molinos=molinos, topologia=nominal.get('topologia', 'serie'),
                       fuente_dimensiones='gemelo/config/circuito_ref.yaml',forros=resultado['forros'],
                       fuente_rpm=api.velocidad_molino_rpm.__doc__.split('\n')[0],corrientes=resultado['corrientes'],
                       alertas=resultado['alertas'],indicadores=dict(P80_um=resultado['P80_um'],kWh_t=resultado['kWh_t']),
                       recuperacion=dict(Au_g_mes=resultado['Au_g_mes'],fraccion_Au=resultado['recuperacion_Au'],
                                         concentrado_Cu_t_mes=resultado['concentrado_Cu_t_mes']),ley_cabeza_g_t=entradas['ley_au_gpt'])
    presentacion = {}
    if resultado['estado'] == 'calculado':
        r = resultado
        # Estados descriptivos de las alertas existentes; no son umbrales físicos nuevos.
        alertas = []
        for texto in r['alertas']:
            electrica = 'supera' in texto
            accion = ('Revise carga, motores y método de arranque con personal competente; el método real no está verificado.'
                      if electrica else 'Revise el supuesto indicado y las limitaciones antes de comparar escenarios.')
            alertas.append(dict(texto=texto, gravedad='malo' if electrica else 'aviso', accion=accion))
        campos = [('P80_um', 'P80 del producto', 'µm'), ('kWh_t', 'Energía específica', 'kWh/t'),
                  ('potencia_total_kW', 'Potencia de molienda', 'kW'), ('recuperacion_Au', 'Recuperación de oro', 'fracción'),
                  ('gCO2_gAu', 'Intensidad de emisiones', 'g CO₂/g Au'), ('USD_t', 'Costo por tonelada', 'USD/t'),
                  ('USD_oz', 'Costo por onza recuperada', 'USD/oz Au')]
        kpis = [dict(campo=k, titulo=t, unidad=u, valor=r[k], estado='calculado', contexto='Estacionario') for k,t,u in campos]
        kpis[2]['estado'] = 'aviso' if any(m['potencia_kW'] > m['placa_kW'] for m in r['potencia_por_molino']) else 'calculado'
        kpis[2]['contexto'] = ' · '.join(m['molino']+': '+format(m['potencia_kW'], '.2f')+' / '+str(m['placa_kW'])+' kW placa' for m in r['potencia_por_molino'])
        presentacion = dict(alertas=alertas, kpis=kpis, caudal_tph=entradas['caudal_tph'],
            aviso_costos='Estimación para comparar escenarios, no factura ni decisión de inversión. Combustibles en terminal, sin flete ni margen; periodo '+nominal['costos']['diesel_USD_gal']['periodo']+' (oct–nov 2026). Demanda media como aproximación, sin penalizaciones ni comercialización. Oro: Kitco, referencia no oficial; no es precio de venta garantizado.',
            estado='En marcha' if any(m['en_marcha'] for m in r['potencia_por_molino']) else 'Detenido',
            ecuaciones=[dict(texto='e = E / M = '+format(r['kWh_t'], '.3f')+' kWh/t', fuente='Definición energía / masa; fuentes y reservas en Ecuaciones y fuentes.'),
                        dict(texto='Recuperación Au: '+format(r['recuperacion_Au'], '.4f')+'; ley '+str(entradas['ley_au_gpt'])+' g/t', fuente='Stewart 2006, p.386 ec.(2), forma respaldada previamente; sin verificar de nuevo en T48. Coeficientes calibrados, sin efecto de P80.'),
                        dict(texto='n = Cs × 42,3 / √(D − 2e − d): '+ ' · '.join(m['molino']+' '+format(m['rpm'], '.3f')+' rpm; Cs='+str(entradas['Cs'])+', D='+str(nominal['molinos'][i]['D_m'])+' m, e='+str(r['forros']['espesor_m'])+' m, d='+str(nominal['molinos'][i]['B_mm']/1000)+' m' for i,m in enumerate(r['potencia_por_molino'])), fuente=api.velocidad_molino_rpm.__doc__.split('\n')[0])])
    return dict(resultado=resultado, graficos=graficos, vista3d=vista3d, presentacion=presentacion)


def calcular_lote_web(tonelaje):
    from gemelo import lote
    l = lote.calcular(tonelaje)
    c = api.cargar_contexto()
    cfg = c['configuracion_calibrada']
    e = dict(caudal_tph=l['tasa_tph'], horas_operacion=698.4, molinos_en_marcha=['A','B'],
             dureza=1., Vp=cfg['molinos'][0]['Vp'], Cs=cfg['molinos'][0]['Cs'],
             ley_au_gpt=l['ley_au_gpt'], fuente_energia='diesel', factor_electrico='historico_25_55',
             tarifa_USD_kWh=cfg['costos']['energia_USD_kWh']['valor'], metodo_arranque='desconocido')
    d = calcular_web(e)
    r = d['resultado']
    escala = tonelaje / (l['tasa_tph']*698.4)
    r.update(Au_g_mes=l['oro_g'], concentrado_Cu_t_mes=l['concentrado_t'],
             CO2_por_fuente_kg={k:l['CO2_'+n+'_kg'] for k,n in [('elec','electrico'),('diesel','diesel'),('glp','glp')]},
             CO2_total_kg=sum(l['CO2_'+n+'_kg'] for n in ['electrico','diesel','glp']),
             metodo_arranque='variador de frecuencia',
             semantica_fuente_energia='Diésel de transporte. GLP base Excel (kg): secado/tostación y fundición; la lectura del informe S1-2020 está en galones y no se convierte.',
             nota_arranque='Variador de frecuencia — pico no evaluado (sin factor en fuente leída). Confirmar en visita.')
    d['vista3d']['recuperacion'].update(Au_g_mes=l['oro_g'], concentrado_Cu_t_mes=l['concentrado_t'],
        periodo='lote', Cu_fino_t=l['cobre_t'], ley_concentrado=l['ley_concentrado'], nota_cobre=l['cobre_nota'])
    d['graficos']['energia_GJ'] = {k:v*escala for k,v in d['graficos']['energia_GJ'].items()}
    p = d['presentacion']
    campos = [('energia_electrica_kWh','Energía eléctrica','kWh'),('kWh_t','Energía específica','kWh/t'),
              ('tiempo_h','Tiempo del lote','h'),('oro_g','Oro recuperado','g'),
              ('concentrado_t','Concentrado de cobre','t'),('cobre_t','Cobre fino','t'),
              ('diesel_gal','Diésel de transporte','gal'),('glp_kg','GLP base Excel · secado/tostación y fundición','kg'),
              ('CO2_electrico_kg','CO₂-eq eléctrico','kg'),('CO2_diesel_kg','CO₂ diésel','kg'),
              ('CO2_glp_kg','CO₂ GLP base Excel','kg'),('kgCO2_t','Emisiones específicas · GLP base Excel','kg/t')]
    p['kpis'] = [dict(campo=k,titulo=t,unidad=u,valor=l[k],estado='calculado',contexto='Lote') for k,t,u in campos]
    next(k for k in p['kpis'] if k['campo']=='tiempo_h')['contexto'] = 'Lote · ocupación supuesta, sin horas medidas'
    next(k for k in p['kpis'] if k['campo']=='oro_g')['contexto'] = 'Lote · sin efecto del P80'
    for kpi in p['kpis']:
        if kpi['campo'] in ('energia_electrica_kWh', 'kWh_t', 'CO2_electrico_kg', 'kgCO2_t'):
            kpi['contexto'] = 'Referencia rebose; ambos casos en tabla, descarga no confirmada'
    for kpi in p['kpis']:
        if kpi['campo'] in ('concentrado_t', 'cobre_t'):
            kpi['contexto'] = 'Lote · par publicado Vinnett 2022; traslado de escala no validado'
    p['ecuaciones'] = [dict(texto='t = lote / tasa calculada a partir de toneladas y días medidos',fuente=l['tasa_origen']),
        dict(texto=l['cobre_nota'],fuente=l['cobre_fuentes']),
        dict(texto='Pulpa = mineral + agua; sólidos en peso calculados como rango',fuente=l['pulpa_fuente'])]
    r['transparencia'] = dict(
        Supuestos='Llenado 0,40; velocidad 0,75; densidad de carga 4,6 t/m³ y diámetro interior casco−0,15 m (MILLCALC 2004); eficiencia motor 0,945 (referencia normativa IEC, no medición); tanques iguales: supuestos del modelo, no mediciones.',
        Limitaciones='Sombra digital; oro sin efecto de P80. Cobre: par publicado Vinnett 2022, celdas industriales mayores y P80 no documentado; traslado de escala no validado. Brechas ECMP de dos casos, descarga no confirmada. Sin uso para control de planta o inversión.',
        alcance_lote='Incluye diésel de transporte y GLP de secado/tostación y fundición. Plantas 3 y 4 excluidas de validación del molino de bolas: usan trapiche (molino chileno).',
        electricidad='FE 25,55 kg CO₂-eq/GJ, redondeo de MEM/CENACE, Informe SNI 2022 (2023), pp.9,26–27, 0,0920 t/MWh; junto a Moya et al. (2025).',
        tiempo=l['tasa_origen'], GLP=l['glp_nota'], energia_lote='Escalado de la intensidad E0 por masa; misma asignación de carga base por tonelada del mes de referencia. Tiempo es duración efectiva, sin espera ni arranque.')
    d['lote'] = l
    return d


def sensibilidad_json(texto):
    """15 puntos de simular(); solo cambia la entrada seleccionada, nunca ajusta el modelo."""
    peticion = json.loads(texto)
    entradas, eje = peticion['entradas'], peticion['eje']
    if eje not in ('caudal_tph', 'Vp', 'ley_au_gpt'):
        raise ValueError('Eje no admitido')
    rango = api.cargar_contexto()['rango_de_uso_del_modelo'][eje]
    puntos = []
    valores = np.linspace(rango['min'], rango['max'], 15)
    if 'indice' in peticion:
        valores = [valores[peticion['indice']]]
    for x in valores:
        r = api.simular(dict(entradas, **{eje: float(x)}))
        puntos.append(dict(x=float(x), kWh_t=r['kWh_t'], P80_um=r['P80_um'], alerta=any('supera' in a for a in r['alertas'])))
    if peticion.get('indice', 0) != 0:
        return json.dumps(dict(puntos=puntos), allow_nan=False)
    actual = api.simular(entradas)
    return json.dumps(dict(eje=eje, unidad=rango['unidad'], puntos=puntos,
        actual=dict(x=entradas[eje], kWh_t=actual['kWh_t'], P80_um=actual['P80_um'])), allow_nan=False)


def ejecutar_json(texto):
    return json.dumps(calcular_web(json.loads(texto)), allow_nan=False)


def calcular_escenario_lote(tonelaje_t, descarga='rebose', variacion='E0', caudal_tpd=None):
    """T65: tabla del solver existente por masa, descarga y variación E0–E3."""
    import copy, math
    from types import SimpleNamespace
    from gemelo import lote, datos_campo as D
    if not isinstance(tonelaje_t, (int, float)) or isinstance(tonelaje_t, bool) or not math.isfinite(tonelaje_t) or not 1 <= tonelaje_t <= 26000:
        raise ValueError('Tonelaje fuera del rango 1–26000 t')
    variaciones=json.loads((api.CONFIG/'escenarios_tesis.json').read_text(encoding='utf8'))['variaciones']
    if descarga not in ('rebose','parrilla_nivel_bajo_humeda') or variacion not in variaciones:
        raise ValueError('Descarga o variación fuera del catálogo')
    contexto=api.cargar_contexto();cfg=copy.deepcopy(contexto['configuracion_calibrada']);cfg['tipo_descarga']=descarga
    f=lote.constantes();b=dict(contexto['mes_base']);b.update(Q_tpd=f['tasa_tph']*24*cfg['ocupabilidad'],ley_gpt=f['ley_au_gpt'],diesel_gal_t=f['diesel_gal_t'],glp_kg_t=f['glp_kg_t'])
    g=SimpleNamespace(plantas={'circuito 5':(None,cfg)},e=cfg['emisiones'])
    opciones=dict(variaciones[variacion])
    if caudal_tpd is not None:
        limites=json.loads((api.CONFIG/'escenarios_tesis.json').read_text(encoding='utf8'))
        if not isinstance(caudal_tpd,(int,float)) or isinstance(caudal_tpd,bool) or not math.isfinite(caudal_tpd) or not limites['minimo']['Q_tpd'] <= caudal_tpd <= limites['maximo']['Q_tpd']:
            raise ValueError('Caudal fuera de los extremos medidos')
        opciones['f_Q']=caudal_tpd/b['Q_tpd']
    r=escenarios.evaluar(g,b,contexto['P_base_kW'],contexto['e_aux_kWh_t'],**opciones);factor=tonelaje_t/r['t_mes']
    l=lote.calcular(min(tonelaje_t,10000));factor_l=tonelaje_t/l['tonelaje_t']
    fila=dict(tonelaje_t=tonelaje_t,descarga=descarga,variacion=variacion,
        energia_molino_kWh=r['E_molienda_MWh']*1000*factor,energia_kWh=r['E_elec_MWh']*1000*factor,kWh_t=r['kWh_t'],
        tiempo_h=tonelaje_t/(r['Q_tpd']/24/cfg['ocupabilidad']),Au_g=r['Au_g_mes']*factor,
        concentrado_t=l['concentrado_t']*factor_l,Cu_fino_t=l['cobre_t']*factor_l,
        diesel_gal=f['diesel_gal_t']*tonelaje_t,GLP_kg=f['glp_kg_t']*tonelaje_t,
        CO2_electrico_kg=r['CO2_elec_kg']*factor,CO2_diesel_kg=r['CO2_diesel_kg']*factor,CO2_GLP_kg=r['CO2_glp_kg']*factor,
        CO2_total_kg=r['tCO2_mes']*1000*factor,kgCO2_t=r['kgCO2_t'],P80_um=r['P80_um'])
    # Misma convención D9 de simulador.emisiones, agregada a S1-2020.
    fraccion_au=sum(D.t_au)/(sum(D.t_au)+sum(D.t_cu))
    fila.update(fraccion_masa_Au=fraccion_au,fraccion_masa_Cu=1-fraccion_au,
        CO2_asignado_Au_kg=fila['CO2_total_kg']*fraccion_au,CO2_asignado_Cu_kg=fila['CO2_total_kg']*(1-fraccion_au))
    precios=cfg['reparto_economico']['precios'][str(cfg['reparto_economico']['anio_base'])]
    # Valor bruto de metales: identidad valor = cantidad × precio (no modelo de mercado).
    valor_au=fila['Au_g']/31.1034768*precios['oro_USD_oz']
    valor_cu=fila['Cu_fino_t']*precios['cobre_USD_t']
    fa=valor_au/(valor_au+valor_cu)
    fila.update(valor_Au_USD=valor_au,valor_Cu_USD=valor_cu,fraccion_valor_Au=fa,
        fraccion_valor_Cu=1-fa,CO2_economico_Au_kg=fila['CO2_total_kg']*fa,
        CO2_economico_Cu_kg=fila['CO2_total_kg']*(1-fa))
    if caudal_tpd is not None:
        fila.update(caudal_tpd=r['Q_tpd'],recuperacion_Au_pct=r['R_Au_pct'],kWh_gAu=r['kWh_gAu'])
    return fila


def calcular_curvas_lote(tonelaje_t=1000):
    """Muestreo del solver existente; interpolación de ejes, sin ecuaciones físicas nuevas."""
    cfg=json.loads((api.CONFIG/'escenarios_tesis.json').read_text(encoding='utf8'))
    series={'tonelaje':[], 'caudal':[], 'tesis':[]}
    for descarga in ('rebose','parrilla_nivel_bajo_humeda'):
        base=calcular_escenario_lote(1,descarga)
        intensivas={'kWh_t','kgCO2_t','P80_um','fraccion_masa_Au','fraccion_masa_Cu','fraccion_valor_Au','fraccion_valor_Cu'}
        for masa in np.linspace(1,26000,12):
            # Aplicación de la misma proporcionalidad extensiva comprobada en P-058b.
            series['tonelaje'].append({k:float(v*masa) if isinstance(v,(int,float)) and k not in intensivas else v for k,v in base.items()})
        for q in np.linspace(cfg['minimo']['Q_tpd'],cfg['maximo']['Q_tpd'],10):
            series['caudal'].append(calcular_escenario_lote(tonelaje_t,descarga,caudal_tpd=float(q)))
        for variacion in cfg['variaciones']:
            series['tesis'].append(calcular_escenario_lote(tonelaje_t,descarga,variacion))
    return series


def medir_dinamico():
    """Campana COVID completa de RG-003; media descriptiva de seis meses."""
    import time
    from types import SimpleNamespace
    from gemelo.planta import Planta
    from gemelo.validacion_dinamica import v2_covid
    c = api.cargar_contexto()
    g = SimpleNamespace(plantas={'circuito 5': (Planta(c['configuracion_calibrada']), c['configuracion_calibrada'])})
    inicio = time.perf_counter()
    tabla, _, _ = v2_covid(g, c['P_base_kW'])
    ms = (time.perf_counter() - inicio) * 1000
    return json.dumps(dict(tiempo_ms=ms, pasos_mensuales=len(tabla), ms_por_paso=ms/len(tabla),
                           descripcion='v2_covid: seis pasos mensuales continuos, mismo codigo que RG-003',
                           supera_2s_por_paso=ms/len(tabla)>2000))
