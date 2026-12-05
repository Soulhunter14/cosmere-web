# Metas de banda

> 5 de diciembre de 2026. La banda tiene metas, como pedía el Manual de Nacidos de la bruma (cap. 8, «Metas y recompensas de
> organización» y «Mejoras de organización», L.297-298 / PDF 303-304), y que `propuesta.md` (§2.3, §4.1) preveía sin programar.
> Segunda ronda (mismo día, decisión de Xavi): como máximo **3 metas** a la vez, una **recompensa predefinida y oculta** por meta y un
> **perjuicio** mientras sigue activa. Tercera ronda (también el 5 de diciembre): cada **hito** puede llevar su propio perjuicio, que se quita
> al cumplirlo.

## Reglas

- **Oficial:** quien lidera la organización escoge las metas y las encarga a uno o varios personajes, que las suman a sus metas. Hay
  tantas metas activas a la vez como la escala. Suelen avanzar un hito por sesión. Al concluir una, la recompensa es una **mejora de
  organización** que se escoge una sola vez (salvo Reclutamiento, hasta cuatro): Equipo avanzado, Héroes del pueblo, Reclutamiento
  (+1 escala), Red de contactos ampliada (una vez por sesión), Red de transporte y Refugio (un refugio nuevo o una mejora en uno que ya
  tengáis). Si lidera un PJ, puede pactar con la DJ una mejora única.
- **Casero:** en la app el director crea, asigna, marca, concluye, abandona y borra las metas; los jugadores con la hoja compartida
  las leen. Cada hito tiene nombre (tres por defecto, hasta seis) y se cumplen en cualquier orden. Reclutamiento sube la escala sin
  el tope del rango del líder (como el resto de la banda, D4 de `propuesta.md`).
- **Casero (segunda ronda):** hasta **3 metas activas**, sea cual sea la escala (`CatalogoBanda.metasMaximas`; sin él, la escala). Al
  crear la meta el director decide su **recompensa**: una mejora de refugio gratis (en el refugio elegido, con sus semanas de obra o ya
  hecha), una mejora de organización u **otra cosa** dicha con palabras (un trabajador, un contacto…, que se apunta a mano en su
  pestaña). Solo el director la ve hasta que la meta se concluye; al concluir puede cambiarla y entonces se revela a todos. Abandonar
  una meta no revela nada. Cada meta lleva además un **perjuicio** que la banda sufre mientras sigue activa: por ahora es solo un
  texto que leen todos (en la pestaña y en las Metas de quien la lleva); si tendrá efecto en la hoja está por decidir.
- **Casero (tercera ronda):** cada hito puede llevar un **perjuicio** opcional que la banda sufre hasta cumplirlo; al marcar el hito
  desaparece y al desmarcarlo vuelve. Lo ven todos. Sin efectos automáticos: el director aplica a mano lo que diga (+2 a los sucesos,
  desventaja, una prueba…). Ejemplo de Xavi, «Una nueva banda, un nuevo escondrijo»: Conseguir materiales → «Llueve dentro»; Reparar →
  «Barco de noble»; Licencia → «Sin papeles».

## Datos (sin API ni migración)

Todo vive en el documento de la banda (`CrewSheets.State`, que el servidor guarda sin interpretar):

- `BandaEstado.metas: MetaBanda[]` (`titulo`, `descripcion`, `hitos: HitoMeta[]` con `texto`, `hecho`, `en` y `perjuicio`, `asignadaA`, `estado`
  activa | concluida | abandonada, `perjuicio`, `recompensa` {`nombre`, `detalle`} solo cuando está concluida, `creadaEn`, `cerradaEn`).
- `BandaSecretos.recompensasMetas: Record<metaId, RecompensaMeta>` (en `GmState`, que los jugadores no reciben): `tipo`
  mejora-refugio | mejora-organizacion | otra, `nombre`, `detalle`, `mejora`, `refugioId`, `mejoraRefugio`, `yaHecha`.
- `BandaEstado.mejorasOrganizacion: MejoraOrganizacion[]` (`mejora` = id del catálogo o `propia` con `nombre`, `detalle`, `metaId`, `en`).
- `TipoMovimiento` gana `meta`. `VERSION_BANDA` pasa a **2**, en la segunda ronda a **3** y en la tercera a **4**: una app más vieja abre la hoja en solo
  lectura en vez de guardar encima y perder las metas, el perjuicio o la recompensa. Los movimientos que escribe el servidor (aportes,
  almacén) editan el JSON en su sitio y las conservan.
- **Migración:** ninguna reescritura. Las metas de la versión 2 se normalizan con `perjuicio` vacío y sin recompensa oculta (el director
  la pone al editarlas); las concluidas antes muestran la mejora de organización que dieron (`mejorasOrganizacion` con su `metaId`).
  Los hitos anteriores a la versión 4 quedan sin perjuicio.
- `perjuiciosActivos(banda)` (en `estado.ts`) junta los perjuicios en vigor: el de cada meta activa y los de sus hitos sin cumplir.
- Catálogo (`CatalogoBanda`): `reglasMetas` y `mejorasOrganizacion` (`MejoraOrganizacionDef`: `descripcion`, `efecto`, `casero`,
  `vecesMax`, `aplicacion` escala | refugio, `unaVezPorSesion`), en `src/data/mistborn/banda/index.ts`, con palabras propias (sin
  ninguna secuencia de 8 palabras igual que el libro, comprobado contra PDF 300-306).

## Operaciones (`src/pages/banda/operaciones.ts`)

`guardarMeta` (crear con el tope `topeMetas`, o editar conservando los hitos cumplidos; guarda la recompensa oculta en los secretos),
`marcarHito`, `concluirMeta(metaId, recompensa)` (exige todos los hitos; revela la recompensa en la meta y borra el secreto; una mejora
de refugio, o la mejora de organización Refugio, se pone gratis con `construirMejora`, con sus semanas de obra o ya hecha; solo una
mejora de organización entra en «Mejoras de la banda»; Reclutamiento sube la escala), `abandonarMeta` (la recompensa sigue oculta),
`borrarMeta` (borra también el secreto) y `quitarMejoraOrganizacion` (no deshace lo que hizo). Red de contactos ampliada se
marca como usada en `ventajasUsadas` (`mejora-organizacion:<id>`), que «Nueva sesión» reinicia.

## Interfaz

- Pestaña **Metas** de la banda (`PanelMetas.tsx`, hojas en `hojasMetas.tsx`): metas en marcha con el tope («N de 3»), hitos como
  casillas, el perjuicio, la recompensa oculta (solo el director), «Concluir y revelar» cuando están todos, «Mejoras de la banda»,
  metas cerradas con lo que ganó la banda y las reglas. Encima, el recuadro **«Perjuicios activos»** (`PerjuiciosActivos.tsx`), y bajo
  cada hito sin cumplir, su perjuicio. El editor tiene un campo de perjuicio bajo cada hito.
- **Pantalla del director**, panel Grupo: la tarjeta **«Banda»** (`pantalla/TarjetaBanda.tsx`) con los mismos perjuicios activos y un
  enlace a la banda; solo en mundos con banda y cuando hay alguno. Lee la hoja con la misma consulta (`claveBanda`). Borrar, abandonar y quitar piden confirmación.
- En las **Metas** de cada personaje, la sección «De la banda» (solo lectura) con las metas activas que lleva, su perjuicio y el de cada hito sin cumplir
  (`MetasDeBandaPersonaje.tsx`, carga perezosa; solo si el mundo tiene banda y el usuario la puede leer).
- El Registro tiene el filtro «Metas».

## Pendiente

- «Reabrir» una meta concluida (deshacer la escala o la mejora del refugio) no existe: se corrige a mano.
- Si los perjuicios tendrán un efecto en la hoja (y cuál) lo decide Xavi; hoy son solo texto.
- Unir un hito con un aviso del Cartel (cerrar el encargo marca el hito) queda como idea.
