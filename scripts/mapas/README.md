# mapkit: mapas para la pantalla del director

Librería de Python (Pillow) para construir mapas cenitales con el aspecto de los mapas de Legado: el fondo es **arte oficial
recortado al vuelo** (tejados, empedrado, sillares, tablas…) y encima van **objetos dibujados a tinta** con sombra, el **ambiente**
(hora, faroles, ceniza, bruma) y los **rótulos** (títulos, flechas, puntos numerados con leyenda, fichas de «quién está dónde»).

- `mapkit.py`: la librería. `catalogo.py`: genera `catalogo.webp`, la hoja de muestras con todas las texturas y objetos.
- `ejemplos/mercado_surcos.py`: un mapa completo y real (el mercado de los surcos de Urteau). Cópialo como punto de partida.
- `legado/`: los mapas de la campaña Legado hechos con el kit (`foso_brannoc.py`: un interior, de noche, con gradas y multitud;
  `urteau.py`: un plano de ciudad sobre el plano oficial de la Guía del mundo).

## Reglas

- **Las imágenes generadas llevan arte del libro: nunca se commitean** (ni el mapa en `public/maps/…`, ni `catalogo.webp`). El
  código de esta carpeta no lleva arte y sí se puede commitear.
- El script de cada mapa se guarda aquí, en `ejemplos/` o en una carpeta por campaña (`legado/…`), y escribe en
  `public/maps/<campaña>/<nombre>.webp` (y `<nombre>-posiciones.webp` si lleva fichas).
- Un mapa de escena es **solo guía para el director**: lo que salga en él tiene que estar en el texto de la escena. No inventes
  sitios ni PNJ; si falta algo, pregúntalo.
- Antes de dibujar, enseña el plan a Xavi (disposición, puntos, hora) y espera su visto bueno. Después mira el resultado tú mismo
  (convierte el .webp a .png y ábrelo) antes de enseñárselo.
- Para que se vea en la app basta con la línea `imagen: /maps/<campaña>/<nombre>.webp | Mapa: <título>` en la escena. Cargar la
  escena en la pantalla o en la Reserva es otro paso y solo se hace si Xavi lo pide.

## Empezar

```bash
python scripts/mapas/catalogo.py                    # mira scripts/mapas/catalogo.webp: qué arte y qué objetos hay
python scripts/mapas/ejemplos/mercado_surcos.py     # regenera el mercado (salida en public/maps/legado/)
```

```python
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))   # según dónde esté tu script, hasta scripts/mapas
from mapkit import RAIZ, Mapa

m = Mapa(1400, 1408, 'El patio de las tenerías', 'de noche', semilla=7)    # 88 px = 1 casilla = 1,5 m
m.textura('empedrado_oscuro', (0, 0, 1400, 1408))
m.textura('tejados_izq', (0, 0, 311, 1408))
m.muro((311, 0, 337, 1408))
for y in (300, 520, 740):
    m.tina(700, y)
m.farol(900, 520)
m.ambiente('noche', ceniza=1, ceniza_contra=[(337, 1)], bruma_bordes=True)
m.rotulo('El patio', 800, 40)
m.punto(760, 300, 'Las tinas de cal')
m.ficha(900, 700, 'H', 'gris', rotulo='HADRIN', sub='fuma, espera')
m.guardar(str(RAIZ / 'public/maps/legado/patio-tenerias.webp'),
          posiciones=str(RAIZ / 'public/maps/legado/patio-tenerias-posiciones.webp'))
```

## Cómo se piensa un mapa

1. **Medidas.** 88 px por casilla. Ancho habitual 1400 px (unas 16 casillas); el alto, el que pida la escena. Las cajas son
   `(x0, y0, x1, y1)` en píxeles, con el origen arriba a la izquierda. Define arriba las cotas con nombre (`CL`, `CR`, `CT`…) como
   hace el ejemplo: todo lo demás se coloca respecto a ellas.
2. **Terreno**, de abajo arriba y en el orden en que lo llamas: `textura` (suelos, tejados), `pegar` (una pieza entera, como la
   franja `muelle`), `paso`, `muro`, `sombra`, `rampa`, `escalera`. `puente` es la excepción: siempre queda por encima de los objetos.
3. **Objetos**: `puesto`, `jaula`, `perro`, `gallina`, `haz`, `tina`, `barril`, `cajon`, `piel`, `paja`, `mesa`, `silla`, `argolla`,
   `gradas`, `serrin` (fondo ovalado con valla) y `persona` / `gente(caja, n)` para dar bulto a una multitud. Dan sombra solos.
4. **Ambiente**: `farol(x, y)` y una llamada a `ambiente(hora, ceniza, ceniza_contra, bruma, bruma_bordes)`.
5. **Rótulos**: `rotulo` (versalitas), `texto`, `flecha`, `bucle`, `punto` (número + leyenda automática). La leyenda, el título
   y «1 casilla = 1,5 m» se añaden debajo del mapa al guardar.
6. **Fichas** (`ficha`): solo salen en la variante `posiciones=`. Pon los rótulos sobre los tejados (`rotulo_en`, `alinea`).
7. **Mesa** (`guardar(…, mesa=ruta)`): la variante para enseñar a los jugadores, `<nombre>-mesa.webp`: el mismo arte sin
   rótulos, flechas, puntos, leyenda ni fichas. Lo dibujado (una marca, una puerta) sí sale. Si los jugadores no deben verlo,
   construye el mapa dos veces con la misma semilla, la segunda sin ese dibujo, y guarda de ella solo la mesa
   (`guardar(mesa=ruta)`), como hace el ejemplo con la marca de ceniza.

El orden de capas lo impone el kit (terreno → sombras → tinta → puentes → ceniza → hora → faroles → bruma → rótulos → fichas), así
que da igual en qué orden llames a objetos, faroles y rótulos.

## Texturas (ver `catalogo.webp`)

| Nombre | Para qué |
|---|---|
| `empedrado_oscuro` | Suelo de calle, callejón o canal seco. Trae la cuadrícula; 3 × 7 casillas, se repite en espejo sin notarse. |
| `tejados_izq`, `tejados_der` | Hileras de casas a los lados de una calle vertical (311 y 245 px de ancho). Con `gira=90` sirven para una calle horizontal. |
| `muelle` | Franja de 1400 × 289 con adoquín, sillares, cajas y una escalera que baja (centro en x = 775). Se usa con `pegar`. |
| `sillares` | Piedra clara: puentes (`puente` la usa), plazas, muelles. |
| `adoquin_claro`, `bordillo`, `escalera` | Las usan `rampa`, `muro` y `escalera`. |
| `tablas` | Madera: mostradores (`puesto` la usa), tarimas y pasarelas con `madera(poligono)`. |
| `agua` | Agua oscura de canal con bruma. |
| `roca_cueva` | Roca de cueva. Sale del PDF oficial, que viene a baja resolución: vale de fondo, no de primer plano. |
| `urteau_oficial` | El plano oficial de Urteau de Isaac Stewart (Guía del mundo L.48), entero con su marco, 1901 × 1204. Se pega con `pegar(…, tam=…)`. |
| `pergamino` | Pergamino liso de ese plano. Lo usa `cartela`. |

Las zonas con textura sin cuadrícula (`sillares`, `tablas`, `roca_cueva`) pueden llevarla con `cuadricula(caja)`.

**Añadir una textura**: una línea en `TEXTURAS` de `mapkit.py` con la fuente, la caja del recorte y una descripción. Las fuentes
están en `FUENTES` (el mapa del callejón, el PDF «Mistborn Legacy GM Maps and Art» de Descargas y la «Guía del mundo» de
`Documents/Personal/Cosmere`; se pueden cambiar con las variables `MAPKIT_CALLEJON`, `MAPKIT_PDF_LEGADO` y `MAPKIT_PDF_GUIA`).
En un PDF, `'pdf_guia:54'` es la imagen incrustada mayor de la página 54 y `'pdf_guia:54:2'`, la segunda mayor. Una fuente nueva (otro PDF, otro mapa limpio) es una entrada más en `FUENTES` y
su rama en `_fuente`. Elige recortes sin rótulos y, si traen cuadrícula, que empiecen y acaben en una línea de ella. Después
regenera el catálogo y míralo.

## Planos de ciudad

Un plano de ciudad no va a 88 px por casilla: se pega entero un plano oficial y encima se marca lo de la campaña. El ejemplo es
`legado/urteau.py`.

- `Mapa(…, escala=None)` o un texto propio: quita «1 casilla = 1,5 m» de debajo del título.
- `pegar('urteau_oficial', (0, 0), tam=(W, H))`: el plano oficial como fondo. Mide todo en sus píxeles y pásalo al mapa con un
  factor (`P(x, y)` en el ejemplo).
- `tapar(caja, desde, solo_rojo=True)`: borra los números en círculo rojo del plano oficial reponiendo solo sus píxeles rojos con el
  terreno de `desde` (sin `solo_rojo`, copia la caja entera con el borde difuminado).
- `inundar(linea, ancho)`: pone agua en un surco seco (el azul pálido del plano) a lo largo de una polilínea, sin tocar manzanas ni
  pergamino, con olas a tinta.
- `cartela(caja, titulo, lineas, km=(px_por_km, '≈ 1 km'), norte=True)`: cartela de pergamino con doble filete, barra de escala y
  flecha de norte. Se pinta en el arte, así que sale también en la versión de mesa. Sirve para tapar la leyenda del libro.
- `guardar(…, mesa=…, recorte=(x0, y0, x1, y1), oval=(cx, cy, a, b))`: la mesa sin el marco del plano oficial. Recorta y vuelve
  pergamino lo que queda fuera de la elipse, que cierra con un doble filete; las cartelas se respetan. Solo cambia la mesa, y las x, y
  del JSON pasan a ser fracciones del recorte.
- `punto(…, clave='astillero')` y `guardar(…, puntos='x.json')`: un JSON con cada punto (número, clave, leyenda y x, y en fracción del
  arte, sin la leyenda de abajo), para situarlos sobre la versión de mesa en la app.

## Objetos nuevos

- **Una mercancía** para los puestos: una función con el decorador `@mercancia('nombre')` que dibuja con la pluma sobre el mostrador
  (x de 48 a 112, y de −52 a 52). El ejemplo define así `lena_con_marca`. Si es de uso general, ponla en `mapkit.py`.
- **Algo suelto**: `m.pluma` es la pluma de tinta. `m.pluma.en(cx, cy, giro)` fija el centro y después `rect`, `elipse`, `poligono`
  y `linea` dibujan en coordenadas locales con contorno tembloroso; acaba con `m.pluma.en(0, 0)`. Usa rellenos opacos (la capa de
  tinta no mezcla transparencias) y la paleta sepia de los objetos que ya hay. Si va a reutilizarse, hazlo método de `Mapa`.

## Límites

- El kit compone con el arte que hay: calles, tejados, muelles, canales, madera y algo de cueva, todo del Legado (Nacidos de la
  Bruma). Un sitio sin nada parecido (un bosque, un interior noble) habrá que dibujarlo a tinta o buscarle una fuente nueva.
- `rampa` solo hace rampas verticales y `puente` y `paso` solo horizontales.
- Las fuentes son rutas de este equipo. Si falta una, `catalogo.py` marca sus texturas como «NO DISPONIBLE».
