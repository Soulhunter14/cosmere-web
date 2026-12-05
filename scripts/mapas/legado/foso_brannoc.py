"""«El foso bajo el arco»: el foso de perros de Brannoc, una esclusa vieja escondida bajo el arco de los animales del mercado de los
surcos. Escenas «El foso bajo el arco» y «Brannoc» de la misión «Mercado · La noche del foso»
(docs/pantalla-director/guiones/legado/misiones-mercado.md).

El foso NO se ve desde el mercado (Xavi, 5 dic 2026): se entra por una puerta de tablas en la sombra del arco, tapada por jaulas
apiladas, que da a un pasadizo; al fondo, la escalera baja a la esclusa. Enlaza por arriba con el mapa del mercado (punto 7).

Uso: python scripts/mapas/legado/foso_brannoc.py [<mapa.webp> [<mapa-posiciones.webp>]]
Sin argumentos escribe public/maps/legado/foso-brannoc.webp y foso-brannoc-posiciones.webp."""
import sys
from pathlib import Path

from PIL import ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from mapkit import RAIZ, TINTA, Mapa  # noqa: E402

D = 280                         # lo que ocupa arriba la entrada escondida (arco, puerta y pasadizo)
W, ALTO = 1400, 1900 + D
CL, CR = 260, 1140              # caras interiores de la esclusa: 10 casillas
MURO = 60
AY1 = 90                        # hasta aquí, el arco (visto desde arriba)
PAS0, PAS1 = 640, 760           # el pasadizo, de pared a pared
TOPE = 120 + D                  # techo de la esclusa: aquí acaba la roca y empieza el foso
GY0, GY1 = 1480 + D, 1520 + D   # la compuerta vieja
PX0, PX1, PY0, PY1 = 400, 1100, 1400 + D, 1650 + D      # el palco, sobre la compuerta
CX, CY, RX, RY = 700, 800 + D, 220, 330                 # el fondo de serrín

m = Mapa(W, ALTO, 'El foso bajo el arco', 'la noche de peleas', semilla=41)

# ---- terreno
m.textura('roca_cueva', (0, 0, W, ALTO))
m.sombra((0, 0, W, ALTO), 90, 1)                                       # la roca, bien al fondo
m.textura('empedrado_oscuro', (CL, TOPE, CR, GY0))
m.textura('agua', (CL, GY1, CR, ALTO))
m.sombra((CL, GY1, CR, ALTO), 40, 1)
m.textura('sillares', (CL - MURO, TOPE - MURO, CL, ALTO), gira=90)     # los muros de la esclusa
m.textura('sillares', (CR, TOPE - MURO, CR + MURO, ALTO), gira=90)
m.textura('sillares', (CL - MURO, TOPE - MURO, CR + MURO, TOPE))
d = ImageDraw.Draw(m.img)
for x in (CL - MURO, CL, CR, CR + MURO):
    d.line([(x, TOPE - (MURO if x in (CL - MURO, CR + MURO) else 0)), (x, ALTO)], fill=TINTA, width=3)
d.line([(CL - MURO, TOPE - MURO), (CR + MURO, TOPE - MURO)], fill=TINTA, width=3)
d.line([(CL, TOPE), (CR, TOPE)], fill=TINTA, width=3)
m.sombra((CL, TOPE, CR, TOPE + 34), 150)
m.sombra((CL, TOPE, CL + 26, GY0), 130)
m.sombra((CR - 16, TOPE, CR, GY0), 80)
# la entrada escondida: puerta bajo el arco, pasadizo excavado y escalera
m.textura('empedrado_oscuro', (PAS0, AY1, PAS1, TOPE - MURO))
m.textura('sillares', (PAS0 - 24, AY1, PAS0, TOPE - MURO), gira=90)
m.textura('sillares', (PAS1, AY1, PAS1 + 24, TOPE - MURO), gira=90)
d = ImageDraw.Draw(m.img)
for x in (PAS0 - 24, PAS0, PAS1, PAS1 + 24):
    d.line([(x, AY1), (x, TOPE - MURO)], fill=TINTA, width=3)
m.sombra((PAS0, AY1, PAS1, TOPE - MURO), 70, 4)
m.escalera((PAS0, TOPE - MURO - 40, PAS1, TOPE + 110), pie='abajo')    # baja a la esclusa atravesando el muro
m.madera([(PAS0 + 8, AY1 + 2), (PAS1 - 8, AY1 + 2), (PAS1 - 8, AY1 + 22), (PAS0 + 8, AY1 + 22)])   # la puerta de tablas
m.pluma.rect(PAS0 + 8, AY1 + 2, PAS1 - 8, AY1 + 22, grosor=3)
m.puente(0, AY1, sobre=(PAS0 - 24, PAS1 + 24))                         # el arco del viejo canal, encima
m.serrin(CX, CY, RX, RY)
m.gradas((300, 470 + D, 440, 1130 + D), filas=3, hacia='der')
m.gradas((960, 470 + D, 1100, 1130 + D), filas=3, hacia='izq')
m.gradas((520, 1190 + D, 880, 1290 + D), filas=2, hacia='arriba')
m.madera([(CL, GY0), (CR, GY0), (CR, GY1), (CL, GY1)])                 # la compuerta
m.pluma.rect(CL, GY0, CR, GY1, grosor=3)
for x in range(CL + 110, CR, 110):
    m.pluma.linea([(x, GY0), (x, GY1)], TINTA, 2.4)
m.escalera((985, 1285 + D, 1085, PY0), pie='arriba')                   # sube al palco
m.madera([(PX0, PY0), (PX1, PY0), (PX1, PY1), (PX0, PY1)])             # el palco de tablones
m.pluma.rect(PX0, PY0, PX1, PY1, grosor=3)
m.pluma.linea([(PX0 + 8, PY0 + 10), (980, PY0 + 10)], TINTA, 3.2)      # la baranda que da al foso

# ---- objetos
m.mesa(700, 1500 + D, w=110, h=60)
m.silla(700, 1568 + D, giro=3.1416)                                    # de cara al foso
p = m.pluma.en(0, 0)                                                   # el perro de hocico gris, a los pies
p.elipse(612, 1585 + D, 20, 11, relleno=(92, 70, 50), grosor=1.6)
p.elipse(634, 1578 + D, 8, 7, relleno=(150, 146, 140), grosor=1.4)
for (x, y) in ((300, 178), (300, 220), (300, 262), (358, 180), (358, 224), (416, 184)):   # jaulas vacías contra la pared
    m.jaula(x, y + D, vacia=True, w=54, h=38)
m.argolla(CL + 8, 1378 + D, hasta=(318, 1422 + D))
m.gente((304, 476 + D, 436, 1124 + D), 22, separacion=34)              # las gradas, llenas
m.gente((964, 476 + D, 1096, 1124 + D), 22, separacion=34)
m.gente((524, 1194 + D, 876, 1286 + D), 12, separacion=34)
m.gente((450, 330 + D, 620, 440 + D), 5)                               # los que no caben
m.gente((790, 330 + D, 950, 440 + D), 5)
m.gente((450, 1140 + D, 510, 1380 + D), 4)
m.gente((890, 1140 + D, 960, 1270 + D), 3)
m.gente((PAS0 + 4, AY1 + 60, PAS1 - 4, TOPE - MURO - 50), 3, separacion=44)   # la cola, en el pasadizo

# ---- ambiente
for (x, y) in ((466, 452), (934, 452), (466, 800), (934, 800), (466, 1150), (934, 1150), (820, 250), (290, 1230)):
    m.farol(x, y + D, radio=210)
m.farol(770, 1492 + D, radio=150)                                      # la lámpara de la mesa
m.farol(PAS1 - 14, AY1 + 60, radio=110)                                # un candil en el pasadizo
m.ambiente('anochecer')  # bajo tierra y con faroles: «noche» lo deja ilegible

# ---- rótulos y puntos
m.rotulo('Arco del viejo canal', 330, 22, tam=38)
m.flecha(700, AY1 + 36, 700, AY1 - 50)
m.texto(790, 28, 'al mercado, tras las jaulas')
m.texto(PAS1 + 40, AY1 + 14, 'puerta de tablas')
m.texto(PAS1 + 40, AY1 + 110, 'pasadizo')
m.punto(PAS0 - 62, AY1 + 110, 'La puerta escondida, el pasadizo y la escalera')
m.punto(CX, CY, 'El fondo de serrín')
m.punto(370, 440 + D, 'Las gradas de tablones')
m.punto(480, 1590 + D, 'El palco de Brannoc, sobre la compuerta')
m.punto(310, 1330 + D, 'La argolla')
m.punto(470, 222 + D, 'Las jaulas vacías')
m.punto(860, 1790 + D, 'El agua, tras la compuerta')

# ---- quién está dónde
IZQ, DER = CL - MURO - 12, CR + MURO + 12
m.ficha(700, 1570 + D, 'B', 'gris', rotulo='BRANNOC', sub='mira a la gente', rotulo_en=(DER, 1548 + D))
m.ficha(1035, 1240 + D, 'S', 'gris', rotulo='SKET', sub='al pie del palco', rotulo_en=(DER, 1218 + D))
m.ficha(330, 1430 + D, 'D', 'claro', rotulo='EL QUE DEBE', sub='atado a la argolla', rotulo_en=(IZQ, 1408 + D), alinea='der')
m.ficha(640, 280 + D, hueca=True, radio=24)
m.ficha(760, 280 + D, hueca=True, radio=24)
m.ficha(960, 1240 + D, hueca=True, radio=24, rotulo='LA BANDA', sub='puerta, cobro y bulla', rotulo_en=(DER, 258 + D))

salida = sys.argv[1] if len(sys.argv) > 1 else str(RAIZ / 'public/maps/legado/foso-brannoc.webp')
variante = sys.argv[2] if len(sys.argv) > 2 else str(RAIZ / 'public/maps/legado/foso-brannoc-posiciones.webp')
m.guardar(salida, posiciones=variante)
