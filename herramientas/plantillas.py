"""Convierte los formatos de Solmei en plantillas para la app.

Uso: python3 -I herramientas/plantillas.py FORMATO_DE_PROPUESTA.docx LM_Y_COT.xlsm datos/plantillas

- propuesta-solmei.docx: el formato Word con los datos del ejemplo cambiados por marcas «CAMPO»
  y renglones de lista «L:lista» que la app repite (core.js, App.propuestaWord).
- lm-cot.xlsm: copia del Excel sin cambios; la app escribe directo en sus celdas (App.excelLmCot).
Las dos salen a datos/, que no se sube a GitHub.
"""
import re, shutil, sys, zipfile

def bloques(body):
    return [m for m in re.finditer(r'<w:p[ >].*?</w:p>|<w:tbl>.*?</w:tbl>', body, re.S)]

def poner(b, textos):
    ts = list(re.finditer(r'(<w:t(?: [^>]*)?>)([^<]*)(</w:t>)', b))
    assert len(ts) == len(textos), (len(ts), textos, [t.group(2) for t in ts])
    out, k = [], 0
    for t, nuevo in zip(ts, textos):
        out.append(b[k:t.start()]); tag = t.group(1)
        if 'xml:space' not in tag: tag = tag[:-1] + ' xml:space="preserve">'
        out.append(tag + nuevo + t.group(3)); k = t.end()
    out.append(b[k:]); return ''.join(out)

def lista(b, clave):
    ts = list(re.finditer(r'<w:t(?: [^>]*)?>[^<]*</w:t>', b))
    return poner(b, ['«L:' + clave + '»'] + [''] * (len(ts) - 1))

def docx(src, dst):
    zi = zipfile.ZipFile(src)
    x = zi.read('word/document.xml').decode('utf8')
    a = x.index('<w:body>') + 8
    head, body = x[:a], x[a:]
    bl = bloques(body)
    txt = {i: m.group(0) for i, m in enumerate(bl)}
    cambios = {
        6: lambda b: poner(b, ['       “', '«TITULO»', '” ']),
        18: lambda b: poner(b, ['E', 'mpresa', ': ', '«EMPRESA»', '']),
        19: lambda b: poner(b, [' ', 'Dirección de empresa', ':', ' ', '«DIRECCION»', '', '']),
        20: lambda b: poner(b, ['Atención:', ' ', '«ATENCION»', '', '', '']),
        21: lambda b: poner(b, ['E-mail:', ' ', '«EMAIL»', '', '', '']),
        24: lambda b: poner(b, ['«FECHA»', '', '', '', '', '']),
        25: lambda b: poner(b, ['PROPUESTA ', 'Nª', ': ', '«FOLIO»', '', '', '', '', '']),
        32: lambda b: poner(b, ['       ‘', '«SUBTITULO»', '’ ']),
        49: lambda b: lista(b, 'consideraciones'),
        50: lambda b: poner(b, ['Alcance del proyecto:']),
        51: lambda b: lista(b, 'alcance'),
        58: lambda b: lista(b, 'seguridad'),
        65: lambda b: lista(b, 'materiales'),
        83: lambda b: lista(b, 'documentacion'),
        89: lambda b: poner(b, ['$', '«TOTAL»', ' +', ' ', 'IVA']),
        92: lambda b: poner(b, ['$«POLIZA» ', '+ IVA']),
        96: lambda b: poner(b, ['$', '«TOTALPROP»', ' + IVA']),
        105: lambda b: lista(b, 'pago'),
        109: lambda b: poner(b, ['El tiempo de entrega estimado para la realización del proyecto es de ', '«SEMANAS» semanas ', 'hábiles', ' a partir de recibir el anticipo.']),
        110: lambda b: lista(b, 'entrega'),
        127: lambda b: poner(b, ['Esta cotización tiene vigencia de «VIGENCIA» días a partir de la fecha de envío', '.']),
        130: lambda b: poner(b, ['Garantía de «GARANTIA» meses contra defectos de fabricación (Estructura y mecanismo).']),
    }
    quitar = {52, 53, 54, 55, 56, 59, 60, 61, 66, 67, 68, 84, 85, 106, 111, 112}
    esperado = {48: 'Consideraciones', 63: 'Materiales y equipos considerados', 81: 'Documentación para usuario', 103: 'Método de pago:', 108: 'Tiempo de entrega:', 129: 'Garantía'}
    for i, t in esperado.items():
        assert t in ''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>', txt[i])), (i, t)
    out, k = [], 0
    for i, m in enumerate(bl):
        out.append(body[k:m.start()]); k = m.end()
        if i in quitar: continue
        b = m.group(0)
        if i in cambios: b = cambios[i](b)
        if i == 141:  # firmas: el ingeniero de aplicaciones es quien atendió
            b = re.sub(r'<w:hyperlink [^>]*>(.*?)</w:hyperlink>', lambda h: h.group(1) if 'karen' in h.group(1) else h.group(0), b, flags=re.S)
            ts = re.findall(r'<w:t(?: [^>]*)?>([^<]*)</w:t>', b)
            nuevos = ['«ING_NOMBRE»' if t == 'Ing. Ana Karen Torres Pérez' else '«ING_EMAIL»' if t == 'karen.torres@solmeiautomation.com' else '«ING_CEL»' if t == '444 261 8889' else t for t in ts]
            b = poner(b, nuevos)
        out.append(b)
    out.append(body[k:])
    doc = head + ''.join(out)
    zo = zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED)
    for it in zi.infolist():
        data = zi.read(it.filename)
        if it.filename == 'word/document.xml': data = doc.encode('utf8')
        elif it.filename == 'word/settings.xml':
            s = data.decode('utf8')
            if '<w:updateFields' not in s: s = re.sub(r'(<w:settings[^>]*>)', r'\1<w:updateFields w:val="true"/>', s, 1)
            data = s.encode('utf8')
        elif it.filename == 'word/media/image7.emf' or it.filename.startswith('docProps/'):
            pass
        zo.writestr(it, data)
    zo.close()

if __name__ == '__main__':
    word, excel, carpeta = sys.argv[1:4]
    docx(word, carpeta + '/propuesta-solmei.docx')
    shutil.copyfile(excel, carpeta + '/lm-cot.xlsm')
    print('listo')
