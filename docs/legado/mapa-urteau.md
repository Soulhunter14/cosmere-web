# Legado · Mapa de Urteau

Plano de la ciudad para el director, campaña 5 «Legado» (Nacidos de la Bruma, Era 1), en 1023, dos semanas después de la caída de
Luthadel. Hecho el 15 de diciembre de 2026.

- **Script:** `scripts/mapas/legado/urteau.py` (mapkit). Se regenera con `python scripts/mapas/legado/urteau.py`.
- **Imágenes** (llevan arte del libro: **nunca se commitean**):
  - `public/maps/legado/urteau.webp`: el del director, con puntos y leyenda.
  - `public/maps/legado/urteau-mesa.webp`: el plano sin puntos ni rótulos de campaña, para los jugadores. Desde el 16 dic 2026 va
    recortado al óvalo de la ciudad, sin el marco del libro (1130 × 696), para que en un móvil los lugares no se solapen.
- **Lugares:** `scripts/mapas/legado/urteau-lugares.json`, cada punto con su número, su clave y su posición (x, y en fracción del
  plano), para situarlo encima de la versión de mesa. No va a `public/`, porque lo que se sirve ahí lo puede descargar cualquiera.
- **Base:** el plano oficial de Isaac Stewart, «Urteau, tras la caída del Ciudadano», Guía del mundo L.48 / PDF 54
  (`SPA_Mistborn_World_Guide.pdf`; página del libro = página del PDF − 6). Encima:
  - el agua del canal grande;
  - el camino de sirga, a trazos claros;
  - una cartela con la escala y el norte, que tapa la leyenda del libro.

  Se borraron los siete números del libro: la Casa del Ciudadano no existe aún en 1023, y los otros seis van como puntos propios.

## Decisiones de Xavi (15 dic 2026)

Aprobó la propuesta entera («hazlo con tus propuestas»):

1. **Base:** el plano oficial, con capas encima. No se redibuja a tinta.
2. **Canal grande:** el surco del sur. Entra por el sureste (canal arriba) y pasa bajo el barrio de los toneleros y las tenerías. Sale por el suroeste (canal abajo), hacia el puesto de control y Luthadel. Es el único con agua: lo demás son surcos secos, como en el canon.
3. **Mercado de los Surcos = Pozo del Mercado** del canon.
4. **El astillero de Hesta y la dársena de la compuerta**, juntos donde el surco seco de los toneleros toca el canal grande. El astillero «da al surco seco» (como se leyó en la mesa) y tiene su puerta del agua al canal (como se dijo después).
5. **El Ahorcado**, en el extremo este de Las Gradas, los barrios bajos del canon, a unos 40 minutos a pie del astillero. No está en el puerto.
6. **La calle de los sastres** va junto a Las Calles Blancas, y el **Registro de Canales**, junto a los cantones de la isla central.
7. **El cementerio de barcazas**, en el surco ancho rayado al sur del canal, al este del aserradero.
8. **Sin murallas ni fortaleza Venture** en el plano: el plano oficial no las trae.
9. **Escala aproximada** («≈ 1 km» en la cartela), además de los tiempos.
10. **No entran los lugares escritos que no se han jugado**: la fragua de Ruda, el comedor de los Buvidas y el almacén C13 de Velstane.
11. Hay **versión de mesa**: el plano sin puntos ni rótulos de campaña.

## Escala y orientación

- **Norte arriba [inferido]:** la rosa del libro lleva glifos y ninguna «N».
- **1 km ≈ 230 px del plano oficial ≈ 169 px del mapa [inferido].** Sale de dos tiempos de la campaña, a unos 4 km/h y con rodeos
  por puentes y escaleras de los surcos:
  - **Astillero de Hesta → El Ahorcado: 40 minutos a pie** (sesión 1, transcripción ids 824, 861 y 950). El mensajero, corriendo,
    tardó 15 (id 867). En el plano hay unos 2,6 km en línea recta.
  - **Surcos → calle de los sastres: «a media hora»** (`misiones-pella.md`, «La calle de los sastres»). En el plano, del Pozo del
    Mercado a la calle de los sastres hay unos 1,4 km en línea recta.
- Con esa escala, Urteau mide **unos 6 km de este a oeste**. Encaja con el Manual (L.41 / PDF 47), que la cuenta entre las ciudades
  más grandes del mundo.
- **Urteau → Luthadel: 21 días de canal** (Legado L.43 / PDF 46).
- **Escala de los mapas de escena:** 1 casilla = 1,5 m. El surco del mercado mide 9 casillas, unos 13,5 m de ancho (`mercado-surcos.webp`).

## Los puntos

Fuentes:
- **J** = jugado en la sesión 1 (6 dic 2026). Ids de `Documents/Personal/Cosmere/sesiones/legado-2026-12-06/transcripcion-pro.json`.
- **E** = escrito y no jugado (guiones de `docs/pantalla-director/guiones/legado/`).
- **C** = canon.

| N.º | Clave | Lugar | Qué es y quién está | Fuente |
|---|---|---|---|---|
| 1 | `barcaza` | La barcaza de la banda | Amarrada en el canal grande, a dos calles de los surcos secos. En la sesión 0, Enge la amarró en «un muelle olvidado, entre cascos podridos». Desde el callejón de las tenerías se llega antes por el canal. | J (id 1015); `sesion-2-barcaza.md`; `sesion-0.md` |
| 2 | `mercado` | Mercado de los Surcos | En el fondo de un canal seco, en los barrios bajos. Están el leñero (puesto de la ceniza), el pescadero, los matones de Brannoc y el arco de los animales. | J (ids 47, 251); `misiones-pella.md`; mapa `mercado-surcos` |
| 3 | `tenerias` | Callejón de las tenerías | Detrás de las tenerías, entre el mercado y el canal grande, con el canal al fondo. Allí murió Tobi, y hubo pelea con los del ojo. Bajo la tenería cerrada se reúne la célula de Hadrin. | J (id 367); `misiones-pella.md`; mapa `callejon-tenerias` |
| 4 | `almacen-quemado` | Solar del almacén quemado | «Un solar entre dos tenerías, en los surcos, el de la valla caída»: el almacén de los Hijos de la Ceniza. | E: `misiones-hijos.md`, `misiones-pella.md` |
| 5 | `puerto` | Puerto del canal y su taberna | En la orilla oeste del canal grande, entre casas apiñadas: zona de pescadores con barcos amarrados y almacenes. Está la taberna de pescadores, con el tabernero que tomó a Jacks por el Ministerio. Canal abajo del astillero. | J (ids 113, 182) |
| 6 | `aserradero` | Aserradero de Marl | Da al canal grande. Al este quedan los surcos secos y el cementerio. | E: `mision-barcaza-materiales.md` |
| 7 | `cementerio` | Cementerio de barcazas | Donde el surco se ensancha: barcazas varadas, con Oslen, los Merrin y la barcaza enterrada. En el borde está la caseta de la guarnición, con su campana. | E: `mision-barcaza-materiales.md` |
| 8 | `tres-hogares` | Casa de los tres hogares | Casa de vecinos torcida, apoyada en el muro del canal grande. Viven Tamsa, los Corrin y Oslo, arriba. Tiene el desagüe del muro. | E: `misiones-hijos.md` |
| 9 | `darsena` | Dársena de la compuerta | El surco de los toneleros desembocaba por una compuerta en el canal grande. Tiene un arco en el muro, tapado por una barcaza hundida y una cadena, y al fondo el varadero del gremio. | E: `mision-barcaza-sitio.md` |
| 10 | `astillero` | Astillero de Hesta | Una nave de madera con la puerta clavada, que da al surco seco del barrio de los toneleros. Tiene su puerta del agua al canal, cerrada. Hesta vive en el cobertizo de al lado. La banda del foso la usaba de almacén, con jaulas y pienso. Está canal arriba del puerto. | J (ids 182, 311, 857); `mision-barcaza-reparar.md` |
| 11 | `ahorcado` | El Ahorcado y su foso | Un tugurio en una zona apartada de los barrios bajos, con dos porteros. El foso y la caja fuerte de Brannoc están en el sótano. Queda a 40 minutos a pie del astillero. | J (ids 824, 939, 954); `misiones-mercado.md` |
| 12 | `sastres` | Calle de los sastres: Velstane | En el centro, «a media hora de los surcos». Están la sastrería Velstane y la lavandería de la planchadora (la puerta de al lado, con la marca de los Hijos). | J (id 406: «Batel»); `misiones-pella.md`; Legado L.29 / PDF 32 |
| 13 | `registro` | Registro de Canales | La antigua casa del Cantón de Recursos, con el obligador Dross. | E: `mision-barcaza-licencia.md` |
| 14 | `acueducto` | Acueducto de Lord Fedre | — | C: Guía L.48 |
| 15 | `calles-blancas` | Las Calles Blancas | — | C: Guía L.48 |
| 16 | `inquisicion` | Cantón de la Inquisición | — | C: Guía L.48 |
| 17 | `intercambio` | Edificio de Intercambio | — | C: Guía L.48 |
| 18 | `plaza-vieja` | Plaza de la Vieja Ciudad | — | C: Guía L.48 |
| 19 | `ortodoxia` | Cantón de la Ortodoxia | — | C: Guía L.48 |
| 20 | `puesto-control` | Al sur: puesto de control y Luthadel | Una viga cruza el canal y hay una caseta de piedra en la orilla (en el plano, la oeste: ahí el canal baja de norte a sur). Desde allí hay 21 días hasta Luthadel. | C: Legado L.40 / PDF 43, L.43 / PDF 46; `mision-barcaza-licencia.md` |

**Recolocados el 17 dic 2026** (Xavi vio «una taberna en el agua»): el 5, el 20, el 8 y el 11 quedaban a menos de 6 px del agua o
dentro de un surco seco, y en el móvil el marcador tapaba el canal. Ahora el 5 y el 20 están en la orilla oeste, el 8 en la manzana
del muro y el 11 en la primera manzana junto a Las Gradas. Hay que reimportar el JSON.

Rótulos de campaña: «Canal grande» y «Barrio de los toneleros». Del libro quedan «Pozo del Mercado», «Las Gradas» y «Calle del
Arroyo del Oeste».

## Canon de Urteau (resumen)

- **Guía L.47 / PDF 53:**
  - Urteau es la capital del Dominio Septentrional y una de las ciudades más antiguas.
  - Sus surcos son canales manchados de ceniza que llevan siglos sin agua. Los más conocidos son el pozo del mercado y las Gradas, hacinadas.
  - Los barrios nobles tienen edificios de madera, vidrieras y jardines.
- **Guía L.48 / PDF 54:**
  - Hay minas de estaño y carbón cerca de la ciudad, y el comercio va por ríos y canales.
  - Bajo Urteau hay una reserva de agua oculta del lord Legislador.
- **Guía L.118 / PDF 124:** la Casa Venture gobierna Urteau.
- **Guía L.129 / PDF 135:** Straff deja Urteau para sitiar Luthadel.
- **Legado L.27 / PDF 30 y L.40 / PDF 43:**
  - La barcaza atraca a las afueras.
  - Los surcos de la ciudad están secos.
  - Los caballos tiran por el camino de sirga hasta el puesto de control.
- **Novela, sin cita:** los canales secos sirven de calles, y abajo vive la gente pobre.

## Contradicciones conocidas

- **El agua.** El canon dice que todos los surcos están secos. En la campaña el canal grande lleva agua: es «el único de Urteau que todavía lleva agua» (decisión de campaña).
- **El Ahorcado.** `misiones-mercado.md` dice «en el puerto» y «sótano viejo del puerto», pero lo jugado y este plano lo ponen en los barrios bajos, junto a Las Gradas. El guion está por corregir.
- **El foso.** `foso-brannoc.webp` y el punto 7 de `mercado-surcos.webp` lo ponen bajo el arco de los animales del mercado, pero lo jugado lo pone en el sótano de El Ahorcado. Los mapas de escena están desfasados.
- **El taller de Hesta.** `mision-barcaza-reparar.md` lo pone en «el surco seco del barrio de los toneleros», y en el mismo guion la barcaza sale «por la puerta del agua» al canal. En el plano están las dos cosas.
- **Las murallas.** La sesión 0 cuelga los estandartes de Straff de las murallas, pero el plano oficial no dibuja murallas.
