"""mapkit: construir mapas cenitales para la pantalla del director con el aspecto de los mapas del Legado.

Idea: el fondo son TEXTURAS recortadas al vuelo del arte oficial (tejados, empedrado, sillares, tablas…), y encima van OBJETOS
dibujados a tinta con sombra (puestos, jaulas, tinas…), un AMBIENTE (hora, faroles, ceniza, bruma) y los RÓTULOS (títulos, flechas,
puntos numerados con leyenda, fichas de «quién está dónde»). Léete README.md; `python catalogo.py` genera la hoja de muestras.

El arte no vive en el repo: cada textura dice de qué fichero local sale (ver FUENTES). Las imágenes generadas llevan arte del libro
y NO se commitean. El código sí.

Uso mínimo:
    from mapkit import Mapa
    m = Mapa(1400, 1200, 'El patio', 'de noche', semilla=3)
    m.textura('empedrado_oscuro', (0, 0, 1400, 1200))
    m.puesto(400, 300, mira='der', mercancia='sacos')
    m.farol(560, 300)
    m.ambiente('anochecer', ceniza=1)
    m.punto(620, 300, 'El puesto de sacos')
    m.guardar('patio.webp')
"""
import math
import os
import random
from pathlib import Path
from types import SimpleNamespace

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

RAIZ = Path(__file__).resolve().parents[2]            # cosmere-web
CELDA = 88                                            # px por casilla (1,5 m): la cuadrícula del arte del callejón
Z = 2                                                 # supermuestreo de la tinta
TINTA = (38, 28, 22)
COLORES = {'oro': (214, 168, 62), 'rojo': (158, 38, 34), 'gris': (72, 66, 62), 'claro': (226, 220, 208), 'azul': (54, 84, 122)}
HORAS = {'dia': None, 'anochecer': (0.78, 0.77, 0.84), 'noche': (0.56, 0.57, 0.70)}

# ================================================================ arte: fuentes y catálogo de texturas
FUENTES = {
    # el mapa «El callejón y el canal» (mapas 3.1 y 4.3 del Legado, sin rótulos en las zonas que se recortan)
    'callejon': os.environ.get('MAPKIT_CALLEJON', str(RAIZ / 'public/maps/legado/callejon-canal.webp')),
    # PDF oficial «Mistborn Legacy GM Maps and Art» (sus mapas vienen a baja resolución: ~20 px por casilla)
    'pdf_legado': os.environ.get('MAPKIT_PDF_LEGADO', 'C:/Users/xavie/Downloads/MB003_Mistborn_Legacy_GM_maps_and_art.pdf'),
    # PDF oficial «Nacidos de la bruma: Guía del mundo» (página del libro = página del PDF − 6)
    'pdf_guia': os.environ.get('MAPKIT_PDF_GUIA', 'C:/Users/xavie/Documents/Personal/Cosmere/SPA_Mistborn_World_Guide.pdf'),
}
_cache = {}


def _fuente(clave):
    if clave not in _cache:
        if clave == 'callejon':
            _cache[clave] = Image.open(FUENTES['callejon']).convert('RGB')
        elif clave.split(':')[0] in ('pdf_legado', 'pdf_guia'):
            # 'pdf_legado:21' = la imagen incrustada mayor de la página 21; 'pdf_guia:54:2' = la segunda mayor de la página 54
            import pymupdf
            partes = clave.split(':')
            doc = pymupdf.open(FUENTES[partes[0]])
            pg = doc[int(partes[1]) - 1]
            orden = sorted(pg.get_images(), key=lambda i: -i[2] * i[3])
            xref = orden[int(partes[2]) - 1 if len(partes) > 2 else 0][0]
            pm = pymupdf.Pixmap(doc, xref)
            if pm.n - pm.alpha > 3:
                pm = pymupdf.Pixmap(pymupdf.csRGB, pm)
            _cache[clave] = Image.frombytes('RGB', (pm.width, pm.height), pm.samples) if not pm.alpha else \
                Image.frombytes('RGBA', (pm.width, pm.height), pm.samples).convert('RGB')
        else:
            raise KeyError(clave)
    return _cache[clave]


# nombre -> (fuente, caja en la fuente, transformación opcional, descripción)
TEXTURAS = {
    'empedrado_oscuro': ('callejon', (601, 1937, 865, 2553), None,
                         'Calle pintada, oscura; 3 × 7 casillas con su cuadrícula. Suelo de calle, callejón o canal seco.'),
    'tejados_izq': ('callejon', (150, 1440, 461, 2676), None,
                    'Tejados rojos y fachadas (311 px de ancho), alero hacia la derecha. Casas a la izquierda de una calle vertical.'),
    'tejados_der': ('callejon', (1010, 1440, 1255, 2676), None,
                    'Tejados rojos (245 px de ancho), alero hacia la izquierda. Casas a la derecha de una calle vertical.'),
    'muelle': ('callejon', (0, 1126, 1400, 1415), lambda t: t.transpose(Image.FLIP_TOP_BOTTOM),
               'Franja entera de 1400 × 289: adoquín arriba, sillares, cajas y una escalera (centro en x=775) que baja por el borde de abajo.'),
    'sillares': ('callejon', (100, 1152, 520, 1272), None, 'Sillares claros a tinta sepia (420 × 120). Muelles, puentes, plazas de piedra.'),
    'adoquin_claro': ('callejon', (0, 1332, 1150, 1412), None, 'Adoquín pequeño claro, tira horizontal de 1150 × 80. Rampas, aceras, bordes.'),
    'bordillo': ('callejon', (0, 1308, 1150, 1330), None, 'Bordillo de piedra, tira de 1150 × 22. Lo usa Mapa.muro.'),
    'tablas': ('callejon', (85, 455, 555, 685), None, 'Tablas de embarcadero, verticales (470 × 230). Mostradores, pasarelas, suelos de madera.'),
    'escalera': ('callejon', (697, 1128, 853, 1262), None, 'Escalera de piedra con el pie arriba (156 × 134). La usa Mapa.escalera.'),
    'agua': ('callejon', (100, 735, 640, 1000), None, 'Agua oscura de canal con bruma (540 × 265), con cuadrícula.'),
    'roca_cueva': ('pdf_legado:21', (540, 290, 670, 510), lambda t: t.resize((t.size[0] * 3, t.size[1] * 3), Image.LANCZOS),
                   'Roca oscura de cueva (baja resolución, ampliada ×3). Fondos de túnel o de sótano excavado.'),
    'urteau_oficial': ('pdf_guia:54:2', (0, 0, 1901, 1204), None,
                       'Plano oficial de Urteau de Isaac Stewart (Guía del mundo L.48), entero con su marco (1901 × 1204). Base de un '
                       'plano de ciudad: se pega con `pegar` y encima van agua, cartela y puntos.'),
    'pergamino': ('pdf_guia:54:2', (1245, 955, 1310, 992), None,
                  'Pergamino liso del plano oficial de Urteau (65 × 37). Fondo de la cartela y remiendos de un plano de ciudad.'),
}


def arte(nombre):
    """La textura `nombre` del catálogo, como imagen PIL (se recorta de su fuente la primera vez)."""
    if ('tex', nombre) not in _cache:
        fuente, caja, op, _ = TEXTURAS[nombre]
        t = _fuente(fuente).crop(caja)
        _cache[('tex', nombre)] = op(t) if op else t
    return _cache[('tex', nombre)]


def fuente_letra(tam):
    for f in ('candarab.ttf', 'seguisb.ttf', 'arialbd.ttf'):
        try:
            return ImageFont.truetype('C:/Windows/Fonts/' + f, tam)
        except OSError:
            pass
    return ImageFont.load_default()


def tono(c, n):
    """El color c un poco más claro o más oscuro (nunca de otro tinte)."""
    k = random.randint(-n, n)
    return tuple(max(0, min(255, v + k)) for v in c)


# ================================================================ la pluma: tinta temblorosa en coordenadas locales
class Pluma:
    """Dibuja en la capa de tinta. `en(cx, cy, giro, espejo)` fija el objeto en curso: las coordenadas que se pasan después son
    locales a ese centro (x hacia la derecha, o hacia la izquierda con espejo)."""

    def __init__(self, im):
        self.d = ImageDraw.Draw(im)
        self.en(0, 0)

    def en(self, cx, cy, giro=0.0, espejo=False):
        self.cx, self.cy, self.c, self.s, self.m = cx, cy, math.cos(giro), math.sin(giro), espejo
        return self

    def _p(self, x, y):
        if self.m:
            x = -x
        return ((self.cx + x * self.c - y * self.s) * Z, (self.cy + x * self.s + y * self.c) * Z)

    def al_mapa(self, x, y):
        px, py = self._p(x, y)
        return px / Z, py / Z

    @staticmethod
    def _tiembla(pts, cerrada):
        if cerrada:
            pts = pts + [pts[0]]
        out = []
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = max(1, int(math.hypot(x1 - x0, y1 - y0) / (11 * Z)))
            for k in range(n):
                t = k / n
                out.append((x0 + (x1 - x0) * t + random.uniform(-1.3, 1.3), y0 + (y1 - y0) * t + random.uniform(-1.3, 1.3)))
        out.append(pts[-1])
        return out

    def linea(self, pts, color=TINTA, grosor=2.0, cerrada=False, tiembla=True):
        q = [self._p(x, y) for x, y in pts]
        if tiembla:
            q = self._tiembla(q, cerrada)
        elif cerrada:
            q.append(q[0])
        self.d.line(q, fill=color, width=max(1, round(grosor * Z)), joint='curve')

    def poligono(self, pts, relleno=None, tinta=TINTA, grosor=2.4):
        if relleno is not None:
            self.d.polygon([self._p(x, y) for x, y in pts], fill=relleno)
        if tinta:
            self.linea(pts, tinta, grosor, cerrada=True)

    def elipse(self, x, y, rx, ry, relleno=None, tinta=TINTA, grosor=2.0, n=22):
        self.poligono([(x + rx * math.cos(6.2832 * k / n), y + ry * math.sin(6.2832 * k / n)) for k in range(n)], relleno, tinta, grosor)

    def rect(self, x0, y0, x1, y1, relleno=None, tinta=TINTA, grosor=2.2):
        self.poligono([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], relleno, tinta, grosor)


# ================================================================ piezas a tinta reutilizables (reciben la pluma)
def dib_jaula(p, x, y, w=46, h=30, vacia=False):
    p.rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, relleno=tono((104, 80, 54), 8))
    for k in range(1, 6):
        gx = x - w / 2 + k * w / 6
        p.linea([(gx, y - h / 2), (gx, y + h / 2)], (170, 140, 96), 0.9, tiembla=False)
    for _ in range(0 if vacia else random.choice([1, 2, 2])):
        dib_gallina(p, x + random.uniform(-w / 4, w / 4), y + random.uniform(-h / 6, h / 6))


def dib_gallina(p, x, y):
    p.elipse(x, y, 7, 5.5, relleno=(226, 216, 196), grosor=1.2, n=12)
    p.elipse(x + 5, y - 2, 1.6, 1.6, relleno=(170, 60, 44), tinta=None, n=8)


def dib_perro(p, sx, sy, dx, dy):
    """Perro en (dx, dy) atado a una estaca en (sx, sy)."""
    p.linea([(sx, sy), ((sx + dx) / 2, (sy + dy) / 2 + 4), (dx, dy)], (70, 54, 36), 1.3)
    p.elipse(sx, sy, 3.5, 3.5, relleno=(40, 30, 22), tinta=None)
    col = tono((112, 86, 60), 14)
    a = math.atan2(dy - sy, dx - sx)
    p.elipse(dx, dy, 15, 8, relleno=col, grosor=1.6)
    p.elipse(dx + 15 * math.cos(a), dy + 15 * math.sin(a) * 0.6, 6.5, 6, relleno=tuple(v - 14 for v in col), grosor=1.4)
    p.linea([(dx - 14 * math.cos(a), dy - 6), (dx - 22 * math.cos(a), dy - 12)], TINTA, 1.6)


def dib_haz(p, x, y, largo=58, alto=20):
    """Haz de leña atado."""
    p.rect(x - largo / 2, y - alto / 2, x + largo / 2, y + alto / 2, relleno=tono((128, 94, 58), 8), grosor=1.8)
    for k in range(int(largo // 9)):
        p.elipse(x - largo / 2 + 6 + k * 9, y, 3.4, alto / 4, relleno=(190, 154, 108), tinta=(84, 58, 34), grosor=0.8, n=10)
    p.linea([(x, y - alto / 2), (x, y + alto / 2)], (58, 40, 24), 2.0, tiembla=False)


# mercancías de un puesto: función(pluma) que dibuja sobre el mostrador, x de 48 a 112 e y de -52 a 52 (el pasillo hacia +x)
MERCANCIAS = {}


def mercancia(nombre):
    """Decorador para añadir una mercancía propia: @mercancia('quesos') def _(p): p.elipse(80, 0, 20, 20, relleno=...)"""
    def deco(fn):
        MERCANCIAS[nombre] = fn
        return fn
    return deco


@mercancia('vacia')
def _(p):
    pass


@mercancia('sacos')
def _(p):
    for y in (-36, -12, 12, 36):
        x = 80 + random.uniform(-6, 6)
        p.elipse(x, y, 21, 12, relleno=tono((178, 152, 108), 12), grosor=1.8)
        p.linea([(x - 6, y - 10), (x - 2, y - 2)], (110, 88, 56), 1.2)


@mercancia('jaulas')
def _(p):
    for y in (-34, 0, 34):
        dib_jaula(p, 80, y, 50, 28)


@mercancia('telas')
def _(p):
    for y in (-38, -13, 12, 37):
        col = tono(random.choice([(132, 72, 58), (82, 92, 102), (154, 138, 104), (100, 108, 84)]), 8)
        p.rect(52, y - 10, 108, y + 10, relleno=col, grosor=1.6)
        p.linea([(52, y - 3), (108, y - 4)], tuple(v - 26 for v in col), 1.0)


@mercancia('nabos')
def _(p):
    for _ in range(13):
        x, y = random.uniform(58, 102), random.uniform(-44, 44)
        p.elipse(x, y, 7.5, 7, relleno=tono((206, 194, 184), 8), grosor=1.3)
        p.elipse(x + 2, y - 2, 3, 3, relleno=(150, 112, 132), tinta=None)


@mercancia('pan')
def _(p):
    for _ in range(8):
        x, y = random.uniform(62, 98), random.uniform(-42, 42)
        p.elipse(x, y, 14, 9, relleno=tono((188, 140, 82), 10), grosor=1.6)
        p.linea([(x - 6, y - 2), (x + 6, y + 1)], (120, 82, 42), 1.0)


@mercancia('amuletos')
def _(p):
    """Colgados de cordeles; pensada para un puesto estrecho (medio_alto=34)."""
    for y in (-18, 0, 18):
        p.linea([(20, y), (114, y)], (64, 48, 30), 1.2)
        for x in range(28, 112, 12):
            p.linea([(x, y), (x, y + 6)], (64, 48, 30), 0.8, tiembla=False)
            p.elipse(x, y + 9, 4.2, 4.2, relleno=(206, 168, 78), tinta=(110, 80, 26), grosor=1.0, n=10)


@mercancia('lena')
def _(p):
    for y in (-36, -12, 12, 36):
        dib_haz(p, 81, y)


@mercancia('perros')
def _(p):
    for y in (-30, 14):
        dib_jaula(p, 80, y, 50, 28)
    dib_perro(p, 126, -34, 150, -22)
    dib_perro(p, 126, 30, 152, 44)


def dib_lona(p, x0, x1, hh, recogida=False):
    """Lona gris a dos aguas: caída en los bordes, manchas, pliegues, remiendos."""
    if recogida:
        x1 = x0 + (x1 - x0) * 0.42
    g = random.randint(118, 150)
    a, b = (g + 12, g + 4, g - 10), (g - 20, g - 27, g - 38)
    rx = (x0 + x1) / 2 + random.uniform(-6, 6)
    izq = [(rx, -hh - 3), (x0 + 4, -hh), (x0 + 5, -hh / 2), (x0 + 2, 0), (x0 + 5, hh / 2), (x0 + 4, hh), (rx, hh + 3)]
    der = [(rx, -hh - 3), (x1 - 4, -hh), (x1 - 5, -hh / 2), (x1 - 2, 0), (x1 - 5, hh / 2), (x1 - 4, hh), (rx, hh + 3)]
    p.poligono(izq, relleno=a, tinta=None)
    p.poligono(der, relleno=b, tinta=None)
    for _ in range(9):
        li = random.random() < 0.5
        bx = random.uniform(x0 + 14, rx - 14) if li else random.uniform(rx + 14, max(rx + 15, x1 - 14))
        by = random.uniform(-hh + 12, hh - 12)
        k = random.choice([-12, -8, 7, 11, 15])
        rw = min(random.uniform(8, 20), abs(bx - rx) - 2, (bx - x0 - 6) if li else (x1 - bx - 6))
        if rw > 4:
            p.elipse(bx, by, rw, random.uniform(5, 11), relleno=tuple(max(0, min(255, v + k)) for v in (a if li else b)), tinta=None, n=14)
    for _ in range(5):
        y = random.uniform(-hh + 8, hh - 8)
        p.linea([(rx, y), ((rx + x0) / 2, y + random.uniform(-5, 5)), (x0 + 6, y + random.uniform(-8, 8))], tuple(v - 20 for v in a), 1.2)
        y = random.uniform(-hh + 8, hh - 8)
        p.linea([(rx, y), ((rx + x1) / 2, y + random.uniform(-5, 5)), (x1 - 6, y + random.uniform(-8, 8))], tuple(v - 18 for v in b), 1.2)
    for _ in range(random.choice([0, 1, 1, 2])):
        if x1 - x0 < 90:
            break
        px, py = random.uniform(x0 + 20, x1 - 40), random.uniform(-hh + 14, max(-hh + 15, hh - 30))
        col = tuple(v - 30 for v in (a if px < rx - 12 else b))
        p.rect(px, py, px + random.uniform(16, 26), py + random.uniform(12, 20), relleno=col, tinta=(60, 52, 46), grosor=1.0)
    p.linea([(rx, -hh - 3), (rx + random.uniform(-2, 2), 0), (rx, hh + 3)], (70, 62, 54), 2.2)
    p.poligono(izq + der[::-1][1:-1], tinta=TINTA, grosor=2.6)
    for (px, py) in ((x0 + 6, -hh + 4), (x0 + 6, hh - 4), (x1 - 6, -hh + 4), (x1 - 6, hh - 4)):
        p.elipse(px, py, 4.5, 4.5, relleno=(58, 42, 30), grosor=1.2, n=10)


# ================================================================ el mapa
class Mapa:
    """Un mapa de `ancho` × `alto` px (88 px = una casilla de 1,5 m). La leyenda se añade debajo al guardar.

    Orden de capas, lo decide el kit: texturas y piezas de terreno (según se llaman) → sombra de los objetos → objetos a tinta →
    puentes → ceniza → hora del día → faroles → bruma → rótulos, puntos y leyenda → fichas (solo en la variante de posiciones)."""

    def __init__(self, ancho, alto, titulo, subtitulo=None, semilla=1, fondo=(30, 26, 24), escala='1 casilla = 1,5 m'):
        """`escala`: el texto de escala que va bajo el título (None para no poner ninguno, p. ej. en un plano de ciudad que
        lleva su barra de escala en una cartela)."""
        random.seed(semilla)
        self.W, self.H, self.titulo, self.subtitulo, self.escala = ancho, alto, titulo, subtitulo, escala
        self.img = Image.new('RGB', (ancho, alto), fondo)
        self._tinta = Image.new('RGBA', (ancho * Z, alto * Z), (0, 0, 0, 0))
        self.pluma = Pluma(self._tinta)            # para dibujar a mano lo que el kit no trae
        self._sombra = Image.new('L', (ancho, alto), 0)
        self._encima, self._faroles, self._rotulos, self._puntos, self._fichas, self._limpios = [], [], [], [], [], []
        self._coords = []
        self._cartelas = []   # cajas de las cartelas: el óvalo de la mesa (guardar(oval=…)) no las corta
        self._amb = dict(hora='dia', ceniza=0.0, ceniza_contra=(), bruma=(), bruma_bordes=False)

    # ------------------------------------------------------------ terreno (se pinta al llamarlo)
    def textura(self, nombre, caja, espejo=True, gira=0):
        """Rellena la caja (x0, y0, x1, y1) repitiendo la textura desde su esquina; con `espejo` alterna volteos para que no se
        note la repetición (y conserva la cuadrícula del arte). `gira` en múltiplos de 90."""
        t = arte(nombre)
        if gira:
            t = t.rotate(gira, expand=True)
        x0, y0, x1, y1 = [int(v) for v in caja]
        reg = Image.new('RGB', (x1 - x0, y1 - y0))
        tw, th = t.size
        for j in range((y1 - y0) // th + 1):
            for i in range((x1 - x0) // tw + 1):
                u = t
                if espejo and i % 2:
                    u = u.transpose(Image.FLIP_LEFT_RIGHT)
                if espejo and j % 2:
                    u = u.transpose(Image.FLIP_TOP_BOTTOM)
                reg.paste(u, (i * tw, j * th))
        self.img.paste(reg, (x0, y0))

    def pegar(self, nombre, xy, tam=None, gira=0, volteo=None):
        """Pega la textura una vez en (x, y). volteo: 'h', 'v' o None."""
        t = arte(nombre)
        if volteo:
            t = t.transpose(Image.FLIP_LEFT_RIGHT if volteo == 'h' else Image.FLIP_TOP_BOTTOM)
        if gira:
            t = t.rotate(gira, expand=True)
        if tam:
            t = t.resize(tam, Image.LANCZOS)
        self.img.paste(t, (int(xy[0]), int(xy[1])))

    def color(self, caja, rgb):
        self.img.paste(rgb, tuple(int(v) for v in caja))

    # ------------------------------------------------------------ plano de ciudad (sobre un plano oficial pegado con `pegar`)
    def tapar(self, caja, desde, difumina=3, solo_rojo=False):
        """Tapa la caja (x0, y0, x1, y1) con un trozo del propio mapa del mismo tamaño que empieza en `desde` (x, y), con el borde
        difuminado. Sirve para borrar un número o un rótulo del arte oficial copiando el terreno de al lado. Con `solo_rojo`, solo
        repone los píxeles rojos de la caja (los números en círculo rojo de un plano oficial) y deja intacto lo demás."""
        x0, y0, x1, y1 = [int(v) for v in caja]
        w, h = x1 - x0, y1 - y0
        trozo = self.img.crop((int(desde[0]), int(desde[1]), int(desde[0]) + w, int(desde[1]) + h))
        if solo_rojo:
            r, g, b = self.img.crop((x0, y0, x1, y1)).split()
            rojo = ImageChops.multiply(Image.eval(ImageChops.subtract(r, g), lambda v: 255 if v > 38 else 0),
                                       Image.eval(ImageChops.subtract(r, b), lambda v: 255 if v > 38 else 0))
            mascara = rojo.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1))
        else:
            mascara = Image.new('L', (w, h), 0)
            ImageDraw.Draw(mascara).rectangle((difumina, difumina, w - 1 - difumina, h - 1 - difumina), fill=255)
            mascara = mascara.filter(ImageFilter.GaussianBlur(difumina)) if difumina else mascara
        self.img.paste(trozo, (x0, y0), mascara)

    def inundar(self, linea, ancho, olas=True):
        """Pone agua en un canal SECO de un plano oficial (los surcos de Urteau van en azul pálido): a lo largo de la polilínea
        `linea`, en una franja de `ancho` px, solo en los píxeles de ese azul pálido (no toca manzanas ni pergamino). El agua es
        el mismo papel teñido de azul hondo, con olas a tinta si `olas`."""
        mascara = Image.new('L', (self.W, self.H), 0)
        ImageDraw.Draw(mascara).line([tuple(p) for p in linea], fill=255, width=int(ancho), joint='curve')
        for x, y in (linea[0], linea[-1]):
            ImageDraw.Draw(mascara).ellipse((x - ancho / 2, y - ancho / 2, x + ancho / 2, y + ancho / 2), fill=255)
        r, g, b = self.img.split()
        # azul pálido de los surcos: el azul no queda por debajo del rojo (el pergamino sí) y es claro
        palido = ImageChops.multiply(
            Image.eval(ImageChops.subtract(b, r, offset=24), lambda v: 255 if v >= 20 else 0),
            Image.eval(r, lambda v: 255 if v > 120 else 0))
        mascara = ImageChops.multiply(mascara, palido).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1))
        agua = Image.merge('RGB', (r.point(lambda v: int(v * 0.42)), g.point(lambda v: int(v * 0.62)), b.point(lambda v: int(v * 0.80))))
        self.img.paste(agua, (0, 0), mascara)
        if olas:
            p = self.pluma
            p.en(0, 0)
            for (ax, ay), (bx, by) in zip(linea, linea[1:]):
                largo = math.hypot(bx - ax, by - ay)
                for k in range(int(largo // 34)):
                    t = (k + 0.5) * 34 / largo
                    cx, cy = ax + (bx - ax) * t, ay + (by - ay) * t
                    ux, uy = (bx - ax) / largo, (by - ay) / largo
                    lado = (-uy, ux) if k % 2 else (uy, -ux)
                    cx, cy = cx + lado[0] * ancho * 0.12, cy + lado[1] * ancho * 0.12
                    ola = [(cx + ux * d + lado[0] * 1.6 * math.sin(d / 2.2), cy + uy * d + lado[1] * 1.6 * math.sin(d / 2.2))
                           for d in range(-6, 7, 2)]
                    p.linea(ola, (32, 52, 70), 1.3, tiembla=False)

    def cartela(self, caja, titulo=None, lineas=(), km=None, norte=True):
        """Cartela de pergamino con doble filete a tinta, pintada en el arte (sale también en la versión de mesa). Lleva un título,
        unas líneas de texto, una barra de escala de `km` = (px por km, texto) y una flecha de norte. Sirve para tapar la leyenda
        de un plano oficial y dar la escala y la orientación."""
        x0, y0, x1, y1 = [int(v) for v in caja]
        self._cartelas.append((x0, y0, x1, y1))
        self.textura('pergamino', (x0, y0, x1, y1))
        d = ImageDraw.Draw(self.img)
        for m, w in ((4, 3), (11, 1)):
            d.rectangle((x0 + m, y0 + m, x1 - m, y1 - m), outline=TINTA, width=w)
        tinta = (58, 36, 24)
        y = y0 + 20
        if titulo:
            f = fuente_letra(30)
            d.text(((x0 + x1) / 2 - d.textlength(titulo, font=f) / 2, y), titulo, font=f, fill=(120, 34, 24))
            y += 42
        f = fuente_letra(20)
        for t in lineas:
            d.text((x0 + 22, y), t, font=f, fill=tinta)
            y += 26
        if km:
            pk, texto = km
            bx, by = x0 + 24, y1 - 40
            for i in range(4):          # barra en cuartos, alternando lleno y vacío
                d.rectangle((bx + i * pk / 4, by, bx + (i + 1) * pk / 4, by + 9), fill=TINTA if i % 2 == 0 else (236, 226, 204),
                            outline=TINTA, width=1)
            f = fuente_letra(19)
            for v, t in ((0, '0'), (pk / 2, '½'), (pk, texto)):
                d.text((bx + v - (0 if v == 0 else d.textlength(t, font=f) / 2), by + 13), t, font=f, fill=tinta)
        if norte:
            nx, ny = x1 - 40, y1 - 50
            d.polygon([(nx, ny - 28), (nx - 9, ny + 6), (nx, ny), (nx + 9, ny + 6)], fill=TINTA)
            f = fuente_letra(22)
            d.text((nx - d.textlength('N', font=f) / 2, ny + 8), 'N', font=f, fill=tinta)

    def muro(self, caja):
        """Muro de piedra visto desde arriba (un bordillo): caja estrecha, vertical u horizontal."""
        x0, y0, x1, y1 = [int(v) for v in caja]
        vert = (y1 - y0) > (x1 - x0)
        grosor = (x1 - x0) if vert else (y1 - y0)
        t = arte('bordillo').resize((1150, grosor))
        if vert:
            t = t.rotate(90, expand=True)
        reg = Image.new('RGB', (x1 - x0, y1 - y0))
        for k in range(0, (y1 - y0) if vert else (x1 - x0), 1150):
            reg.paste(t, (0, k) if vert else (k, 0))
        self.img.paste(reg, (x0, y0))
        d = ImageDraw.Draw(self.img)
        if vert:
            d.line([(x0, y0), (x0, y1)], fill=TINTA, width=2)
            d.line([(x1, y0), (x1, y1)], fill=TINTA, width=2)
        else:
            d.line([(x0, y0), (x1, y0)], fill=TINTA, width=2)
            d.line([(x0, y1), (x1, y1)], fill=TINTA, width=2)

    def sombra(self, caja, fuerza=140, difumina=12):
        """Sombra suave sobre el terreno (al pie de un muro, bajo un alero…). fuerza 0–255."""
        m = Image.new('L', (self.W, self.H), 0)
        ImageDraw.Draw(m).rectangle([int(v) for v in caja], fill=fuerza)
        self.img.paste((14, 10, 8), (0, 0), m.filter(ImageFilter.GaussianBlur(difumina)))

    def escalera(self, caja, pie='abajo', a_negro=False):
        """Escalera de piedra en la caja. `pie` = hacia dónde baja ('arriba', 'abajo', 'izq', 'der'). Con a_negro se pierde en
        la oscuridad por el pie (un sótano, un foso)."""
        x0, y0, x1, y1 = [int(v) for v in caja]
        t = arte('escalera')
        t = {'arriba': t, 'abajo': t.transpose(Image.FLIP_TOP_BOTTOM), 'izq': t.rotate(90, expand=True),
             'der': t.rotate(-90, expand=True)}[pie].resize((x1 - x0, y1 - y0), Image.LANCZOS)
        if a_negro:
            g = Image.linear_gradient('L')          # negro arriba → blanco abajo
            g = {'abajo': g, 'arriba': g.transpose(Image.FLIP_TOP_BOTTOM), 'der': g.rotate(90, expand=True),
                 'izq': g.rotate(-90, expand=True)}[pie].resize(t.size).point(lambda v: int(min(255, v * 1.5)))
            t = Image.composite(Image.new('RGB', t.size, (8, 6, 5)), t, g)
        self.img.paste(t, (x0, y0))
        ImageDraw.Draw(self.img).rectangle([x0, y0, x1, y1], outline=TINTA, width=3)

    def paso(self, caja, textura='empedrado_oscuro'):
        """Un paso o callejón horizontal entre casas: suelo, sombra del alero de arriba y los dos bordes a tinta."""
        x0, y0, x1, y1 = [int(v) for v in caja]
        self.textura(textura, caja)
        for k in range(18):
            self.img.paste((16, 12, 10), (x0, y0 + k, x1, y0 + k + 1), Image.new('L', (x1 - x0, 1), int(120 * (1 - k / 18))))
        d = ImageDraw.Draw(self.img)
        d.line([(x0, y0), (x1, y0)], fill=TINTA, width=3)
        d.line([(x0, y1), (x1, y1)], fill=TINTA, width=3)

    def rampa(self, caja, pie='abajo', chaflan=46, muro='izq'):
        """Rampa de carros vertical de adoquín claro, pegada a un muro (`muro` = lado del muro). Se oscurece hacia el pie; el
        chaflán va en la cabeza, por el lado libre."""
        x0, y0, x1, y1 = [int(v) for v in caja]
        w, h = x1 - x0, y1 - y0
        t = arte('adoquin_claro').rotate(90, expand=True).crop((0, 0, 80, min(1150, h))).resize((w, h))
        libre = w if muro == 'izq' else 0
        fijo = 0 if muro == 'izq' else w
        pol = [(fijo, 0), (libre, chaflan), (libre, h), (fijo, h)] if pie == 'abajo' else [(fijo, 0), (libre, 0), (libre, h - chaflan), (fijo, h)]
        mk = Image.new('L', (w, h), 0)
        ImageDraw.Draw(mk).polygon(pol, fill=255)
        g = Image.linear_gradient('L').resize((w, h))
        if pie == 'arriba':
            g = g.transpose(Image.FLIP_TOP_BOTTOM)
        t = Image.composite(Image.new('RGB', (w, h), (40, 32, 26)), t, g.point(lambda v: int(v * 0.55)))
        self.img.paste(t, (x0, y0), mk)
        d = ImageDraw.Draw(self.img)
        d.line([(x0 + px, y0 + py) for px, py in pol], fill=TINTA, width=3)
        for fx in (0.28, 0.72):                     # rodadas
            d.line([(x0 + w * fx, y0 + chaflan + 14), (x0 + w * fx + 2, y1 - 10)], fill=(60, 48, 38), width=5)

    def cuadricula(self, caja, color=(255, 255, 255, 38)):
        """Cuadrícula de 88 px para zonas cuya textura no la trae (sillares, tablas, roca…). Se alinea con la esquina de la caja."""
        x0, y0, x1, y1 = [int(v) for v in caja]
        g = Image.new('RGBA', (self.W, self.H), (0, 0, 0, 0))
        gd = ImageDraw.Draw(g)
        for x in range(x0, x1 + 1, CELDA):
            gd.line([(x, y0), (x, y1)], fill=color, width=1)
        for y in range(y0, y1 + 1, CELDA):
            gd.line([(x0, y), (x1, y)], fill=color, width=1)
        self.img = Image.alpha_composite(self.img.convert('RGBA'), g).convert('RGB')

    def puente(self, y0, y1, x0=0, x1=None, sobre=None, penumbra=None, textura='sillares'):
        """Puente o arco de piedra horizontal de y0 a y1, que pasa POR ENCIMA de los objetos. `sobre=(xa, xb)` = tramo que vuela
        sobre el vacío (lleva pretiles y echa sombra debajo); `penumbra=caja` oscurece lo que queda al otro lado."""
        x1 = self.W if x1 is None else x1

        def pinta(m):
            if sobre:
                s = Image.new('L', (m.W, m.H), 0)
                ImageDraw.Draw(s).rectangle([sobre[0], y0 + 30, sobre[1], y1 + 70], fill=190)
                m.img.paste((6, 5, 4), (0, 0), s.filter(ImageFilter.GaussianBlur(20)))
            if penumbra:
                s = Image.new('L', (m.W, m.H), 0)
                ImageDraw.Draw(s).rectangle([int(v) for v in penumbra], fill=120)
                m.img.paste((10, 8, 8), (0, 0), s)
            alto = y1 - y0
            t = arte(textura).resize((int(arte(textura).size[0] * alto / arte(textura).size[1]), alto))
            reg = Image.new('RGB', (x1 - x0, alto))
            for k, x in enumerate(range(0, x1 - x0, t.size[0])):
                reg.paste(t if k % 2 == 0 else t.transpose(Image.FLIP_LEFT_RIGHT), (x, 0))
            m.img.paste(reg, (x0, y0))
            d = ImageDraw.Draw(m.img)
            for y in (y0, y1):
                d.line([(x0, y), (x1, y)], fill=TINTA, width=4)
            if sobre:
                for y in (y0 + 10, y1 - 10):
                    d.line([(sobre[0], y), (sobre[1], y)], fill=(70, 58, 46), width=2)
        self._encima.append(pinta)

    def madera(self, poligono, textura='tablas'):
        """Rellena un polígono (coordenadas del mapa) con tablas y lo apunta para que dé sombra: tarimas, pasarelas, mostradores."""
        xs, ys = [p[0] for p in poligono], [p[1] for p in poligono]
        x0, y0, x1, y1 = int(min(xs)), int(min(ys)), int(max(xs)) + 1, int(max(ys)) + 1
        self.textura_en_poligono(poligono, textura)
        ImageDraw.Draw(self._sombra).polygon(poligono, fill=255)
        return (x0, y0, x1, y1)

    def textura_en_poligono(self, poligono, textura):
        xs, ys = [p[0] for p in poligono], [p[1] for p in poligono]
        x0, y0, x1, y1 = int(min(xs)), int(min(ys)), int(max(xs)) + 1, int(max(ys)) + 1
        t = arte(textura)
        reg = Image.new('RGB', (x1 - x0, y1 - y0))
        ox, oy = random.randint(0, max(0, t.size[0] - (x1 - x0) - 1)), random.randint(0, max(0, t.size[1] - (y1 - y0) - 1))
        for j in range(0, y1 - y0, t.size[1]):
            for i in range(0, x1 - x0, t.size[0]):
                reg.paste(t.crop((ox, oy, t.size[0], t.size[1])), (i, j))
        mk = Image.new('L', reg.size, 0)
        ImageDraw.Draw(mk).polygon([(x - x0, y - y0) for x, y in poligono], fill=255)
        self.img.paste(reg, (x0, y0), mk)

    # ------------------------------------------------------------ objetos a tinta (con sombra automática)
    def puesto(self, cx, cy, mira='der', mercancia='sacos', medio_alto=59, lona='entera', giro=None, sin_ceniza=False):
        """Un puesto de mercado de 232 px de fondo centrado en (cx, cy): lona detrás y mostrador de tablas hacia `mira` ('der' o
        'izq'). lona: 'entera', 'recogida' o None. Devuelve dónde quedó el mostrador (x, y, medio_alto) para poner puntos o fichas."""
        p = self.pluma.en(cx, cy, random.uniform(-0.035, 0.035) if giro is None else giro, espejo=(mira == 'izq'))
        hh = medio_alto
        tabla = [(44, -hh + 3), (116, -hh + 3), (116, hh - 3), (44, hh - 3)]
        self.madera([p.al_mapa(x, y) for x, y in tabla])
        p.poligono(tabla, tinta=TINTA, grosor=2.4)
        if lona:
            dib_lona(p, -116, 52, hh, recogida=(lona == 'recogida'))
        MERCANCIAS[mercancia](p)
        mx, my = p.al_mapa(80, 0)
        if sin_ceniza:
            self._limpios.append((int(mx - 38), int(my - hh), int(mx + 38), int(my + hh)))
        p.en(0, 0)
        return SimpleNamespace(x=mx, y=my, medio_alto=hh)

    def jaula(self, x, y, giro=0.0, w=52, h=36, vacia=False):
        dib_jaula(self.pluma.en(x, y, giro), 0, 0, w, h, vacia)
        self.pluma.en(0, 0)

    def perro(self, estaca, en):
        dib_perro(self.pluma.en(0, 0), estaca[0], estaca[1], en[0], en[1])

    def gallina(self, x, y):
        dib_gallina(self.pluma.en(0, 0), x, y)

    def haz(self, x, y, giro=0.0):
        dib_haz(self.pluma.en(x, y, giro), 0, 0)
        self.pluma.en(0, 0)

    def paja(self, caja, n=60):
        """Briznas de paja y plumas esparcidas por la caja."""
        p = self.pluma.en(0, 0)
        for _ in range(n):
            x, y = random.uniform(caja[0], caja[2]), random.uniform(caja[1], caja[3])
            p.linea([(x, y), (x + random.uniform(-9, 9), y + random.uniform(-5, 5))], (200, 180, 124), 0.9, tiembla=False)

    def tina(self, x, y, r=27, liquido=None):
        """Tina o cuba vista desde arriba (tenerías, tintoreros, agua de lluvia)."""
        p = self.pluma.en(0, 0)
        p.elipse(x, y, r, r * 0.85, relleno=(92, 68, 44), grosor=2.2)
        p.elipse(x, y, r * 0.7, r * 0.56, relleno=liquido or random.choice([(152, 142, 120), (118, 84, 50), (170, 164, 144)]), grosor=1.4)

    def barril(self, x, y, r=20):
        p = self.pluma.en(0, 0)
        p.elipse(x, y, r, r, relleno=tono((122, 90, 58), 8), grosor=2.0)
        p.elipse(x, y, r * 0.72, r * 0.72, relleno=tono((146, 112, 74), 8), tinta=(70, 50, 32), grosor=1.2)
        p.linea([(x - r * 0.5, y - r * 0.5), (x + r * 0.5, y + r * 0.5)], (90, 66, 42), 1.0)

    def cajon(self, x, y, lado=44, giro=0.0):
        p = self.pluma.en(x, y, giro)
        h = lado / 2
        p.rect(-h, -h, h, h, relleno=tono((134, 102, 66), 8))
        p.rect(-h + 6, -h + 6, h - 6, h - 6, tinta=(84, 60, 38), grosor=1.2)
        p.linea([(-h + 6, -h + 6), (h - 6, h - 6)], (84, 60, 38), 1.6)
        p.en(0, 0)

    def piel(self, x, y, w=40, h=46):
        """Una piel tendida a secar."""
        self.pluma.en(0, 0).poligono([(x, y), (x + w - 4, y + 4), (x + w, y + h - 4), (x + 6, y + h), (x - 6, y + h / 2)],
                                     relleno=(156, 116, 80), grosor=1.8)

    def serrin(self, cx, cy, rx, ry, valla=True, manchas=6):
        """Fondo ovalado de serrín (un foso de pelea, un picadero), con manchas viejas y, si se pide, una valla baja de tablas."""
        W, H = self.W, self.H
        capa = Image.new('RGB', (W, H), (172, 146, 100))
        cd = ImageDraw.Draw(capa)
        for _ in range(int(rx * ry / 9)):
            x, y = random.uniform(cx - rx, cx + rx), random.uniform(cy - ry, cy + ry)
            cd.line([(x, y), (x + random.uniform(-4, 4), y + random.uniform(-3, 3))], fill=tono((178, 152, 106), 26), width=1)
        for _ in range(manchas):
            x, y = cx + random.uniform(-rx, rx) * 0.6, cy + random.uniform(-ry, ry) * 0.6
            r = random.uniform(14, 34)
            m = Image.new('L', (W, H), 0)
            ImageDraw.Draw(m).ellipse([x - r, y - r * 0.7, x + r, y + r * 0.7], fill=random.randint(70, 120))
            capa.paste((92, 50, 40), (0, 0), m.filter(ImageFilter.GaussianBlur(6)))
        mk = Image.new('L', (W, H), 0)
        ImageDraw.Draw(mk).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
        self.img.paste(capa, (0, 0), mk.filter(ImageFilter.GaussianBlur(1.5)))
        p = self.pluma.en(0, 0)
        if valla:
            n = max(16, int((rx + ry) / 14))
            for k in range(n):
                a0, a1 = 6.2832 * k / n, 6.2832 * (k + 0.9) / n
                pts = [((cx + (rx + e) * math.cos(a)), (cy + (ry + e) * math.sin(a))) for a, e in ((a0, 0), (a1, 0), (a1, 10), (a0, 10))]
                p.poligono(pts, relleno=tono((116, 86, 56), 10), grosor=1.6)
        else:
            p.elipse(cx, cy, rx, ry, tinta=TINTA, grosor=2.2, n=60)

    def gradas(self, caja, filas=3, hacia='der'):
        """Gradas de tablones en la caja; `hacia` = lado al que miran ('izq', 'der', 'arriba', 'abajo'): la fila de ese lado es
        la más baja. Dan sombra."""
        x0, y0, x1, y1 = [int(v) for v in caja]
        self.madera([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
        vertical = hacia in ('izq', 'der')
        largo = (x1 - x0) if vertical else (y1 - y0)
        for k in range(filas):                       # cada fila, algo más oscura cuanto más alta (más lejos de los faroles)
            t0, t1 = int(k * largo / filas), int((k + 1) * largo / filas)
            c = (x0 + t0, y0, x0 + t1, y1) if vertical else (x0, y0 + t0, x1, y0 + t1)
            altura = (filas - 1 - k) if hacia in ('der', 'abajo') else k        # 0 = la fila más baja
            self.img.paste((20, 14, 10), c, Image.new('L', (c[2] - c[0], c[3] - c[1]), int(34 * altura / max(1, filas - 1))))
        p = self.pluma.en(0, 0)
        p.rect(x0, y0, x1, y1, grosor=2.6)
        for k in range(1, filas):
            t = k * largo / filas
            p.linea([(x0 + t, y0), (x0 + t, y1)] if vertical else [(x0, y0 + t), (x1, y0 + t)], TINTA, 2.2)

    def mesa(self, x, y, w=90, h=56, giro=0.0):
        p = self.pluma.en(x, y, giro)
        p.rect(-w / 2, -h / 2, w / 2, h / 2, relleno=tono((128, 96, 62), 8), grosor=2.2)
        for k in (-1, 1):
            p.linea([(-w / 2 + 4, k * h / 6), (w / 2 - 4, k * h / 6)], (92, 68, 44), 1.0)
        p.en(0, 0)

    def silla(self, x, y, giro=0.0):
        """Silla vista desde arriba; el respaldo queda hacia −y (gira para orientarla)."""
        p = self.pluma.en(x, y, giro)
        p.rect(-15, -13, 15, 15, relleno=tono((112, 82, 52), 8), grosor=1.8)
        p.rect(-17, -19, 17, -11, relleno=(84, 60, 38), grosor=1.8)
        p.en(0, 0)

    def argolla(self, x, y, hasta=None):
        """Argolla de hierro en un muro; con `hasta=(x, y)` cuelga de ella una cadena hasta ese punto."""
        p = self.pluma.en(0, 0)
        if hasta:
            n = max(3, int(math.hypot(hasta[0] - x, hasta[1] - y) / 9))
            for k in range(n + 1):
                t = k / n
                p.elipse(x + (hasta[0] - x) * t, y + (hasta[1] - y) * t + 5 * math.sin(t * 3.1416), 3.4, 2.6, relleno=(96, 94, 92),
                         tinta=(30, 28, 26), grosor=0.9, n=8)
        p.elipse(x, y, 9, 9, relleno=(70, 68, 66), tinta=(24, 22, 20), grosor=1.6, n=14)
        p.elipse(x, y, 4.5, 4.5, relleno=(40, 34, 30), tinta=None, n=10)

    def persona(self, x, y, giro=None, ropa=None):
        """Una persona vista desde arriba (hombros y cabeza), para dar bulto a una multitud. No sustituye a las fichas."""
        p = self.pluma.en(x, y, random.uniform(0, 6.28) if giro is None else giro)
        p.elipse(0, 0, 15, 9, relleno=ropa or tono(random.choice([(86, 74, 62), (70, 66, 64), (98, 82, 60), (60, 58, 66), (104, 92, 78)]), 8), grosor=1.4, n=16)
        p.elipse(0, -1, 6.5, 6.5, relleno=tono(random.choice([(150, 116, 92), (120, 92, 72), (70, 54, 42), (176, 150, 124)]), 8), grosor=1.2, n=12)
        p.en(0, 0)

    def gente(self, caja, n, separacion=30):
        """Reparte n personas por la caja sin amontonarlas del todo."""
        puestos = []
        for _ in range(n * 30):
            if len(puestos) >= n:
                break
            x, y = random.uniform(caja[0] + 14, caja[2] - 14), random.uniform(caja[1] + 12, caja[3] - 12)
            if all(math.hypot(x - a, y - b) >= separacion for a, b in puestos):
                puestos.append((x, y))
        for x, y in puestos:
            self.persona(x, y)

    def farol(self, x, y, encendido=True, radio=190):
        self._faroles.append((x, y, encendido, radio))

    # ------------------------------------------------------------ ambiente
    def ambiente(self, hora='dia', ceniza=0.0, ceniza_contra=(), bruma=(), bruma_bordes=False):
        """hora: 'dia', 'anochecer' o 'noche'. ceniza: 0 (nada) a 1 (Imperio Final) o más. ceniza_contra: lista de (x, sentido)
        de muros verticales donde se amontona (sentido +1 = a la derecha de x). bruma: cajas por donde asoma la bruma."""
        self._amb = dict(hora=hora, ceniza=ceniza, ceniza_contra=tuple(ceniza_contra), bruma=tuple(bruma), bruma_bordes=bruma_bordes)

    # ------------------------------------------------------------ rótulos (se pintan al guardar, encima de todo)
    def rotulo(self, texto, cx, y, tam=50, mayuscula=True):
        """Título en versalitas centrado en cx (como «El canal»). Para la segunda línea de un rótulo, mayuscula=False."""
        self._rotulos.append(lambda L: L.versalitas(texto, cx, y, tam, round(tam * 0.77), mayuscula))

    def texto(self, x, y, texto, tam=30, color=(255, 255, 255)):
        self._rotulos.append(lambda L: L.put(x, y, texto, fuente_letra(tam), color))

    def flecha(self, x0, y0, x1, y1):
        self._rotulos.append(lambda L: L.flecha(x0, y0, x1, y1))

    def bucle(self, cx, cy, rx, ry):
        """Recorrido en bucle a trazos (una patrulla, un paseo)."""
        self._rotulos.append(lambda L: L.bucle(cx, cy, rx, ry))

    def punto(self, x, y, leyenda, n=None, r=27, clave=None):
        """Punto numerado en el mapa, con su línea en la leyenda. Devuelve el número. `clave`: un identificador estable del sitio,
        que sale en el JSON de puntos (`guardar(puntos=…)`) para que la app pueda situarlo sobre la versión de mesa."""
        n = n or (max([q[0] for q in self._puntos], default=0) + 1)
        self._puntos.append((n, leyenda))
        self._coords.append(dict(n=n, clave=clave, leyenda=leyenda, x=round(x / self.W, 4), y=round(y / self.H, 4)))
        self._rotulos.append(lambda L: L.insignia(x, y, n, r))
        return n

    def ficha(self, x, y, letra='', color='claro', hueca=False, radio=30, rotulo=None, sub=None, rotulo_en=None, alinea='izq'):
        """Ficha de personaje, solo en la variante «quién está dónde». rotulo_en=(x, y) del texto; alinea 'izq' = el texto
        empieza ahí, 'der' = acaba ahí."""
        self._fichas.append((x, y, letra, COLORES.get(color, color), hueca, radio, rotulo, sub, rotulo_en, alinea))

    # ------------------------------------------------------------ composición final
    def _componer(self):
        W, H = self.W, self.H
        img = self.img
        tinta = self._tinta.resize((W, H), Image.LANCZOS)
        al = ImageChops.lighter(tinta.getchannel('A'), self._sombra)
        al = ImageChops.offset(al, 7, 9).filter(ImageFilter.GaussianBlur(5)).point(lambda v: int(v * 0.62))
        al = ImageChops.subtract(al, self._sombra)
        img.paste((10, 8, 6), (0, 0), al)
        self.img = img = Image.alpha_composite(img.convert('RGBA'), tinta).convert('RGB')
        for pinta in self._encima:
            pinta(self)
        img = self.img
        amb = self._amb
        area = W * H / (1400 * 2480)
        if amb['ceniza'] > 0:
            c = amb['ceniza']
            ash = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            ad = ImageDraw.Draw(ash)
            for _ in range(int(520 * area * c)):
                contra = amb['ceniza_contra']
                if contra and random.random() < 0.6:
                    wx, s = random.choice(contra)
                    x = wx + s * abs(random.gauss(0, 26))
                else:
                    x = random.uniform(0, W)
                y = random.uniform(0, H)
                r = random.uniform(8, 40)
                ad.ellipse([x - r, y - r * 0.55, x + r, y + r * 0.55], fill=(196, 192, 184, random.randint(18, 52)))
            ash = ash.filter(ImageFilter.GaussianBlur(7))
            ad = ImageDraw.Draw(ash)
            for _ in range(int(15000 * area * c)):
                g = random.randint(170, 225)
                ad.point((random.uniform(0, W), random.uniform(0, H)), fill=(g, g, g - 6, random.randint(50, 140)))
            for _ in range(int(420 * area * c)):
                x, y, r = random.uniform(0, W), random.uniform(0, H), random.uniform(1.2, 2.6)
                ad.ellipse([x - r, y - r, x + r, y + r], fill=(232, 230, 224, random.randint(70, 150)))
            for caja in self._limpios:
                ad.rectangle(caja, fill=(0, 0, 0, 0))
            img = Image.alpha_composite(img.convert('RGBA'), ash).convert('RGB')
        k = HORAS[amb['hora']]
        if k:
            r, g, b = img.split()
            img = Image.merge('RGB', (r.point(lambda v: int(v * k[0])), g.point(lambda v: int(v * k[1])), b.point(lambda v: int(v * k[2]))))
        if any(f[2] for f in self._faroles):
            luz = Image.new('L', (W, H), 0)
            for (fx, fy, on, radio) in self._faroles:
                if not on:
                    continue
                R = int(radio)
                una = Image.new('L', (2 * R, 2 * R), 0)
                od = ImageDraw.Draw(una)
                for rr in range(R, 0, -5):
                    od.ellipse([R - rr, R - rr, R + rr, R + rr], fill=int(215 * (1 - rr / R) ** 1.7))
                capa = Image.new('L', (W, H), 0)
                capa.paste(una, (int(fx) - R, int(fy) - R))
                luz = ImageChops.lighter(luz, capa)
            r, g, b = img.split()
            calida = Image.merge('RGB', (r.point(lambda v: min(255, int(v * 1.75 + 34))), g.point(lambda v: min(255, int(v * 1.45 + 18))),
                                         b.point(lambda v: int(v * 1.02))))
            img = Image.composite(calida, img, luz)
        d = ImageDraw.Draw(img)
        for (fx, fy, on, _) in self._faroles:
            d.ellipse([fx - 12, fy - 12, fx + 12, fy + 12], fill=(30, 22, 18))
            d.ellipse([fx - 7, fy - 7, fx + 7, fy + 7], fill=(255, 226, 156) if on else (78, 68, 58))
        if amb['bruma'] or amb['bruma_bordes']:
            mist = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            md = ImageDraw.Draw(mist)
            for caja in amb['bruma']:
                n = max(6, int((caja[2] - caja[0]) * (caja[3] - caja[1]) / 3200))
                for _ in range(n):
                    x, y = random.uniform(caja[0], caja[2]), random.uniform(caja[1], caja[3])
                    rw, rh = random.uniform(70, 190), random.uniform(18, 46)
                    md.ellipse([x - rw, y - rh, x + rw, y + rh], fill=(214, 216, 220, random.randint(22, 52)))
            if amb['bruma_bordes']:
                for _ in range(int(16 * area) + 4):
                    x, y = random.choice([random.uniform(0, 160), random.uniform(W - 160, W)]), random.uniform(0, H)
                    rw, rh = random.uniform(60, 150), random.uniform(20, 50)
                    md.ellipse([x - rw, y - rh, x + rw, y + rh], fill=(214, 216, 220, random.randint(12, 30)))
            img = Image.alpha_composite(img.convert('RGBA'), mist.filter(ImageFilter.GaussianBlur(22))).convert('RGB')
        self._sin_rotulos = img.copy()          # el arte solo: la variante de mesa, para enseñar a los jugadores
        # leyenda debajo
        items = sorted(self._puntos)
        if self._faroles:
            items = items + [('farol', 'Farol' + (' (casi todos encendidos)' if not all(f[2] for f in self._faroles) else ''))]
        filas = math.ceil(len(items) / 2)
        leg = 140 + filas * 58 + 30
        final = Image.new('RGB', (W, H + leg), (30, 26, 24))
        final.paste(img, (0, 0))
        L = _Letras(final)
        for r in self._rotulos:
            r(L)
        d = L.d
        d.line([(0, H), (W, H)], fill=COLORES['oro'], width=4)
        L.versalitas(self.titulo, W // 2, H + 18, 46, 35)
        f = fuente_letra(30)
        sub = ' · '.join([s for s in (self.subtitulo, self.escala) if s])
        L.put(W // 2 - d.textlength(sub, font=f) / 2, H + 72, sub, f, (230, 214, 190))
        f = fuente_letra(31)
        for k, (n, t) in enumerate(items):
            col, fila = (0, k) if k < filas else (1, k - filas)
            x0, y0 = 70 + col * (W // 2 - 10), H + 140 + fila * 58
            if n == 'farol':
                d.ellipse([x0 - 13, y0 + 5, x0 + 13, y0 + 31], fill=(30, 22, 18))
                d.ellipse([x0 - 8, y0 + 10, x0 + 8, y0 + 26], fill=(255, 226, 156))
            else:
                L.insignia(x0, y0 + 18, n, r=22)
            L.put(x0 + 38, y0, t, f)
        return final

    def _con_fichas(self, base):
        K = 3
        W, H = base.size
        capa = Image.new('RGBA', (W * K, H * K), (0, 0, 0, 0))
        ld = ImageDraw.Draw(capa)
        for (x, y, letra, color, hueca, R, rot, sub, donde, alinea) in self._fichas:
            cx, cy, r = x * K, y * K, R * K
            ld.ellipse((cx - r + 3 * K, cy - r + 5 * K, cx + r + 3 * K, cy + r + 5 * K), fill=(0, 0, 0, 110))
            if hueca:
                ld.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(20, 14, 10, 110), outline=(255, 255, 255, 235), width=4 * K)
            else:
                ld.ellipse((cx - r, cy - r, cx + r, cy + r), fill=tuple(color) + (255,), outline=(255, 255, 255, 255), width=4 * K)
            f = fuente_letra(R * K)
            w = ld.textlength(letra, font=f)
            ld.text((cx - w / 2, cy - f.getmetrics()[0] * 0.62), letra, font=f,
                    fill=(40, 30, 24, 255) if tuple(color) == COLORES['claro'] and not hueca else (255, 255, 255, 255))
            if rot:
                tx, ty = donde or (x + R + 14, y - 22)
                for texto, tam, dy, col, sombras in ((rot, 27, 0, (255, 255, 255, 255), ((2, 2), (-1, 1), (1, -1), (0, 3))),
                                                     (sub, 20, 31, (255, 240, 215, 255), ((2, 2), (0, 2)))):
                    if not texto:
                        continue
                    f = fuente_letra(tam * K)
                    px = tx * K if alinea == 'izq' else tx * K - ld.textlength(texto, font=f)
                    for dx, ddy in sombras:
                        ld.text((px + dx * K, (ty + dy) * K + ddy * K), texto, font=f, fill=(20, 12, 8, 255))
                    ld.text((px, (ty + dy) * K), texto, font=f, fill=col)
        return Image.alpha_composite(base.convert('RGBA'), capa.resize((W, H), Image.LANCZOS)).convert('RGB')

    def _mesa(self, recorte=None, oval=None):
        """La variante de mesa, recortada a `recorte` (x0, y0, x1, y1). Con `oval` (cx, cy, a, b), lo que queda fuera de esa elipse
        (el marco del plano oficial) se rellena de pergamino y la elipse se cierra con un doble filete a tinta; las cartelas se respetan."""
        im = self._sin_rotulos
        if oval:
            cx, cy, a, b = oval
            t = arte('pergamino')
            fondo = Image.new('RGB', im.size)
            tw, th = t.size
            for j in range(im.size[1] // th + 1):
                for i in range(im.size[0] // tw + 1):
                    u = t.transpose(Image.FLIP_LEFT_RIGHT) if i % 2 else t
                    fondo.paste(u.transpose(Image.FLIP_TOP_BOTTOM) if j % 2 else u, (i * tw, j * th))
            # El pergamino de la cartela, repetido, deja un dibujo de rombos: difuminado queda el tono sin el dibujo
            fondo = fondo.filter(ImageFilter.GaussianBlur(5))
            mascara = Image.new('L', im.size, 0)
            dm = ImageDraw.Draw(mascara)
            dm.ellipse((cx - a, cy - b, cx + a, cy + b), fill=255)
            for caja in self._cartelas:
                dm.rectangle(caja, fill=255)
            im = Image.composite(im, fondo, mascara.filter(ImageFilter.GaussianBlur(1.5)))
            dr = ImageDraw.Draw(im)
            dr.ellipse((cx - a, cy - b, cx + a, cy + b), outline=TINTA, width=4)
            dr.ellipse((cx - a - 9, cy - b - 9, cx + a + 9, cy + b + 9), outline=TINTA, width=2)
            for x0, y0, x1, y1 in self._cartelas:   # la cartela vuelve a quedar encima de los filetes
                im.paste(self._sin_rotulos.crop((x0, y0, x1 + 1, y1 + 1)), (x0, y0))
        return im.crop(tuple(int(v) for v in recorte)) if recorte else im

    def guardar(self, ruta=None, posiciones=None, mesa=None, calidad=88, puntos=None, recorte=None, oval=None):
        """Escribe el mapa (.webp). Con `posiciones`, escribe además la variante con las fichas; con `mesa`, la variante para
        los jugadores: el mismo arte sin rótulos, flechas, puntos, leyenda ni fichas. Llamar una sola vez. Sin `ruta` solo escribe
        las variantes: sirve para un segundo `Mapa` igual pero sin lo que los jugadores no deben ver, del que solo se quiere la mesa.
        Con `puntos`, escribe un JSON con cada punto (número, clave, leyenda y x, y en fracción del arte, sin la leyenda de abajo),
        para situarlos sobre la versión de mesa; si la mesa va a `public/`, el JSON lleva también su ruta en la app (`imagen`) y el título
        del mapa, y así «Importar lugares» de La banda pone el plano y los lugares de una vez. `recorte` y `oval` (ver `_mesa`) solo
        afectan a la mesa: un plano de ciudad sin su marco deja más sitio a los lugares en un móvil; las x, y del JSON son entonces
        fracciones del recorte."""
        base = self._componer()
        if puntos:
            import json
            with open(puntos, 'w', encoding='utf-8') as fh:
                x0, y0, x1, y1 = recorte or (0, 0, self.W, self.H)
                coords = [dict(c, x=round((c['x'] * self.W - x0) / (x1 - x0), 4), y=round((c['y'] * self.H - y0) / (y1 - y0), 4))
                          for c in self._coords]
                datos = dict(titulo=self.titulo, ancho=x1 - x0, alto=y1 - y0)
                ruta_mesa = str(mesa or '').replace(chr(92), '/')
                if '/public/' in ruta_mesa:
                    datos['imagen'] = '/' + ruta_mesa.split('/public/', 1)[1]
                json.dump(dict(datos, puntos=coords), fh, ensure_ascii=False, indent=1)
            print('puntos', len(self._coords), puntos)
        if ruta:
            base.save(ruta, quality=calidad, method=6)
            print('mapa', base.size, ruta)
        if mesa:
            v = self._mesa(recorte, oval)
            v.save(mesa, quality=calidad, method=6)
            print('mesa', v.size, mesa)
        if posiciones:
            v = self._con_fichas(base)
            v.save(posiciones, quality=calidad, method=6)
            print('posiciones', v.size, posiciones)
        return base


class _Letras:
    """Rótulos del estilo de los mapas de Legado: blanco con sombra oscura, versalitas, insignias doradas."""

    def __init__(self, im):
        self.d = ImageDraw.Draw(im)

    def put(self, x, y, t, f, fill=(255, 255, 255)):
        for dx, dy in ((2, 2), (-1, 1), (1, -1), (0, 3)):
            self.d.text((x + dx, y + dy), t, font=f, fill=(20, 12, 8))
        self.d.text((x, y), t, font=f, fill=fill)

    def versalitas(self, texto, cx, y, grande, peque, mayuscula=True):
        partes = []
        for n, palabra in enumerate(texto.split(' ')):
            if n == 0 and mayuscula:
                partes.append((palabra[0].upper(), fuente_letra(grande)))
                if len(palabra) > 1:
                    partes.append((palabra[1:].upper(), fuente_letra(peque)))
            else:
                partes.append((palabra.upper(), fuente_letra(peque)))
            partes.append((' ', fuente_letra(peque)))
        partes.pop()
        x = cx - sum(self.d.textlength(t, font=f) for t, f in partes) / 2
        for t, f in partes:
            self.put(x, y + grande - f.getmetrics()[0], t, f)
            x += self.d.textlength(t, font=f)

    def flecha(self, x0, y0, x1, y1, col=(255, 255, 255), w=7):
        ang = math.atan2(y1 - y0, x1 - x0)
        for c, ww in (((20, 12, 8), w + 5), (col, w)):
            self.d.line([(x0, y0), (x1, y1)], fill=c, width=ww)
            hl = 26 + ww
            self.d.polygon([(x1 + math.cos(ang) * 10, y1 + math.sin(ang) * 10),
                            (x1 - hl * math.cos(ang - 0.5), y1 - hl * math.sin(ang - 0.5)),
                            (x1 - hl * math.cos(ang + 0.5), y1 - hl * math.sin(ang + 0.5))], fill=c)

    def bucle(self, cx, cy, rx, ry):
        for t0 in range(0, 360, 14):
            a0, a1 = math.radians(t0), math.radians(t0 + 8)
            for c, ww in (((20, 12, 8), 7), ((240, 236, 226), 4)):
                self.d.line([(cx + rx * math.cos(a0), cy + ry * math.sin(a0)), (cx + rx * math.cos(a1), cy + ry * math.sin(a1))], fill=c, width=ww)

    def insignia(self, x, y, n, r=27):
        self.d.ellipse([x - r + 3, y - r + 5, x + r + 3, y + r + 5], fill=(10, 8, 6))
        self.d.ellipse([x - r, y - r, x + r, y + r], fill=COLORES['oro'], outline=(255, 255, 255), width=4)
        f = fuente_letra(34 if r > 24 else 28)
        t = str(n)
        self.d.text((x - self.d.textlength(t, font=f) / 2, y - f.getmetrics()[0] * 0.62), t, font=f, fill=(34, 24, 16))
