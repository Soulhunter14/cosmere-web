"""Hoja de muestras de mapkit: todas las texturas del catálogo y todos los objetos, con su nombre.
Uso: python scripts/mapas/catalogo.py   → scripts/mapas/catalogo.webp (lleva arte del libro: está en .gitignore)."""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mapkit import MERCANCIAS, TEXTURAS, Mapa, arte, fuente_letra  # noqa: E402

AQUI = Path(__file__).resolve().parent
W = 1400

# ---- texturas
celdas = []
for nombre, (fuente, caja, _, nota) in TEXTURAS.items():
    try:
        t = arte(nombre).copy()
    except Exception as e:                      # falta la fuente en este equipo
        t = Image.new('RGB', (300, 120), (60, 30, 30))
        nota = f'NO DISPONIBLE: {e}'
    tam = f'{t.size[0]} × {t.size[1]}'
    t.thumbnail((440, 300))
    celdas.append((nombre, tam, nota, t))
alto_fila = 380
filas = (len(celdas) + 2) // 3
hoja_tex = Image.new('RGB', (W, 70 + filas * alto_fila), (30, 26, 24))
d = ImageDraw.Draw(hoja_tex)
d.text((24, 16), 'TEXTURAS  ·  m.textura(nombre, caja)  ·  m.pegar(nombre, (x, y))', font=fuente_letra(30), fill=(214, 168, 62))
for k, (nombre, tam, nota, t) in enumerate(celdas):
    x, y = 24 + (k % 3) * 460, 70 + (k // 3) * alto_fila
    hoja_tex.paste(t, (x, y))
    d.text((x, y + 304), f'{nombre}  ({tam})', font=fuente_letra(24), fill=(255, 255, 255))
    palabras, linea, yy = nota.split(' '), '', y + 334
    for p in palabras:                           # nota en dos líneas como mucho
        if d.textlength(linea + ' ' + p, font=fuente_letra(16)) > 430:
            d.text((x, yy), linea, font=fuente_letra(16), fill=(200, 190, 176))
            linea, yy = p, yy + 19
        else:
            linea = (linea + ' ' + p).strip()
    d.text((x, yy), linea, font=fuente_letra(16), fill=(200, 190, 176))

# ---- objetos, sobre empedrado y de día para que se vean
m = Mapa(W, 1010, 'Objetos de mapkit', 'hoja de muestras', semilla=5)
m.textura('empedrado_oscuro', (0, 0, W, 1010))
nombres = [n for n in MERCANCIAS]
for k, n in enumerate(nombres):
    cx, cy = 150 + (k % 5) * 270, 110 + (k // 5) * 230
    m.puesto(cx, cy, mercancia=n, medio_alto=34 if n == 'amuletos' else 59, giro=0)
    m.texto(cx - 116, cy + 68, f"puesto(mercancia='{n}')", tam=20)
y = 110 + ((len(nombres) + 4) // 5) * 230
m.puesto(150, y, mercancia='sacos', lona='recogida', giro=0)
m.texto(34, y + 68, "puesto(lona='recogida')", tam=20)
m.puesto(420, y, mercancia='telas', lona=None, giro=0)
m.texto(304, y + 68, 'puesto(lona=None)', tam=20)
m.puesto(690, y, mira='izq', mercancia='pan', giro=0)
m.texto(574, y + 68, "puesto(mira='izq')", tam=20)
y2 = y + 190
objetos = [('jaula', lambda x: m.jaula(x, y2)), ('perro', lambda x: m.perro((x - 30, y2 - 10), (x + 8, y2 + 4))),
           ('gallina', lambda x: m.gallina(x, y2)), ('haz', lambda x: m.haz(x, y2)), ('tina', lambda x: m.tina(x, y2)),
           ('barril', lambda x: m.barril(x, y2)), ('cajon', lambda x: m.cajon(x, y2)), ('piel', lambda x: m.piel(x - 20, y2 - 22)),
           ('farol', lambda x: m.farol(x, y2, radio=90)), ('farol apagado', lambda x: m.farol(x, y2, encendido=False))]
for k, (n, f) in enumerate(objetos):
    x = 80 + k * 136
    f(x)
    m.texto(x - 50, y2 + 44, n, tam=20)
m.paja((60, y2 + 90, 420, y2 + 150), n=40)
m.texto(60, y2 + 160, 'paja(caja)', tam=20)
m.escalera((520, y2 + 80, 650, y2 + 190), pie='abajo')
m.texto(520, y2 + 196, "escalera(pie='abajo')", tam=20)
m.escalera((760, y2 + 80, 890, y2 + 190), pie='abajo', a_negro=True)
m.texto(760, y2 + 196, 'escalera(a_negro=True)', tam=20)
m.muro((1010, y2 + 110, 1370, y2 + 136))
m.texto(1010, y2 + 196, 'muro(caja)', tam=20)
m.punto(1120, y - 20, 'punto(x, y, leyenda)')
m.flecha(1180, y - 20, 1320, y - 20)
m.rotulo('Rótulo en versalitas', 1180, y + 30, tam=34)
m.ficha(1100, y - 20, 'G', 'rojo')
hoja_obj = m.guardar(str(AQUI / '.catalogo-objetos.webp'))
(AQUI / '.catalogo-objetos.webp').unlink()

hoja = Image.new('RGB', (W, hoja_tex.size[1] + hoja_obj.size[1]), (30, 26, 24))
hoja.paste(hoja_tex, (0, 0))
hoja.paste(hoja_obj, (0, hoja_tex.size[1]))
hoja.save(AQUI / 'catalogo.webp', quality=86, method=6)
print('catalogo', hoja.size, AQUI / 'catalogo.webp')
