"""«Urteau»: plano de la ciudad para la campaña Legado (campaña 5), hecho con mapkit sobre el plano oficial de Isaac Stewart
(Guía del mundo L.48 / PDF 54). Lugares, fuentes y decisiones de Xavi: docs/legado/mapa-urteau.md.

Sobre el arte oficial: el canal grande lleva agua (el único de Urteau, decisión de campaña), el camino de sirga a trazos, la cartela
con la escala aproximada y el norte tapa la leyenda del libro, y se borran sus siete números (la Casa del Ciudadano no existe aún en
1023). Los puntos de la campaña y los del canon van numerados con la leyenda de mapkit.

Uso: python scripts/mapas/legado/urteau.py
Escribe public/maps/legado/urteau.webp (director, con puntos y leyenda), urteau-mesa.webp (el plano sin puntos ni rótulos, para los
jugadores y como base de la app) y, junto a este script, urteau-lugares.json (cada punto con su clave y su posición en fracción del
plano). El JSON no va a public/: lo que se sirve ahí lo puede descargar cualquiera, y los lugares solo los ve el director."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from mapkit import RAIZ, TINTA, Mapa  # noqa: E402

OW, OH = 1901, 1204             # el plano oficial, en sus píxeles
W = 1400
S = W / OW                      # todo se mide en píxeles del plano oficial y se pasa al mapa con P()
H = round(OH * S)
KM = 230                        # ≈ px del plano oficial por km [inferido de los 40 min astillero–El Ahorcado y la media hora
                                # mercado–calle de los sastres, a ~4 km/h con rodeos; ver docs/legado/mapa-urteau.md]
R = 20                          # radio de los puntos


def P(x, y):
    return (x * S, y * S)


def PL(puntos):
    return [P(x, y) for x, y in puntos]


# el canal grande, por el surco del sur: entra por el sureste (canal arriba), pasa bajo el barrio de los toneleros y las
# tenerías y sale por el suroeste (canal abajo), hacia el puesto de control y Luthadel
CANAL = [(928, 1010), (935, 960), (950, 920), (976, 890), (1050, 884), (1150, 881), (1210, 875), (1260, 863), (1310, 849), (1360, 835),
         (1405, 823), (1425, 850), (1440, 895), (1455, 940), (1470, 990)]
SIRGA = [(980, 884), (1050, 876), (1150, 873), (1210, 867), (1260, 855), (1310, 841), (1360, 827), (1400, 815)]

# los siete números del plano oficial: (centro, de dónde se copia el terreno para taparlo)
NUMEROS = [((1322, 282), (0, -50)), ((980, 445), (50, 0)), ((1225, 520), (0, 50)), ((1040, 345), (50, 0)),
           ((1283, 525), (0, 50)), ((1045, 552), (50, 0)), ((1152, 650), (50, 0))]


def construir():
    m = Mapa(W, H, 'Urteau', 'plano de la ciudad · 1023, dos semanas después de la caída de Luthadel', semilla=5,
             escala='escala aproximada')
    m.pegar('urteau_oficial', (0, 0), tam=(W, H))
    for (cx, cy), (dx, dy) in NUMEROS:
        x, y = P(cx, cy)
        m.tapar((x - 18, y - 18, x + 18, y + 18), (x - 18 + dx * S, y - 18 + dy * S), solo_rojo=True)
    m.inundar(PL(CANAL), 46 * S)
    # camino de sirga, a trazos claros por el borde del agua de la orilla norte (en el contorno de la orilla no se vería)
    pts = PL(SIRGA)
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        largo = ((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5
        t = 0.0
        while t < largo:
            u0, u1 = t / largo, min(largo, t + 7) / largo
            m.pluma.linea([(ax + (bx - ax) * u0, ay + (by - ay) * u0), (ax + (bx - ax) * u1, ay + (by - ay) * u1)], (240, 232, 212), 2.2,
                          tiembla=False)
            t += 12
    # la cartela tapa la leyenda del libro
    x0, y0 = P(338, 262)
    x1, y1 = P(740, 518)
    m.cartela((x0, y0, x1, y1), 'Urteau, 1023', ['Azul hondo: el canal grande', 'Azul pálido: surcos secos', '– – camino de sirga'],
              km=(KM * S, '≈ 1 km'))

    # ---- rótulos
    m.rotulo('Canal grande', *P(1250, 945), tam=30)
    m.rotulo('Barrio de los toneleros', *P(1450, 738), tam=24)

    # ---- puntos de la campaña (lo jugado y lo escrito)
    def pt(x, y, texto, clave):
        m.punto(*P(x, y), texto, r=R, clave=clave)

    pt(1205, 877, 'La barcaza de la banda', 'barcaza')
    pt(1225, 718, 'Mercado de los Surcos', 'mercado')
    pt(1160, 808, 'Callejón de las tenerías', 'tenerias')
    pt(1075, 842, 'Solar del almacén quemado', 'almacen-quemado')
    pt(945, 919, 'Puerto del canal y su taberna', 'puerto')
    pt(1048, 905, 'Aserradero de Marl', 'aserradero')
    pt(1135, 915, 'Cementerio de barcazas', 'cementerio')
    pt(1260, 842, 'Casa de los tres hogares', 'tres-hogares')
    pt(1322, 833, 'Dársena de la compuerta', 'darsena')
    pt(1395, 808, 'Astillero de Hesta', 'astillero')
    pt(807, 880, 'El Ahorcado y su foso', 'ahorcado')
    pt(1065, 420, 'Calle de los sastres: Velstane', 'sastres')
    pt(1170, 585, 'Registro de Canales', 'registro')
    # ---- del canon (plano de la Guía del mundo)
    pt(1322, 282, 'Acueducto de Lord Fedre', 'acueducto')
    pt(980, 445, 'Las Calles Blancas', 'calles-blancas')
    pt(1215, 515, 'Cantón de la Inquisición', 'inquisicion')
    pt(1295, 530, 'Edificio de Intercambio', 'intercambio')
    pt(1045, 552, 'Plaza de la Vieja Ciudad', 'plaza-vieja')
    pt(1152, 650, 'Cantón de la Ortodoxia', 'ortodoxia')
    pt(902, 978, 'Al sur: puesto de control y Luthadel', 'puesto-control')
    return m


if __name__ == '__main__':
    destino = RAIZ / 'public/maps/legado'
    # La mesa va sin el marco del plano oficial (medallones, título y orla): en un móvil la ciudad gana un 25 % de ancho y los lugares
    # se separan. OVAL es el borde interior de la orla del libro; lo de fuera se vuelve pergamino.
    OVAL = (701, 443, 541, 324)
    RECORTE = (OVAL[0] - OVAL[2] - 24, OVAL[1] - OVAL[3] - 24, OVAL[0] + OVAL[2] + 24, OVAL[1] + OVAL[3] + 24)
    construir().guardar(str(destino / 'urteau.webp'), mesa=str(destino / 'urteau-mesa.webp'),
                        puntos=str(Path(__file__).with_name('urteau-lugares.json')), recorte=RECORTE, oval=OVAL)
