"""«El mercado de los surcos» (Urteau, al caer el sol), hecho con mapkit. Es el ejemplo completo del kit y el generador real del
mapa de las escenas «El mercado al caer el sol» y «¿Le queda carbón?» (docs/pantalla-director/guiones/legado/misiones-pella.md).

Uso: python scripts/mapas/ejemplos/mercado_surcos.py [<mapa.webp> [<mapa-posiciones.webp> [<mapa-mesa.webp>]]]
Sin argumentos escribe public/maps/legado/mercado-surcos.webp, mercado-surcos-posiciones.webp y mercado-surcos-mesa.webp (la de
mesa es para enseñar a los jugadores: sin rótulos, puntos ni leyenda, y sin el círculo de ceniza del leñero)."""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from mapkit import RAIZ, Mapa, dib_haz, mercancia  # noqa: E402

W, ALTO = 1400, 2480
CT = 289                        # fin de la calle de los surcos (la franja «muelle» mide 289), empieza el canal
CL, CR = 337, 1129              # caras interiores de los muros: 9 casillas de canal
MURO = 26
PASILLO_IZQ, PASILLO_DER = CL + 244, CR - 244
Y0, PASO = 440, 132             # primera tabla y distancia entre tablas
RY0, RY1 = 1100, 1440           # rampa de carros
TY0, TY1 = 1895, 2010           # salida a las tenerías
AY0, AY1 = 2250, 2370           # el arco del viejo canal
FX0, FX1 = 575, 675             # la puerta del foso, escondida bajo el arco tras una pila de jaulas
SXC = 775                       # centro de la escalera de bajada (la que trae la franja «muelle»)
CON_MARCA = True                # el círculo de ceniza del leñero: los jugadores no lo ven en la versión de mesa


@mercancia('lena_con_marca')
def _(p):
    """El mostrador del leñero: ceniza intacta, el círculo pintado con el dedo y el trazo de escoba que no llega; debajo, leña."""
    p.rect(47, -53, 113, -14, relleno=(170, 166, 158), tinta=None)
    if CON_MARCA:
        anillo = [(84 + 13 * math.cos(math.radians(a)), -34 + 13 * math.sin(math.radians(a))) for a in range(215, 510, 12)]
        p.linea(anillo, (244, 240, 230), 3.0, tiembla=False)
    p.linea([(49, -34), (69, -34)], (214, 208, 198), 5.5)
    for y in (0, 24, 46):
        dib_haz(p, 81, y)


def construir(con_marca):
    """El mercado entero. Sin la marca (la versión de mesa) todo lo demás sale idéntico: misma semilla y mismos sorteos."""
    global CON_MARCA
    CON_MARCA = con_marca
    m = Mapa(W, ALTO, 'El mercado de los surcos', 'al caer el sol', semilla=23)

    # ---- terreno
    m.textura('empedrado_oscuro', (CL, CT, CR, ALTO))                     # el fondo del canal seco
    m.textura('tejados_izq', (0, CT, CL - MURO, ALTO))
    m.textura('tejados_der', (CR + MURO, CT, W, ALTO))
    m.pegar('muelle', (0, 0))                                             # la calle de los surcos, con su escalera de bajada
    m.paso((0, RY0 + 50, CL - MURO, RY1 - 70))                            # paso entre casas hasta la rampa
    m.paso((CR + MURO, TY0, W, TY1))                                      # callejón de las tenerías
    m.muro((CL - MURO, CT, CL, ALTO))
    m.muro((CR, CT, CR + MURO, ALTO))
    m.textura('empedrado_oscuro', (CL - MURO, RY0 + 50, CL + 2, RY1 - 70))  # hueco del muro para la rampa
    m.sombra((CL, CT, CR, CT + 34), 150)
    m.sombra((CL, CT, CL + 26, ALTO), 120)
    m.sombra((CR - 14, CT, CR, ALTO), 70)
    m.rampa((CL - MURO, RY0, CL - MURO + 104, RY1), pie='abajo', muro='izq')
    m.escalera((CR - 116, TY0, CR + 40, TY1), pie='izq')                  # sube hacia la derecha, atraviesa el muro
    m.puente(AY0, AY1, sobre=(CL - MURO, CR + MURO), penumbra=(CL, AY1, CR, ALTO))

    # ---- los puestos: dos hileras
    TIPOS = ['sacos', 'jaulas', 'telas', 'nabos', 'sacos', 'telas', 'jaulas', 'nabos', 'sacos', 'telas', 'jaulas', 'nabos']
    ESPECIAL = {('izq', 0): 'amuletos', ('izq', 2): 'pan', ('der', 9): 'vacia', ('der', 10): 'lena_con_marca',
                ('izq', 10): 'jaulas', ('izq', 11): 'perros', ('der', 8): 'jaulas'}
    pos = {}
    for lado in ('izq', 'der'):
        for i in range(12):
            y0 = Y0 + i * PASO
            if lado == 'izq' and RY0 - 30 < y0 + PASO and y0 < RY1 + 10:
                continue                                                  # el pie de la rampa
            if lado == 'der' and i == 11:
                continue                                                  # la escalera de las tenerías
            tipo = ESPECIAL.get((lado, i), TIPOS[(i + (3 if lado == 'der' else 0)) % 12])
            estrecho = tipo == 'amuletos'
            cx = (CL + 128 if lado == 'izq' else CR - 128) + random.uniform(-4, 4)
            cy = y0 + (34 if estrecho else 59 + random.uniform(-3, 3))
            if tipo == 'lena_con_marca':                                  # medio recogido: haces donde estaba la lona
                for (bx, by) in ((10, -30), (-10, 6), (22, 34)):
                    m.haz(cx + bx, cy + by)
            pos[(lado, i)] = m.puesto(cx, cy, mira='der' if lado == 'izq' else 'izq', mercancia=tipo, medio_alto=34 if estrecho else 59,
                                      lona='recogida' if tipo == 'lena_con_marca' else 'entera', sin_ceniza=(tipo == 'vacia'))

    # ---- el arco de los animales y las tenerías
    for (x, y) in ((400, 2080), (462, 2150), (392, 2200), (1050, 2075), (990, 2140), (1070, 2185), (930, 2200), (480, 2215)):
        m.jaula(x, y, giro=random.uniform(-0.3, 0.3))
    m.perro((770, 2110), (806, 2130))
    m.perro((870, 2095), (838, 2128))
    m.perro((520, 2100), (548, 2076))
    m.perro((860, 2190), (822, 2205))
    for (x, y) in ((640, 2075), (905, 2150), (740, 2190), (1010, 2215), (450, 2095)):
        m.gallina(x, y)
    m.paja((CL + 30, 2040, CR - 30, AY0 - 6))
    # la entrada al foso no se ve desde el mercado: una puerta de tablas en la sombra del arco, tapada por jaulas vacías apiladas
    m.madera([(FX0, AY0 - 16), (FX1, AY0 - 16), (FX1, AY0 + 4), (FX0, AY0 + 4)])
    m.pluma.rect(FX0, AY0 - 16, FX1, AY0 + 4, grosor=2.4)
    for (x, y) in ((FX0 - 6, AY0 - 44), (FX0 + 50, AY0 - 40), (FX1 + 4, AY0 - 46), (FX0 + 22, AY0 - 78), (FX1 - 22, AY0 - 80)):
        m.jaula(x, y, giro=random.uniform(-0.12, 0.12), w=56, h=36, vacia=True)
    m.persona(FX1 + 52, AY0 - 30, giro=3.4)                                # uno de Brannoc, sentado junto a las jaulas
    for (x, y) in ((1262, TY0 + 34), (1336, TY0 + 40), (1296, TY1 - 30)):
        m.tina(x, y)
    m.piel(1360, TY1 - 52)

    # ---- ambiente
    for (lado, y, on) in (('izq', 550, True), ('der', 704, True), ('izq', 968, True), ('der', 1232, True), ('izq', 1560, True),
                          ('der', 1628, True), ('izq', 1892, True), ('der', 2030, True), ('der', 2160, True),
                          ('der', 436, False), ('izq', 1270, False)):
        m.farol(PASILLO_IZQ + 12 if lado == 'izq' else PASILLO_DER - 12, y, encendido=on)
    m.ambiente('anochecer', ceniza=1, ceniza_contra=[(CL, 1), (CR, -1)], bruma=[(CL - 40, AY1 + 10, CR + 40, ALTO + 20)], bruma_bordes=True)

    # ---- rótulos y puntos
    m.rotulo('La calle de los surcos', 400, 22)
    m.flecha(SXC, CT - 150, SXC, CT + 40)
    m.texto(SXC + 96, CT - 44, 'bajada')
    m.texto(20, RY0 + 96, 'Rampa')
    m.texto(20, RY0 + 130, 'de carros')
    m.flecha(170, RY0 + 222, CL + 50, RY0 + 222)
    m.flecha(CR - 96, (TY0 + TY1) // 2, CR + MURO + 76, (TY0 + TY1) // 2)
    m.texto(CR - 150, TY1 + 8, 'subida')
    m.rotulo('Al callejón', (CR + MURO + W) // 2, TY1 + 14, tam=34)
    m.rotulo('de las tenerías', (CR + MURO + W) // 2, TY1 + 52, tam=34, mayuscula=False)
    m.rotulo('Arco del viejo canal', (CL + CR) // 2 + 130, AY0 + 40, tam=38)

    gx, gy = (PASILLO_IZQ + PASILLO_DER) / 2, 900                         # los guardias pasean en bucle por el pasillo
    pan, amul, viejo, lenero = pos[('izq', 2)], pos[('izq', 0)], pos[('der', 9)], pos[('der', 10)]
    m.punto(pan.x + 66, pan.y, 'La mujer del pan de ayer')
    m.bucle(gx, gy, 84, 230)
    m.punto(gx, gy, 'Los dos guardias de las castañas')
    m.punto(amul.x + 66, amul.y, 'Amuletos de latón «contra la bruma»')
    m.punto(viejo.x - 66, viejo.y, 'El viejo que barre su tabla')
    m.punto(lenero.x - 70, lenero.y + 14, 'El leñero: la marca de ceniza', r=31)
    m.punto(700, 2140, 'El arco de los animales')
    m.punto(FX0 - 56, AY0 - 50, 'La puerta del foso, escondida tras las jaulas')

    # ---- quién está dónde (solo en la variante de posiciones)
    IZQ, DER = CL - MURO - 14, CR + MURO + 14                             # dónde empiezan los rótulos, sobre los tejados
    for (x, y) in ((SXC + 44, CT - 110), (SXC - 44, CT - 40), (SXC + 44, CT - 40)):
        m.ficha(x, y, hueca=True, radio=24)
    m.ficha(SXC - 44, CT - 110, hueca=True, radio=24, rotulo='LA BANDA', sub='baja por la escalera', rotulo_en=(DER, CT + 30))
    m.ficha(gx - 36, gy - 120, 'G', 'rojo')
    m.ficha(gx + 30, gy - 68, 'G', 'rojo', rotulo='LOS GUARDIAS', sub='pasean comiendo castañas', rotulo_en=(IZQ, gy + 20), alinea='der')
    m.ficha(viejo.x + 74, viejo.y, 'V', 'claro', rotulo='EL VIEJO', sub='barre su tabla', rotulo_en=(DER, viejo.y - 26))
    m.ficha(lenero.x + 74, lenero.y + 8, 'L', 'gris', rotulo='EL LEÑERO', sub='ata haces, no mira', rotulo_en=(DER, lenero.y - 22))
    m.ficha(pan.x - 74, pan.y, 'P', 'claro', rotulo='LA DEL PAN', sub='regala mendrugos', rotulo_en=(IZQ, pan.y - 26), alinea='der')
    m.ficha(FX0 - 56, AY0 - 116, 'A', 'gris', rotulo='EL APOSTADOR', sub='tablilla en mano', rotulo_en=(IZQ, AY0 - 140), alinea='der')
    return m


salida = sys.argv[1] if len(sys.argv) > 1 else str(RAIZ / 'public/maps/legado/mercado-surcos.webp')
variante = sys.argv[2] if len(sys.argv) > 2 else str(RAIZ / 'public/maps/legado/mercado-surcos-posiciones.webp')
mesa = sys.argv[3] if len(sys.argv) > 3 else str(RAIZ / 'public/maps/legado/mercado-surcos-mesa.webp')
construir(True).guardar(salida, posiciones=variante)
construir(False).guardar(mesa=mesa)              # la de mesa, sin el círculo de ceniza
