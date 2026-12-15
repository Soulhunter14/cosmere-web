# La banda · Mapa

Pestaña «Mapa» de La banda: es el plano de la ciudad con los lugares que la banda conoce. El director tiene todos los lugares; los
jugadores solo ven los que él les va revelando, uno a uno. Pedido por Xavi el 15 dic 2026: «las localizaciones no deben mostrarse
sino eres Admin y quiero que las vayan descubriendo y yo se las libero».

## Qué ve cada uno

- **El director:**
  - Ve el plano con todos los lugares. Los revelados llevan su número en la mesa; los ocultos salen atenuados, con un ojo tachado.
  - Al tocar un lugar ve una ficha con lo que saben los jugadores, su propia nota y los botones «Revelar a los jugadores» u
    «Ocultar», «Editar», «Mover» y «Quitar» (este pide confirmación).
  - «Añadir un lugar» funciona así: se pulsa y luego se toca el mapa.
  - «Importar lugares» lee el JSON de un mapa de mapkit, que trae el plano y los lugares.
  - El engranaje cambia la imagen y el título del plano.
  - Debajo del plano hay dos listas, «Revelados» y «Ocultos · solo los ves tú». Los ocultos se revelan con un toque.
- **Un jugador con quien está compartida la banda:**
  - Ve el mismo plano con los lugares revelados, numerados por orden de revelación (1, 2, 3…).
  - Al tocar uno lee su nombre y lo que el director ha escrito para los jugadores.
  - Debajo tiene la lista «Lugares conocidos». Si no hay ninguno: «El director aún no os ha mostrado ningún lugar».
- **Para todos:** el plano se amplía a 1×, 2× o 3× y se mueve con el dedo, con el scroll del propio recuadro. Los lugares no cambian
  de tamaño al ampliar.

Los números de la mesa son los mismos para el director y para los jugadores: «el 3» es el tercer lugar revelado. El número del mapa
generado (el del PNG del director) solo lo ve el director, en la lista de ocultos.

## Dónde se guarda (sin API ni migración)

La hoja de banda (`CrewSheets`) ya tiene dos documentos JSON que el servidor guarda tal cual. `GmState` nunca se envía a un jugador.

- **`BandaSecretos.mapa.lugares`** (privado) guarda todos los lugares. Cada uno es un `LugarMapa`: `id`, `clave` (la del mapa
  generado), `n`, `nombre`, `x`, `y` (en fracción de la imagen), `notaPublica` y `notaDirector`.
- **`BandaEstado.mapa`** (público) guarda `imagen`, `titulo` y `lugares`, una lista de `LugarConocido`: `id`, `nombre`, `x`, `y`,
  `nota` y `reveladoEn`. Solo están los revelados, en el orden en que se revelaron.
- **Revelar** copia el lugar a la parte pública, sin la nota del director, y lo anota en el Registro (tipo «Mapa»): «Lugar
  descubierto: …».
- **Ocultar** lo saca de la parte pública. **Quitar** lo borra de las dos. Ambas cosas solo se anotan en el registro privado.
- **Editar o mover un lugar revelado** cambia también su copia pública.
- **`VERSION_BANDA` pasa de 9 a 10.** Una app vieja abre una hoja de la versión 10 en solo lectura, así que no puede borrar el mapa
  al guardar.
- Todas las operaciones del mapa son del director y están en `src/pages/banda/mapa.ts`. Un jugador guarda solo la hoja pública y su
  copia del mapa se conserva tal cual.

**Una rendija.** Las imágenes de `public/maps` se pueden descargar si se conoce su ruta. El plano de la app debe ser la versión de
mesa (`-mesa.webp`, sin lugares). La versión del director (`urteau.webp`) no se enlaza desde ninguna parte, pero tampoco está
protegida.

## Importar un mapa de mapkit

`scripts/mapas/` escribe `<mapa>-lugares.json` junto a su script, con `guardar(…, puntos=…)`. Fuera de `public/` para que no se
pueda descargar. El JSON trae:

```json
{ "titulo": "Urteau", "ancho": 1400, "alto": 887, "imagen": "/maps/legado/urteau-mesa.webp",
  "puntos": [ { "n": 1, "clave": "barcaza", "leyenda": "La barcaza de la banda", "x": 0.6339, "y": 0.7282 } ] }
```

- Los lugares llegan **ocultos**.
- Reimportar el mismo JSON reconoce cada lugar por su `clave`: lo recoloca y le pone el número nuevo, pero conserva el nombre y las
  notas editados en la app. Los que no estaban se añaden.
- El plano se toma del JSON (`imagen`). El título solo se toma si el mapa aún no tenía uno.

## Ficheros

- `src/pages/banda/estado.ts`: tipos `MapaBanda`, `LugarConocido`, `LugarMapa`, `SecretosMapa`; su normalización; `VERSION_BANDA` 10;
  tipo de movimiento `mapa`.
- `src/pages/banda/mapa.ts`: `leerLugares`, `guardarPlano`, `importarLugares`, `crearLugar`, `guardarLugar`, `revelarLugar`,
  `ocultarLugar`, `quitarLugar`.
- `src/pages/banda/PanelMapa.tsx`: el visor y las listas. `src/pages/banda/hojasMapa.tsx`: las hojas de lugar, de plano y de
  importación.
- `src/pages/banda/BandaPage.tsx`: la pestaña «Mapa», segunda de la cinta. Se abre directamente con `?pestana=mapa`.
- `src/pages/banda/PanelRegistro.tsx`: la etiqueta «Mapa» en el filtro del registro.

## Probarlo en local (campaña 5, réplica de PRO)

1. Servidores con `WEB_CARPETA=cosmere-web-mapa` (mismo puerto 5176).
2. Como director, en La banda → Mapa → «Importar lugares», elegir `scripts/mapas/legado/urteau-lugares.json` (del repo principal). Salen
   20 lugares ocultos sobre el plano de Urteau.
3. Revelar dos o tres. En Historia → Registro aparece «Lugar descubierto: …».
4. Como jugador con la banda compartida, o mirando la respuesta de `GET /campaigns/5/crew` con su sesión: solo llegan los revelados, y
   `gmState` llega a `null`.
5. Ocultar uno y ver que los números de los demás se recolocan.
