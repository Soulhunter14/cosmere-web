# La banda · «Lo sucedido»

La historia de la campaña tal como la han vivido los personajes: un **diario de a bordo**, sesión a sesión, que se lee de
corrido. Está en el grupo «Historia» de La banda, sección «Lo sucedido», y la lee todo el que ve la banda.

## Decisiones

- **Quién la escribe:** nadie la escribe en la app. El director sube un `.md` por sesión, como las crónicas del Diario. El borrador
  se saca después de cada sesión de la Transcripción, la Bitácora y la auditoría, y el director lo valida antes de subirlo.
- **Un diario de a bordo, por sesiones y por lugares** (Xavi, 7 dic 2026). Prosa seguida, en pasado, con pocas secciones: cada
  `## ` es un **lugar**, y lo que pasa en el mismo sitio va junto aunque en la mesa fueran varias escenas o se jugara a trozos. En
  la sesión 1 las 11 escenas de la mesa quedaron en 5 lugares: la barcaza, el mercado, el callejón, el puerto y El Ahorcado. La
  pestaña no numera ni pone índice: el nombre del lugar es un encabezado discreto dentro del texto.
- **Sin dudas en el texto:** nada de «dijo algo como…», nombres entre interrogaciones ni «se decidirá en la próxima sesión». Lo que
  no quedó claro en la mesa se deja fuera o se cuenta sin el detalle dudoso, y se resuelve más adelante.
- **Qué ven:** todos ven todo. El `.md` ya es la versión de los jugadores: solo cuenta lo que vivieron sus personajes. Lo que solo
  sabe el director sigue en «Notas del director». El director ve además el botón «Subir una sesión» y puede quitar una sesión, con
  confirmación.
- **Dónde se guarda:** en la hoja de la banda que ven los jugadores, `BandaEstado.historia` (`SesionHistoria[]`: número, título,
  fecha, Markdown, quién la subió y cuándo). No hace falta API ni migración: el servidor guarda la hoja tal cual, hasta 1 MB, y cada
  sesión admite hasta 60 000 caracteres. La hoja pasa a la versión 9, así que una app anterior la abre en solo lectura y no puede
  borrar el campo. Subir o quitar una sesión deja una línea «Lo sucedido» en el Registro.

## Formato del archivo

```markdown
---
sesion: 1
titulo: La ceniza que no se barre
fecha: 6 de diciembre de 2026
---
Una o dos frases de situación: dónde y cuándo pasa la sesión (opcional).

## La barcaza
Párrafos en pasado y tercera persona. Los nombres pueden ir como menciones del Diario: [[PJ - Raito]], [[NPC - Enge]],
[[Facción - Hijos de la Ceniza]].

## El puerto del canal
Mientras tanto, en el puerto… (lo que pasa en otro sitio a la vez se enlaza con una frase, no con un corte)

## Quedó pendiente
- Una viñeta por cabo suelto, contada como un hecho.
```

- **Cabecera obligatoria:** `sesion` (o `numero`) y `titulo`. `fecha` es opcional: es la fecha real en que se jugó. Subir otra vez
  el mismo número **sustituye** esa sesión.
- **Cada `## ` es un lugar**, en el orden del archivo, salvo `## Quedó pendiente` (también vale «Cabos sueltos» o «Pendiente»), que
  sale aparte, en un recuadro, al final de la sesión.
- Dentro de un lugar, solo párrafos, viñetas `- ` y menciones `[[…]]`, como en el Diario. Las líneas `# …` se ignoran.

## Cómo sacar el borrador de una sesión

1. Fuentes: la Transcripción de la sesión (las notas, no las líneas de voz), la Bitácora (escenas marcadas y su hora), la auditoría
   si la hay y los guiones de las escenas jugadas, para los nombres y lo que se leyó en voz alta.
2. Agrupa lo jugado por **lugares**, no por la hora de la grabación ni por las escenas de la pantalla. Si la banda se separó, sigue a
   cada grupo hasta que vuelve a juntarse y enlaza con «Mientras tanto…».
3. Cuenta solo lo que vivieron los personajes: lo que vieron, oyeron, dijeron e hicieron. Fuera quedan la mecánica (tiradas, daño,
   reglas, talentos), las dudas de la mesa, las notas de «App» y los secretos del director.
4. Nada dudoso en el texto: si un nombre o un dato no quedó claro, se deja fuera.
5. Termina con «Quedó pendiente»: los cabos sueltos que los personajes conocen, como hechos y sin preguntas.

Código: `src/pages/banda/historia.ts` (lectura del archivo, división en lugares, subir y quitar), `src/pages/banda/PanelHistoria.tsx`
(la sección y la hoja de subida) y `src/components/TextoCronica.tsx` (el texto con menciones, compartido con el Diario).
