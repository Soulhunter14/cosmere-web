"""«El callejón de las tenerías» (Urteau, de noche), hecho con mapkit sobre la base del callejón de la sesión 0. Es el mapa de las
escenas «El callejón de las tenerías» y «Los del ojo en el callejón» (docs/pantalla-director/guiones/legado/misiones-pella.md).

Uso: python scripts/mapas/legado/callejon_tenerias.py [<mapa.webp> [<mapa-posiciones.webp>]]
Sin argumentos escribe public/maps/legado/callejon-tenerias.webp y callejon-tenerias-posiciones.webp."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from mapkit import RAIZ, Mapa  # noqa: E402

W, ALTO = 1400, 2112
AGUA = 176                      # franja de canal arriba
MT = AGUA + 289                 # fin del muelle (la franja «muelle» mide 289): empieza el callejón
CL, CR = 568, 832               # caras interiores de los muros: 3 casillas de callejón
MURO = 26
XC = (CL + CR) // 2
PY0, PY1 = 1240, 1336           # la puerta baja de la tenería cerrada, en el muro de la izquierda
TOBI_Y = 1010                   # el canalón desde el que vigila Tobi, en el tejado de la derecha
PIPA_Y = 760                    # donde se enciende la pipa, al fondo (hacia el canal)

m = Mapa(W, ALTO, 'El callejón de las tenerías', 'de noche', semilla=31)

# ---- terreno
m.textura('agua', (0, 0, W, AGUA))
m.pegar('muelle', (0, AGUA), volteo='v')                              # el muelle del canal, con su escalera que baja al agua
m.textura('empedrado_oscuro', (CL, MT, CR, ALTO))
m.textura('tejados_izq', (0, MT, CL - MURO, ALTO))                    # las tenerías
m.textura('tejados_der', (CR + MURO, MT, W, ALTO))
m.muro((CL - MURO, MT, CL, ALTO))
m.muro((CR, MT, CR + MURO, ALTO))
m.sombra((CL, MT, CR, MT + 30), 150)
m.sombra((CL, MT, CL + 34, ALTO), 140)
m.sombra((CR - 18, MT, CR, ALTO), 90)

# ---- la puerta baja de la tenería cerrada: tablas en el hueco del muro
m.madera([(CL - MURO - 10, PY0), (CL + 4, PY0), (CL + 4, PY1), (CL - MURO - 10, PY1)])
m.pluma.rect(CL - MURO - 10, PY0, CL + 4, PY1, grosor=2.6)
m.pluma.linea([(CL - MURO - 4, (PY0 + PY1) / 2), (CL - 2, (PY0 + PY1) / 2)], (70, 50, 32), 1.6)
m.pluma.en(0, 0)

# ---- lo que huele a cuero y a cal: tinas y pieles junto a la tenería
for (x, y) in ((CL + 44, PY0 - 120), (CL + 40, PY1 + 86), (CL + 96, PY1 + 140)):
    m.tina(x, y, liquido=(196, 192, 176))
m.piel(CL + 70, PY0 - 70)
m.piel(CL + 22, PY1 + 160, w=36, h=40)
m.barril(CR - 40, 1620)
m.cajon(CR - 46, 1690, giro=0.2)

# ---- el canalón de Tobi: un trazo de tinta en el borde del tejado de la derecha
m.pluma.linea([(CR + MURO + 2, TOBI_Y - 90), (CR + MURO + 2, TOBI_Y + 90)], (60, 44, 30), 5.0)
m.pluma.en(0, 0)

# ---- ambiente: sin faroles; solo la brasa de la pipa
m.farol(XC + 30, PIPA_Y, radio=70)
m.ambiente('noche', ceniza=0.7, ceniza_contra=[(CL, 1), (CR, -1)],
           bruma=[(CL - 60, MT - 60, CR + 60, MT + 260), (CL - 60, ALTO - 300, CR + 60, ALTO + 20)], bruma_bordes=True)

# ---- rótulos y puntos
m.rotulo('El canal', W // 2, 24)
m.rotulo('Las tenerías', (CL - MURO) // 2, 1500, tam=40)
m.flecha(XC, ALTO - 170, XC, ALTO - 20)
m.texto(XC + 40, ALTO - 120, 'al mercado')
m.punto(XC + 80, ALTO - 220, 'La boca del mercado (de ahí viene la banda)')
m.punto(XC - 60, PIPA_Y, 'Al fondo, la brasa de la pipa')
m.punto(CR + MURO + 70, TOBI_Y, 'El tejado y el canalón de Tobi')
m.punto(CL - MURO - 60, (PY0 + PY1) // 2, 'La puerta baja de la tenería cerrada')
m.punto(XC + 70, MT - 70, 'La boca del canal')

# ---- quién está dónde: el momento del asalto (solo en la variante de posiciones)
IZQ, DER = CL - MURO - 14, CR + MURO + 14
m.ficha(XC + 30, PIPA_Y + 70, 'P', 'gris', rotulo='LA DE LA PIPA', sub='curtidora, pregunta', rotulo_en=(DER + 120, PIPA_Y + 40))
m.ficha(CR + MURO + 40, TOBI_Y + 60, 'T', 'claro', rotulo='TOBI', sub='vigía, doce años', rotulo_en=(DER + 120, TOBI_Y + 40))
m.ficha(CL + 50, ALTO - 300, 'H', 'gris', rotulo='UN HIJO', sub='la pata de mesa', rotulo_en=(IZQ, ALTO - 330), alinea='der')
for (x, y) in ((XC - 50, 1150), (XC + 50, 1150), (XC - 50, 1240), (XC + 50, 1240)):
    m.ficha(x, y, hueca=True, radio=26)
m.ficha(XC, 1350, 'C', 'gris', rotulo='EL DEL CUCHILLO', sub='a la espalda de la banda', rotulo_en=(DER + 120, 1330))
m.texto(XC + 100, 1180, 'LA BANDA', tam=28)
m.ficha(CR + MURO + 40, TOBI_Y - 70, 'M', 'rojo', rotulo='EL MATANEBLINO', sub='mata a Tobi; baja a la boca del mercado',
        rotulo_en=(DER + 120, TOBI_Y - 110))
m.ficha(XC, MT + 60, 'O', 'oro', rotulo='EL DEL OJO', sub='entra por la boca del canal', rotulo_en=(DER + 120, MT + 30))

salida = sys.argv[1] if len(sys.argv) > 1 else str(RAIZ / 'public/maps/legado/callejon-tenerias.webp')
variante = sys.argv[2] if len(sys.argv) > 2 else str(RAIZ / 'public/maps/legado/callejon-tenerias-posiciones.webp')
m.guardar(salida, posiciones=variante)
