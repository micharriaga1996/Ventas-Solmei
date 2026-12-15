"""Genera los datos reales de la app a partir de los Excel de Solmei.

Uso:
  python3 herramientas/importar_excel.py BASE_DE_PRECIOS.xlsx LM_Y_COT.xlsm datos/

Escribe datos/base.json (empresas, contactos, personal, tarifas y márgenes) y
datos/materiales.json (base de precios). Si existe datos/ajustes.json, toma de ahí viáticos,
transporte y correcciones de correos o nombres. La carpeta datos/ no se sube a git.
"""
import json
import os, re, sys, unicodedata, warnings
from datetime import datetime
import openpyxl

warnings.filterwarnings('ignore')


def limpio(v):
    return re.sub(r'\s+', ' ', str(v)).strip() if v not in (None, '') else ''


def clave_txt(s):
    s = unicodedata.normalize('NFD', limpio(s).lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]', '', s)


def slug(s, n=40):
    s = unicodedata.normalize('NFD', limpio(s).lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:n]


def pct(v):
    try:
        return round(float(v) * 100, 2)
    except (TypeError, ValueError):
        return 0


# Empresas que en la hoja de contactos se escriben distinto que en la de empresas.
ALIAS = {
    'airtecserviciossadecv': 'airtec',
    'ball': 'ballaerosolpackagingmexicosadecv',
    'saintgobain': 'saintgobaingypsumsadecv',
}
CLAVES_EXTRA = {'joysonquin': 'JOY'}
UNIDAD_MO = {'tecnicoenplanta': 'dia', 'ayudanteplanta': 'dia', 'tecnicoentallersolmei': 'dia', 'ayudanteentallersolmei': 'dia',
             'serviciosterciarios': 'libre'}
# Correcciones y tarifas que no vienen en las columnas del Excel. Se leen de <destino>/ajustes.json (fuera de git):
# {"viaticos": [...], "transporte": [...], "correos": {"malo": "bueno"}, "nombres": {"correo": "Nombre"}}
AJUSTES = {}


def leer_lm(path):
    wb = openpyxl.load_workbook(path, data_only=True)
    ws = wb['BASE DE DATOS']

    def filas(cols, r0=4):
        for r in range(r0, ws.max_row + 1):
            v = [ws[f'{c}{r}'].value for c in cols]
            if any(limpio(x) for x in v):
                yield v

    empresas, por_clave = [], {}
    for nombre, clave, gastos, desc in filas('MNOP'):
        if not limpio(nombre):
            continue
        k = clave_txt(nombre)
        e = {'id': slug(nombre), 'nombre': limpio(nombre), 'clave': limpio(clave) or CLAVES_EXTRA.get(k, ''),
             'marketing': pct(gastos), 'colchon': pct(desc), 'activo': True}
        empresas.append(e)
        por_clave[k] = e
    contactos, usados = [], set()
    for emp, nombre, depto, email in filas('RSTU'):
        k = clave_txt(emp)
        k = ALIAS.get(k, k)
        e = por_clave.get(k)
        if not e:
            e = {'id': slug(emp), 'nombre': limpio(emp), 'clave': CLAVES_EXTRA.get(k, ''), 'marketing': 0, 'colchon': 0, 'activo': True}
            empresas.append(e)
            por_clave[k] = e
        cid = 'c-' + slug(e['id'], 16) + '-' + slug(nombre, 24)
        while cid in usados:
            cid += 'x'
        usados.add(cid)
        contactos.append({'id': cid, 'empresaId': e['id'], 'nombre': limpio(nombre), 'departamento': limpio(depto), 'email': limpio(email), 'activo': True})

    personal = {}
    for nombre, cel, email in filas('IJK'):
        email = limpio(email).replace('mailto:', '')
        email = AJUSTES.get('correos', {}).get(email, email)
        nombre = limpio(nombre) or AJUSTES.get('nombres', {}).get(email.lower(), '') or email.split('@')[0].replace('.', ' ').title()
        if email:
            personal[email.lower()] = {'nombre': nombre, 'celular': limpio(cel), 'email': email}
    wp = wb['BD PERSONAL']
    for r in range(4, wp.max_row + 1):
        nombre, email = limpio(wp[f'A{r}'].value), limpio(wp[f'B{r}'].value)
        if email and email.lower() not in personal:
            personal[email.lower()] = {'nombre': nombre, 'celular': '', 'email': email}
    pers = []
    for p in personal.values():
        p['nombre'] = re.sub(r'([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])', r'\1 \2', p['nombre'])
        p['id'] = slug(p['email'].split('@')[0])
        p['activo'] = True
        pers.append(p)
    pers.sort(key=lambda p: clave_txt(p['nombre'].replace('Ing. ', '')))

    mano = []
    for concepto, monto in filas('CD'):
        if not limpio(concepto):
            continue
        k = clave_txt(concepto)
        mano.append({'id': slug(concepto.replace('programaion', 'programacion')), 'concepto': limpio(concepto).replace('programaion', 'programación'),
                     'monto': float(monto or 0), 'unidad': UNIDAD_MO.get(k, 'hora')})
    empresas.sort(key=lambda e: clave_txt(e['nombre']))
    return {
        'empresas': empresas, 'contactos': contactos, 'personal': pers, 'manoObra': mano,
        'viaticos': AJUSTES.get('viaticos', []),
        'transporte': AJUSTES.get('transporte', []),
        'margenes': {'ganancia': 30, 'riesgo': 10},
    }


CATS = {'Eléctrico': 0, 'Mecánico / Neumático / Hidráulico': 1}


def leer_precios(path):
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    aumento = 3.9
    for fila in wb['PARAMETROS'].iter_rows(min_row=1, max_row=10, values_only=True):
        if fila and fila[0] and 'Aumento proyectado' in str(fila[0]):
            aumento = pct(fila[1])
    out = []
    for r in wb['BASE DE PRECIOS'].iter_rows(min_row=2, values_only=True):
        if not r[0]:
            continue
        fecha = r[15].strftime('%Y-%m-%d') if isinstance(r[15], datetime) else limpio(r[15])
        out.append([r[0], CATS.get(r[1], 2), limpio(r[2]).lstrip('"'), limpio(r[3]), limpio(r[4]), limpio(r[7]),
                    round(float(r[8] or 0), 2), round(float(r[9] or 0), 2), limpio(r[11]), r[12] or 0, r[13] or 0,
                    limpio(r[14]), fecha, limpio(r[16]), limpio(r[17]), pct(r[19]) if r[19] not in (None, '') else None])
    return out, aumento


if __name__ == '__main__':
    precios, lm, destino = sys.argv[1], sys.argv[2], sys.argv[3].rstrip('/')
    if os.path.exists(destino + '/ajustes.json'):
        AJUSTES.update(json.load(open(destino + '/ajustes.json', encoding='utf-8')))
    base = leer_lm(lm)
    mats, aumento = leer_precios(precios)
    base['aumento2027'] = aumento
    base['generado'] = datetime.now().strftime('%Y-%m-%d')
    campos = ['id', 'categoria', 'descripcion', 'modelo', 'marca', 'proveedor', 'precio2026', 'precioMin', 'moneda', 'usd',
              'veces', 'folio', 'fecha', 'entrega', 'clientes', 'pctEspecifico']
    json.dump(base, open(destino + '/base.json', 'w'), ensure_ascii=False, indent=1)
    json.dump({'campos': campos, 'categorias': ['Eléctrico', 'Mecánico / Neumático / Hidráulico', 'Otros'], 'filas': mats},
              open(destino + '/materiales.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(base['empresas']), 'empresas,', len(base['contactos']), 'contactos,', len(base['personal']), 'personas,',
          len(base['manoObra']), 'conceptos de mano de obra,', len(mats), 'renglones de materiales')
