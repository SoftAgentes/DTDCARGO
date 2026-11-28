"""Regresión del PDF real. Uso: python script.py originales nuevos salida.

Requiere PyMuPDF; no usa DB ni servicios. Falla también con el U+2212 original.
"""
import json
import sys
from pathlib import Path
import pymupdf as fitz

originales, nuevos, salida = map(Path, sys.argv[1:])
salida.mkdir(parents=True, exist_ok=True)
resultados = []


def tramos(doc):
    return [[s for b in p.get_text('dict')['blocks'] if 'lines' in b
             for l in b['lines'] for s in l['spans']] for p in doc]


for nombre, cantidad in [('estado-cero', 1), ('estado-notas', 1), ('estado-multipagina', 85),
                         ('factura-cero', 0), ('factura-pendiente', 0), ('factura-multipagina', 0)]:
    a = fitz.open(originales / (nombre + '.pdf'))
    b = fitz.open(nuevos / (nombre + '.pdf'))
    assert len(a) == len(b), nombre
    ta, tb = tramos(a), tramos(b)
    assert sum(s['text'].count('\x12') for p in ta for s in p) == cantidad
    assert '\x12' not in ''.join(p.get_text() for p in b), nombre
    abonos = []
    for pagina, (pa, pb) in enumerate(zip(ta, tb)):
        # El glifo original sin tinta se extrae en un tramo separado y solapado.
        unidos = []
        i = 0
        while i < len(pa):
            sa = pa[i]
            if sa['text'] == '\x12':
                importe = pa[i+1]
                assert sa['origin'] == importe['origin']
                sa = {**importe, 'text': '\x12' + importe['text']}
                i += 1
            unidos.append(sa)
            i += 1
        pa = unidos
        assert len(pa) == len(pb), (nombre, pagina)
        for sa, sb in zip(pa, pb):
            if '\x12' in sa['text']:
                assert sb['text'] == sa['text'].replace('\x12', '-'), (nombre, sb)
                assert sb['bbox'][2:] == sa['bbox'][2:], (nombre, 'anclaje derecho')
                abonos.append((pagina, sa, sb))
            else:
                assert sa == sb, (nombre, pagina, sa, sb)
        if nombre.startswith('factura'):
            assert a[pagina].get_pixmap().samples == b[pagina].get_pixmap().samples
    assert len(abonos) == cantidad
    # Primera y última fila: origen explícito y render monocromo a 3x.
    for indice in sorted(set([0, len(abonos)-1])) if abonos else []:
        pagina, sa, sb = abonos[indice]
        rect = fitz.Rect(40, sa['bbox'][1]-7, 553, sa['bbox'][3]+7)
        for corte, doc in [('antes', a), ('despues', b)]:
            doc[pagina].get_pixmap(matrix=fitz.Matrix(3,3), clip=rect, colorspace=fitz.csGRAY).save(
                salida / f'{nombre}-p{pagina+1}-fila{indice+1}-{corte}.png')
    resultados.append({'pdf': nombre, 'paginas': len(b), 'abonos': cantidad,
                       'control18Despues': 0, 'otrosTramosIdenticos': True,
                       'recortes': [{'pagina': p+1, 'bbox': s['bbox']} for p,s,_ in abonos]})

for moneda in ['USD', 'VES']:
    for monto, esperado in [('250.25', '250,25'), ('0', '0,00')]:
        doc = fitz.open(nuevos / f'contrato-{moneda}-{monto}.pdf')
        texto = ''.join(p.get_text() for p in doc)
        assert '\x12' not in texto
        filas = [s['text'] for p in tramos(doc) for s in p]
        assert f'-{moneda} {esperado}' in filas, filas
        assert f'{moneda} 1.234,50' in filas  # cargo sin prefijo
        assert f'{moneda} -12,50' in filas  # saldo negativo conserva su signo
        assert f'{moneda} {esperado}' in filas  # total abonado sin prefijo
        resultados.append({'contrato': f'{moneda}-{monto}', 'paso': True})

(salida / 'resultado.json').write_text(json.dumps(resultados, ensure_ascii=False, indent=2), encoding='utf-8')
print('PASÓ: seis documentos y cuatro contratos USD/VES/cero; texto, geometría y facturas raster equivalentes.')
