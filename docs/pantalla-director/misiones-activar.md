# Añadir una misión al panel de la banda desde una escena, y la Reserva con todo relacionado

Diseño aprobado por Xavi el 5 dic 2026 y cambiado el 6 dic 2026 (ver «Cambio del 6 dic 2026»). Hay dos partes:

- **Desde una escena.** Una escena de la sesión declara las misiones secundarias que puede abrir. Mientras se juega, un botón
  **«Añadir al panel de la banda»** publica la misión en el Cartel de La banda y la enlaza con el hito de una meta. **No toca
  las escenas de la sesión**: el director las pasa a mano desde la Reserva.
- **Desde la Reserva.** Cada misión muestra su estado y todo lo que tiene relacionado: si está en el panel de la banda y si está
  **aceptada** o **pendiente de aceptar**, el hito, los eventos del calendario y sus escenas.

### Cambio del 6 dic 2026

Palabras de Xavi: «La opción que quiero no es activar misión sino añadirla al panel de la banda». Y: «Seré yo quien manualmente
añada esas escenas desde la reserva (pero en la reserva sí que quiero que se muestren las misiones que tiene elegidas en el panel
y el estado aceptadas o pendiente de aceptar)».

- El botón «Activar misión» pasa a ser **«Añadir al panel de la banda»**. Si el aviso ya está en el Cartel, el botón lo dice
  (**«En el panel · pendiente de aceptar»** o **«En el panel · aceptada»**) y la hoja ya no crea nada: solo deja aceptarla o
  cambiar el hito.
- La hoja **ya no añade escenas a la sesión** ni ofrece «Ir a la escena».
- La hoja siempre publica: un aviso nuevo, el borrador si lo hay, o reconoce el que ya existe. Ya no hay interruptor «Publicar».
- **«La banda ya la acepta» viene desmarcado**: lo normal es que quede pendiente de aceptar y se acepte en el Cartel.
- La bitácora anota **«Misión en el Cartel»** («<grupo> (pendiente de aceptar)» o «(aceptada)») solo cuando se publica algo.
- En la Reserva, la fila del aviso pasa a llamarse **«Panel de la banda»**, con su estado aparte del de las escenas:
  - «Aceptada»;
  - «Pendiente de aceptar»;
  - «Borrador sin publicar»;
  - «No está en el panel»;
  - o cómo se cerró.
- Los estados «En curso» y «En el Cartel» de §3 se llaman ahora **«Aceptada»** y **«Pendiente de aceptar»**.

### El calendario de la misión (6 dic 2026)

Palabras de Xavi: cada misión tiene que decir cuándo empieza, si se repite (cada X días, o «los martes») y si se agota, para que vaya
al calendario.

- El guion de la misión lo dice con cuatro líneas bajo su `# Grupo`: `empieza:`, `repite:`, `acaba:` y `momento:`. Formato y
  ejemplos: `guion-formato.md`, «El calendario de una misión».
- La hoja «Añadir al panel de la banda» propone el evento del calendario, enlazado con el aviso, y pone el plazo del aviso cuando
  la misión se agota. El director puede cambiar el evento antes de guardar. Si la misión ya tiene un evento pendiente, no añade otro.
- Si la misión empieza «al aceptarla» y la banda la acepta más tarde en el Cartel, el evento y el plazo se mueven a ese día
  (`EventoPrivado.alAceptar`).
- Cuando el aviso se cierra (cumplido, fallido, rechazado, retirado o caducado), sus eventos pendientes se cierran con él.
- La Reserva muestra en la fila «Calendario» lo que dice el guion mientras no hay evento.
- `VERSION_BANDA` pasa a 8: eventos sin último día y eventos repetidos con último día. Sin API ni migraciones.

Segunda tanda, aprobada por Xavi el mismo día:

- **El calendario del libro** por mundo y era: fechas («estes, 12 de Primer Mes») y días de Scadrial. «Ajustar» pide la fecha de hoy.
- **`empieza: cines`** es el primer cines después del día en que la banda acepta el aviso, nunca ese mismo día. Si lo acepta más
  tarde, se vuelve a calcular. `empieza:` y `acaba:` también aceptan fechas del libro («3 de Segundo Mes», «20 de Lers»).
- **`aviso:`** bajo el `# Grupo` empieza «Qué se cuenta» de un aviso nuevo. Un borrador o un aviso publicado no se tocan. La
  Reserva lo muestra en la fila «Aviso».
- **`evento:`** en una escena: eventos sin aviso, con «Añadir al calendario» y enlace a un contacto. Ver `guion-formato.md`,
  «Eventos de una escena».

Las tareas T3, T4 y T7 de abajo describen la versión del 5 dic. Donde chocan con este apartado, manda este.

No hay cambios en la API ni migraciones: la pantalla y la banda son documentos JSON.

---

## 1. Decisiones

| # | Decisión |
| --- | --- |
| 1 | **La identidad de una misión es el nombre de su `# Grupo`**, comparado con `foldText` (sin mayúsculas ni tildes). Es la clave con la que la Reserva ya agrupa las escenas (`reserva.ts`) y con la que el calendario enlaza un evento con su misión (`EventoPrivado.mision`). No hay un registro de misiones: cada cosa apunta al grupo. Cambiar el nombre del grupo en el Markdown rompe los enlaces, igual que pasa con las decisiones. |
| 2 | **El gancho es una línea de metadatos `mision:`** debajo del título de la escena, una por misión y repetible, como `imagen:`. El valor es el grupo de la misión. |
| 3 | El gancho es **una herramienta del director**: no es una prueba, ni una decisión, ni una marca, y los jugadores no lo ven. Aun así, una escena de sesión solo lo lleva si Xavi lo aprueba (la regla de «solo narración»). |
| 4 | El bloque **«Misiones de esta escena»** se ve **siempre** en la escena, no solo cuando es la escena actual, y lleva un botón por misión. |
| 5 | «Añadir al panel de la banda» abre una hoja de confirmación. **«La banda ya la acepta»** viene desmarcado: el aviso queda pendiente de aceptar. Si se marca, queda aceptado («En curso» en el Cartel). (Hasta el 6 dic venía marcado.) |
| 6 | El aviso guarda la misión en su **parte privada** (`AvisoPrivado.mision`). El hito al que sirve es **público** (`Aviso.hito`): los jugadores ven «Hito de la meta …». |
| 7 | **El estado de una misión no se guarda: se calcula** a partir de su aviso y de dónde están sus escenas. |
| 8 | La hoja aplica primero el cambio de la banda, que se valida en el momento, y después la nota de la bitácora. Si la banda no lo admite, no se toca nada. Si después falla el guardado de la banda en el servidor, la hoja lo dice y se puede repetir sin duplicar nada: encuentra el aviso que ya hay. |

## 2. Formato (`docs/pantalla-director/guion-formato.md` y `FORMATO_GUION`)

```markdown
## La marca de ceniza: «El mercado al caer el sol»
tipo: exploración
mision: Mercado · La noche del foso
mision: Mercado · Lo que se vende bajo el latón
```

- **Clave:** `mision` (también vale `misión`). Una línea por misión. El valor es el `# Grupo` de la misión tal como está escrito
  en su guion.
- El botón nunca toca las escenas: esté o no la misión en la Reserva, solo publica el aviso.

## 3. Estado de una misión (calculado)

Una misión puede tener tres fuentes. El estado se decide con la primera regla que se cumpla:

1. **Cerrada.** El aviso está cerrado:
   - cumplido → «Cumplida»;
   - fallido → «Fallida»;
   - rechazado, caducado o descartado → «Caducada».
2. **Jugada.** Todas sus escenas están jugadas u omitidas, o archivadas en sesiones anteriores, y ninguna sigue en la sesión ni en
   la reserva.
3. **En la sesión.** Alguna de sus escenas está en `escenasPropias`.
4. **Aceptada.** El aviso está aceptado.
5. **Pendiente de aceptar.** El aviso está publicado.

En la Reserva, la fila **«Panel de la banda»** dice el estado del aviso aparte (`estadoEnPanel` en `mision.ts`), porque «En la
sesión» tapa si la banda la aceptó. Cuando el estado sale solo del aviso (reglas 1, 4 y 5), la Reserva no repite la etiqueta.
6. **En la reserva.** Sus escenas están en la reserva, o solo tiene un borrador de aviso.

Las tres fuentes son:
- las escenas de la reserva, de la sesión y del historial, por `grupo`;
- el aviso, buscado en `cartel` y en `borradores` por `AvisoPrivado.mision`;
- los eventos del calendario, por `EventoPrivado.mision`, cuando exista el calendario.

## 4. Tareas

### Fase 1: el gancho y el botón (solo la pantalla; no toca `src/pages/banda/*`)

**T1. Leer `mision:` (`src/pages/pantalla/guion.ts`)**
- `EscenaGuion.misiones: string[]`: sin repetidos (comparados con `normalizar`) y en el orden en que están escritos.
- `CLAVES_META` gana `'mision'`.
- `FORMATO_GUION` documenta la clave.
- **Criterio de aceptación:**
  - `leerEscena('## X\nmision: A · B\nmisión: C')` devuelve `misiones = ['A · B', 'C']`;
  - una escena sin la línea devuelve `[]`.

**T2. Situación de una misión (`src/pages/pantalla/reserva.ts`)**
- Nueva función:
  ```ts
  situacionMision(b: PantallaEstado, grupo: string): {
    enReserva: EscenaPropia[]
    enSesion: EscenaPropia[]
    archivadas: EscenaArchivada[]
  }
  ```
- Es una función pura: busca las escenas por `claveGrupo`.
- **Criterio de aceptación:** con un grupo que está en la reserva, `enReserva` trae sus escenas en orden.

**T3. Bloque «Misiones de esta escena» (`src/pages/pantalla/MisionesEscena.tsx`, nuevo)**
- Lo pinta `DetalleGuion` de `PanelGuion.tsx` cuando `e.misiones.length > 0`, después de las secciones.
- Una fila por misión con:
  - su nombre;
  - su situación: «N escenas en la reserva», «En la sesión», «Jugada» o «No está en la reserva»;
  - el botón **«Activar misión»**.
- En el Libro original, que es de solo lectura, el bloque no se muestra.

**T4. Hoja «Activar misión» (`src/pages/pantalla/HojaActivarMision.tsx`, nuevo)**
- Casilla **«Añadir sus N escenas a la sesión tras «escena actual»»**, marcada por defecto. Solo aparece si la misión tiene
  escenas en la reserva, y lista sus títulos.
- Al confirmar:
  - `pasarASesion` con esas escenas;
  - una entrada en la bitácora: `anotar(b, { tipo: 'avance', etiqueta: 'Misión activada', texto: grupo })`;
  - un aviso con «Ir a la escena».
- **Criterio de aceptación:**
  - las escenas salen de la reserva y entran tras la escena actual;
  - la bitácora dice «Misión activada»;
  - pulsar otra vez ya no ofrece añadirlas.

### Fase 2: Cartel, hito y Reserva relacionada (tras fusionar la rama del calendario)

**T5. Datos de la banda (`src/pages/banda/estado.ts`)**
- Campos nuevos:
  - `AvisoPrivado.mision: string`, donde `''` significa sin misión;
  - `Aviso.hito: { metaId: string; hitoId: string } | null`.
- `VERSION_BANDA` sube de uno, encima de la del calendario.
- La normalización acepta hojas viejas: `mision` vacía y `hito` a null.
- Helper nuevo:
  ```ts
  avisoDeMision(banda: BandaEstado, secretos: BandaSecretos, grupo: string): { aviso: Aviso; borrador: boolean } | null
  ```
  Busca primero los avisos abiertos, después los borradores y por último el cerrado más reciente.

**T6. Operaciones (`src/pages/banda/operaciones.ts`)**
- `DatosPrivadosAviso` gana `mision`, y `DatosAviso` gana `hito`.
- Operación nueva `vincularMision(avisoId, mision, hito)`: enlaza un aviso que ya existe.
- La hoja del aviso (`hojasCartel.tsx`) gana dos campos: «Misión de la pantalla» (texto, con la lista de grupos de la reserva) y
  «Hito de la meta» (selector de las metas activas).
- La tarjeta del aviso muestra el hito a todos. La misión solo la ve el director.

**T7. El Cartel en la hoja «Activar misión»**
- La hoja usa `useBanda(cId)`, que expone `aplicar` y `doc`. Solo en mundos con banda (`WorldConfig.banda`).
- Según el aviso enlazado, la hoja:
  - **publica el borrador** si lo hay;
  - **avisa** si ya está publicado («Ya está en el Cartel: publicado o en curso»);
  - **si no hay aviso**, muestra un formulario corto relleno con lo que se sepa: tipo encargo, título igual al grupo sin el
    prefijo «X · », quién lo ofrece, texto, recompensa y obligatorio.
- Más el selector «Hito de la meta» y la casilla «La banda ya la acepta», marcada.
- Orden de guardado: `guardarBorrador` → `publicarAviso` → `aceptarAviso` en la banda, y después la pantalla (T4).
- **Criterio de aceptación:**
  - el aviso aparece en el Cartel, en curso, con «Hito de la meta …»;
  - en `gmState`, `cartel[id].mision` es el grupo;
  - activar otra vez no crea un segundo aviso.

**T8. La Reserva relacionada (`src/pages/pantalla/PanelReserva.tsx`)**
- Cada misión muestra su estado (§3) y una fila «Relacionado»:
  - el aviso, con enlace a La banda › Cartel;
  - el hito;
  - los eventos del calendario;
  - las escenas en la sesión o jugadas.
- Acciones nuevas:
  - **«Preparar aviso»**: crea un borrador enlazado;
  - **«Vincular aviso»**: elige uno del Cartel o de los borradores;
  - **«Vincular hito»**.
- Un apartado al final, **«Fuera de la reserva»** (antes «Activas y cerradas»), lista las misiones con aviso enlazado, o marcadas por
  el director, que ya no tienen escenas en la reserva.
- `BandaPage` abre la pestaña de `?pestana=cartel`, para que el enlace llegue al Cartel.

**T9. Activas y preparadas (16 dic 2026)**

Decisión de Xavi: la Reserva tiene dos listas, en pestañas con su recuento («Activas · 2», «Preparadas · 7» y, si hay alguna,
«Fuera · N»), para no recorrer todas las misiones. Se abre en «Activas» si hay alguna y, si no, en «Preparadas». Una misión pasa a activa cuando **la banda la acepta**, de forma directa o indirecta,
no cuando el calendario llega a su día. Nada entra solo en la sesión: la misión solo cambia de lista y el director sigue pasando sus
escenas a mano.

- **«Activas · pendientes de llevar a la sesión»**, arriba, con el borde amatista. Son las misiones que la banda ha aceptado y que aún no
  tienen ninguna escena en la sesión. Entra aquí una misión:
  - **por aceptación directa**: su aviso del Cartel está «Aceptada» (lo aceptaron los jugadores, o el director con «La banda ya la
    acepta»). El enlace es el de siempre: `AvisoPrivado.mision` = `# Grupo`;
  - **por aceptación indirecta**: el director pulsa **«La banda ya la tiene entre manos»** en una misión preparada, porque les ha
    caído encima sin aviso (los carteles de busca contra Björn). Se guarda en la pantalla, en `PantallaEstado.misionesMarcadas`
    (`VERSION_ESTADO` 8), y los jugadores no lo ven. **«Devolver a preparadas»** (o «Quitar la marca») la deshace.
- Una misión aceptada **sin escenas en la reserva** también sale en «Activas», con «Sin escenas en la reserva: prepáralas».
- Sale de «Activas» cuando alguna de sus escenas pasa a la sesión, cuando ya se jugó (escenas en la bitácora y ninguna en la reserva)
  o cuando su aviso se cierra (un aviso cerrado gana a la marca). Si se devuelve a la reserva sin jugar, vuelve a «Activas».
- **«Preparadas»**: el pool, todo lo que la banda aún no ha aceptado.
- Los botones «Reserva» de la pantalla dicen cuántas hay activas: «Reserva · 37 · 2 activas».
- Código: `misionesActivas`, `aceptacionDe`, `pendienteDeSesion` y `marcarMision` en `src/pages/pantalla/mision.ts`; las dos listas en
  `PanelReserva.tsx`. Sin cambios en la API ni en el formato de los guiones.

## 5. Verificación

- `npx tsc -b` en `cosmere-web/`, sin errores.
- Un script con `node --experimental-strip-types` comprueba `leerEscena` y `situacionMision`.
- En local, en la campaña 5 «Legado»:
  1. Copia de `GmScreens.State` y `CrewSheets.State`/`GmState` antes de empezar.
  2. Añadir `mision:` a una escena de prueba.
  3. Activar.
  4. Comprobar el Cartel, la Reserva y la bitácora.
  5. Restaurar las copias.
  6. Comprobar que el estado queda idéntico.
