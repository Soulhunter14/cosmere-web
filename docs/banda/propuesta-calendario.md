# Calendario de la banda

> 5 de diciembre de 2026. Xavi: «Quiero que ciertas misiones se solapen en un calendario y no puedan completarse o cambien según el
> transcurso». Decidido con él: el calendario es una **pestaña de La banda**, las misiones tienen **un día**, y **el director ve cosas
> que los jugadores no**. Opción B aprobada: calendario + enlaces (Cartel, Metas, Reserva) + solapes por parte del día + Perdido /
> Cambiado / Aplazar + chip en la Reserva + tarjeta en la pantalla. Y además: **«Pasar semanas» siempre lleva a un lunes**.

## Reglas (caseras: el Manual no tiene calendario)

- **Días.** La banda cuenta días desde el 1 (`calendario.dia`) y sabe qué día de la semana fue el día 1 (`inicioSemana`, 0 = lunes).
  «Ajustar» cambia el número de hoy o su día de la semana sin tocar nada más.
  - **El calendario del libro** (6 dic 2026). En Nacidos de la bruma, cada era tiene el suyo (`WorldConfig.calendario`, `CalendarioMundo`):
    la semana va de hies a cobes (hies = lunes … cobes = domingo [inferido]), la era 1 cuenta 8 meses de 28 días (años IF) y la era 2,
    16 meses de 23 días (años PC). «Ajustar» pide también la fecha de hoy y guarda la del día 1 (`calendario.fechaInicio`). Con ella
    los días se leen como «estes, 12 de Primer Mes» y la cabecera de la rejilla es Hi Ac Es Pe Ci La Co. Sin fecha, «Día 12 · estes».
    Stormlight no cambia. No hay festividades.
  - **Vista por meses** (6 dic 2026, aprobada por Xavi). Con la fecha del libro, la rejilla enseña un **mes del libro entero**:
    - La cabecera dice el mes y el año («Primer Mes del 1023 IF»), con «Días 29 a 56» de la campaña debajo. Las flechas pasan de mes
      en mes; «Hoy» vuelve al mes de hoy. La de atrás se apaga en el mes del día 1.
    - Las filas van de hies a cobes y cubren las semanas del mes. En la era 1 son 4 filas solo si el 1 del mes cae en hies, porque
      «Ajustar» fija el día de la semana y la fecha por separado; si no cuadran, salen 5. En la era 2 son 4 o 5.
    - Cada casilla lleva el día del mes. Los días de las semanas de alrededor que no son del mes salen apagados, con borde
      discontinuo, y se pueden elegir. Los días anteriores al día 1 quedan vacíos.
    - El día de campaña va en el aria-label de la casilla y en el título del día elegido («estes, 12 de Primer Mes · día 40 · hoy»).
    - Sin fecha del libro, la rejilla sigue mostrando 3 semanas con «Días X a Y». Si el mundo tiene calendario del libro, el director
      ve una línea que dice que la fecha se pone en Ajustar.
    - Código: `mesDelDia` y `textoMes` en `fechas.ts`, y `PanelCalendario.tsx`.
- **Pasar días** (en la pestaña Calendario) solo mueve el calendario: sueldos, obras, sucesos y mercado negro siguen en «Pasar
  semanas». Antes de confirmar dice qué vence, qué caduca en el Cartel, qué había en los días que pasan y qué hay el día nuevo.
- **Pasar semanas** mueve el calendario hasta el **lunes** (hies, con el calendario del libro) siguiente a las N semanas: desde un
  miércoles, 1 semana son 5 días; desde un lunes, 7. Su resumen tiene una sección «Calendario» (antes → después y lo que vence).
- **Eventos.** Un evento es un día, una ventana («del día 3 al 7») o algo que se repite («cada 7 días desde el día 4»), con una parte
  del día opcional (por la mañana, por la tarde, al anochecer, de noche) y un enlace opcional a un aviso del Cartel, a una meta o
  (desde el 6 dic 2026) a un contacto de la banda («Va con: Hijos de la Ceniza»).
  - Desde el 6 dic 2026 (`VERSION_BANDA` 8), una ventana puede no tener último día: «Desde el día 4, sin plazo». Solo sale en la
    rejilla su primer día, nunca vence y se cierra a mano o con su aviso.
  - Lo que se repite puede tener último día («cada jueves desde el día 4 hasta el 25»). Cuando pasa, vence como los demás. Sin último
    día, se repite siempre, como los eventos que ya había.
  - Un evento enlazado con un aviso puede **contar desde que la banda lo acepte** (`EventoPrivado.alAceptar`: `{ dias, diaSemana }`).
    Al aceptarlo en el Cartel, el evento y el plazo del aviso se mueven: empieza `dias` días después y, si tiene `diaSemana`, el primer
    día de la semana así desde entonces («el primer cines tras aceptarla» es `{ dias: 1, diaSemana: cines }`). Un evento semanal sin
    `diaSemana` conserva su día de la semana.
  - **Al cerrarse un aviso**, sus eventos pendientes se cierran con él: «Cumplido» si se cumplió y «Perdido» en los demás casos.
  - Las misiones de la pantalla llegan al calendario desde la hoja «Añadir al panel de la banda», con lo que dice su guion
    (`docs/pantalla-director/guion-formato.md`, «El calendario de una misión»). Los eventos de una escena, desde «Eventos de esta
    escena» («Eventos de una escena»).
- **Solapes.** Dos eventos pendientes de un día (o que se repiten) el mismo día y a la misma parte del día **se solapan**: la banda no
  llega a todo. Se marcan en la rejilla (borde rojo y aviso) y en la tarjeta. Las ventanas no se solapan.
- **Vencer.** Un evento vence cuando pasa su último día (`hasta`, o el «último día real» del director). Nunca cambia solo: aparece en
  «Vencidos» (solo el director) y el director lo **cierra** como Cumplido, Perdido o Cambiado con un desenlace que leen todos, o lo
  **aplaza** N días. Se puede reabrir.
- **Cartel.** Los plazos de los avisos pasan de semanas a **días** («Último día del plazo»); las hojas viejas se convierten solas
  (semanas × 7 desde hoy). El aviso publicado caduca al pasar su último día (como antes); el aceptado queda «Fuera de plazo». Un
  interruptor decide si los jugadores ven el plazo. Los plazos salen en la rejilla como puntos de otro color.

## Lo que solo ve el director

- Un evento puede estar **oculto** (por defecto al crearlo): solo el director lo ve, con un candado y en rojo. Mostrarlo lo publica
  y se anota en el registro.
- Cada evento tiene una parte privada en `BandaSecretos.calendario.privados`: notas, **último día real** (puede ser antes que el
  que creen los jugadores), qué pasa si pasa sin la banda, cómo puede cambiar, y la **misión de la pantalla** (el `grupo:` de sus
  escenas).
- Los borradores (eventos ocultos) viven en `secretos.calendario.borradores`, así que los jugadores no los reciben.

## La pantalla del director

- **Reserva:** cada misión cuyo grupo coincide con la «misión de la pantalla» de un evento muestra un chip con su día y lo que
  queda («Día 7 · domingo · por la mañana · En 4 días», «Vencido» en rojo, o su desenlace si está cerrado).
- **Grupo → Banda:** «Hoy es el día N · x», un aviso si hoy hay eventos a la misma hora y hasta 4 eventos que vienen (los vencidos
  primero), además de los perjuicios activos. Enlaza a La banda; los días se pasan solo desde allí.

## Datos (sin API ni migración)

- `VERSION_BANDA = 6` (8 desde el 6 dic 2026: `hasta` puede ser null, `EventoPrivado.alAceptar`, `calendario.fechaInicio` y el enlace
  `contacto`). Una app vieja abre una hoja más nueva en solo lectura. La hoja es JSON opaco para la API.
- Público (`BandaEstado.calendario`): `{ dia, inicioSemana, fechaInicio, eventos: EventoCalendario[] }` (`fechaInicio`:
  `{ anio, mes (desde 0), dia (desde 1) }` o null). `EventoCalendario`: `id, titulo, texto,
  desde, hasta, momento, cadaDias, enlace, estado ('pendiente'|'cumplido'|'perdido'|'cambiado'), desenlace, creadoEn, cerradoEn`.
  El historial cerrado se recorta a 150 eventos.
- Privado (`BandaSecretos.calendario`): `{ borradores: EventoCalendario[], privados: Record<id, EventoPrivado> }`.
- Cartel: `Aviso.diaLimite` (público, solo si se muestra) y `AvisoPrivado.diaLimite` (sustituye a `semanasRestantes`).
- Registro: tipo de movimiento `calendario` («Pasan 2 días: …», «Pasa 1 semana, hasta el lunes día 8…»).
- Código: `src/pages/banda/calendario.ts` (días, vistas, solapes y operaciones), `fechas.ts` (nombres de los días y fechas del libro),
  `useCalendarioMundo.ts`, `PanelCalendario.tsx`, `hojasCalendario.tsx`;
  `pantalla/bandaPantalla.ts` y `pantalla/TarjetaBanda.tsx` (chip `PlazoMision` y tarjeta).

## Ejemplo de Legado (probado en la réplica local y deshecho)

- Día 2, de noche: «Pelea en el foso: Tizón contra la perra de Varg» (visible, misión «Mercado · La noche del foso») y «Cavar la
  barcaza enterrada» (oculto, misión «Barcaza · Conseguir materiales») → se solapan.
- Día 7, por la mañana: «Inspección del Registro de Canales» (visible; último día real el 6; si pasa sin la banda, la guarnición se
  queda la barcaza).
- Pasar 2 días → día 3: los dos del día 2 vencen; la pelea se cierra Cumplida, la barcaza se aplaza al día 3. Pasar 1 semana desde
  el miércoles 3 → lunes 8.

## Sin probar

- La vista del jugador (Claude no inicia sesión por nadie): los eventos ocultos y los datos privados no deberían llegarle porque
  viven en `BandaSecretos`, pero conviene mirarlo con una cuenta de jugador.
