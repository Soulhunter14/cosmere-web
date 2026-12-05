"""«El foso bajo el arco»: el foso de perros de Brannoc, una esclusa vieja bajo el arco de los animales del mercado de los surcos.
Escenas «El foso bajo el arco» y «Brannoc» de la misión «Mercado · La noche del foso»
(docs/pantalla-director/guiones/legado/misiones-mercado.md). Enlaza por arriba con el mapa del mercado (la escalera bajo el arco).

Uso: python scripts/mapas/legado/foso_brannoc.py [<mapa.webp> [<mapa-posiciones.webp>]]
Sin argumentos escribe public/maps/legado/foso-brannoc.webp y foso-brannoc-posiciones.webp."""
import sys
from pathlib import Path

from PIL import ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from mapkit import RAIZ, TINTA, Mapa  # noqa: E402

W, ALTO = 1400, 1900
CL, CR = 260, 1140              # caras interiores de la esclusa: 10 casillas
MURO = 60
AY1 = 120                       # hasta aquí, el arco (visto desde arriba)
GY0, GY1 = 1480, 1520           # la compuerta vieja
PX0, PX1, PY0, PY1 = 400, 1100, 1400, 1650      # el palco, sobre la compuerta
CX, CY, RX, RY = 700, 800, 220, 330             # el fondo de serrín

m = Mapa(W, ALTO, 'El foso bajo el arco', 'la noche de peleas', semilla=41)

# ---- terreno
m.textura('roca_cueva', (0, 0, W, ALTO))
m.sombra((0, 0, W, ALTO), 90, 1)                                       # la roca, bien al fondo
m.textura('empedrado_oscuro', (CL, AY1, CR, GY0))
m.textura('agua', (CL, GY1, CR, ALTO))
m.sombra((CL, GY1, CR, ALTO), 40, 1)
m.textura('sillares', (CL - MURO, 0, CL, ALTO), gira=90)               # los muros de la esclusa
m.textura('sillares', (CR, 0, CR + MURO, ALTO), gira=90)
d = ImageDraw.Draw(m.img)
for x in (CL - MURO, CL, CR, CR + MURO):
    d.line([(x, 0), (x, ALTO)], fill=TINTA, width=3)
m.sombra((CL, AY1, CL + 26, GY0), 130)
m.sombra((CR - 16, AY1, CR, GY0), 80)
m.escalera((640, AY1, 760, 290), pie='abajo')                          # baja del mercado
m.puente(0, AY1, sobre=(CL - MURO, CR + MURO))                         # el arco del viejo canal, encima
m.serrin(CX, CY, RX, RY)
m.gradas((300, 470, 440, 1130), filas=3, hacia='der')
m.gradas((960, 470, 1100, 1130), filas=3, hacia='izq')
m.gradas((520, 1190, 880, 1290), filas=2, hacia='arriba')
m.madera([(CL, GY0), (CR, GY0), (CR, GY1), (CL, GY1)])                 # la compuerta
m.pluma.rect(CL, GY0, CR, GY1, grosor=3)
for x in range(CL + 110, CR, 110):
    m.pluma.linea([(x, GY0), (x, GY1)], TINTA, 2.4)
m.escalera((985, 1285, 1085, PY0), pie='arriba')                       # sube al palco
m.madera([(PX0, PY0), (PX1, PY0), (PX1, PY1), (PX0, PY1)])             # el palco de tablones
m.pluma.rect(PX0, PY0, PX1, PY1, grosor=3)
m.pluma.linea([(PX0 + 8, PY0 + 10), (980, PY0 + 10)], TINTA, 3.2)      # la baranda que da al foso

# ---- objetos
m.mesa(700, 1500, w=110, h=60)
m.silla(700, 1568, giro=3.1416)                                        # de cara al foso
p = m.pluma.en(0, 0)                                                   # el perro de hocico gris, a los pies
p.elipse(612, 1585, 20, 11, relleno=(92, 70, 50), grosor=1.6)
p.elipse(634, 1578, 8, 7, relleno=(150, 146, 140), grosor=1.4)
for (x, y) in ((300, 178), (300, 220), (300, 262), (358, 180), (358, 224), (416, 184)):   # jaulas vacías contra la pared
    m.jaula(x, y, vacia=True, w=54, h=38)
m.argolla(CL + 8, 1378, hasta=(318, 1422))
m.gente((304, 476, 436, 1124), 22, separacion=34)                      # las gradas, llenas
m.gente((964, 476, 1096, 1124), 22, separacion=34)
m.gente((524, 1194, 876, 1286), 12, separacion=34)
m.gente((450, 330, 620, 440), 5)                                       # los que no caben
m.gente((790, 330, 950, 440), 5)
m.gente((450, 1140, 510, 1380), 4)
m.gente((890, 1140, 960, 1270), 3)

# ---- ambiente
for (x, y) in ((466, 452), (934, 452), (466, 800), (934, 800), (466, 1150), (934, 1150), (820, 250), (290, 1230)):
    m.farol(x, y, radio=210)
m.farol(770, 1492, radio=150)                                          # la lámpara de la mesa
m.ambiente('anochecer')  # bajo tierra y con faroles: «noche» lo deja ilegible

# ---- rótulos y puntos
m.rotulo('Arco del viejo canal', 380, 36, tam=38)
m.flecha(700, 262, 700, 150)
m.texto(776, 150, 'al mercado')
m.punto(590, 250, 'La escalera y la puerta')
m.punto(CX, CY, 'El fondo de serrín')
m.punto(370, 440, 'Las gradas de tablones')
m.punto(480, 1590, 'El palco de Brannoc, sobre la compuerta')
m.punto(310, 1330, 'La argolla')
m.punto(470, 222, 'Las jaulas vacías')
m.punto(860, 1790, 'El agua, tras la compuerta')

# ---- quién está dónde
IZQ, DER = CL - MURO - 12, CR + MURO + 12
m.ficha(700, 1570, 'B', 'gris', rotulo='BRANNOC', sub='mira a la gente', rotulo_en=(DER, 1548))
m.ficha(1035, 1240, 'S', 'gris', rotulo='SKET', sub='al pie del palco', rotulo_en=(DER, 1218))
m.ficha(330, 1430, 'D', 'claro', rotulo='EL QUE DEBE', sub='atado a la argolla', rotulo_en=(IZQ, 1408), alinea='der')
m.ficha(640, 340, hueca=True, radio=24)
m.ficha(760, 340, hueca=True, radio=24)
m.ficha(960, 1240, hueca=True, radio=24, rotulo='LA BANDA', sub='puerta, cobro y bulla', rotulo_en=(DER, 318))

salida = sys.argv[1] if len(sys.argv) > 1 else str(RAIZ / 'public/maps/legado/foso-brannoc.webp')
variante = sys.argv[2] if len(sys.argv) > 2 else str(RAIZ / 'public/maps/legado/foso-brannoc-posiciones.webp')
m.guardar(salida, posiciones=variante)
