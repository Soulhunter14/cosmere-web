# Metas de banda

> 5 de diciembre de 2026. La banda tiene metas, como pedía el Manual de Nacidos de la bruma (cap. 8, «Metas y recompensas de
> organización» y «Mejoras de organización», L.297-298 / PDF 303-304), y que `propuesta.md` (§2.3, §4.1) preveía sin programar.

## Reglas

- **Oficial:** quien lidera la organización escoge las metas y las encarga a uno o varios personajes, que las suman a sus metas. Hay
  tantas metas activas a la vez como la escala. Suelen avanzar un hito por sesión. Al concluir una, la recompensa es una **mejora de
  organización** que se escoge una sola vez (salvo Reclutamiento, hasta cuatro): Equipo avanzado, Héroes del pueblo, Reclutamiento
  (+1 escala), Red de contactos ampliada (una vez por sesión), Red de transporte y Refugio (un refugio nuevo o una mejora en uno que ya
  tengáis). Si lidera un PJ, puede pactar con la DJ una mejora única.
- **Casero:** en la app el director crea, asigna, marca, concluye, abandona y borra las metas; los jugadores con la hoja compartida
  las leen. Cada hito tiene nombre (tres por defecto, hasta seis) y se cumplen en cualquier orden. Reclutamiento sube la escala sin
  el tope del rango del líder (como el resto de la banda, D4 de `propuesta.md`).

## Datos (sin API ni migración)

Todo vive en el documento de la banda (`CrewSheets.State`, que el servidor guarda sin interpretar):

- `BandaEstado.metas: MetaBanda[]` (`titulo`, `descripcion`, `hitos: HitoMeta[]` con `texto`, `hecho` y `en`, `asignadaA`, `estado`
  activa | concluida | abandonada, `creadaEn`, `cerradaEn`).
- `BandaEstado.mejorasOrganizacion: MejoraOrganizacion[]` (`mejora` = id del catálogo o `propia` con `nombre`, `detalle`, `metaId`, `en`).
- `TipoMovimiento` gana `meta`. `VERSION_BANDA` pasa a **2**: una app de la versión 1 abre la hoja en solo lectura en vez de guardar
  encima y perder las metas. Los movimientos que escribe el servidor (aportes, almacén) editan el JSON en su sitio y las conservan.
- Catálogo (`CatalogoBanda`): `reglasMetas` y `mejorasOrganizacion` (`MejoraOrganizacionDef`: `descripcion`, `efecto`, `casero`,
  `vecesMax`, `aplicacion` escala | refugio, `unaVezPorSesion`), en `src/data/mistborn/banda/index.ts`, con palabras propias (sin
  ninguna secuencia de 8 palabras igual que el libro, comprobado contra PDF 300-306).

## Operaciones (`src/pages/banda/operaciones.ts`)

`guardarMeta` (crear con el tope de la escala, o editar conservando los hitos cumplidos), `marcarHito`, `concluirMeta` (exige todos los
hitos; Reclutamiento sube la escala; Refugio pone gratis la mejora elegida en el refugio elegido con `construirMejora`, con sus semanas
de obra o ya hecha), `abandonarMeta`, `borrarMeta` y `quitarMejoraOrganizacion` (no deshace lo que hizo). Red de contactos ampliada se
marca como usada en `ventajasUsadas` (`mejora-organizacion:<id>`), que «Nueva sesión» reinicia.

## Interfaz

- Pestaña **Metas** de la banda (`PanelMetas.tsx`, hojas en `hojasMetas.tsx`): metas en marcha con el tope, hitos como casillas,
  «Concluir» cuando están todos, «Mejoras de la banda», metas cerradas y las reglas. Borrar, abandonar y quitar piden confirmación.
- En las **Metas** de cada personaje, la sección «De la banda» (solo lectura) con las metas activas que lleva
  (`MetasDeBandaPersonaje.tsx`, carga perezosa; solo si el mundo tiene banda y el usuario la puede leer).
- El Registro tiene el filtro «Metas».

## Pendiente

- «Reabrir» una meta concluida (deshacer la escala o la mejora del refugio) no existe: se corrige a mano.
- Unir un hito con un aviso del Cartel (cerrar el encargo marca el hito) queda como idea.
