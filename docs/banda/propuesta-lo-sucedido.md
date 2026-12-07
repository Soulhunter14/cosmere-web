# La banda · «Lo sucedido»

La historia de la campaña tal como la han vivido los personajes, contada **sesión a sesión y, dentro de cada sesión, escena a
escena**. Está en la primera pestaña de La banda, «Lo sucedido», y la lee todo el que ve la banda. Cuando tiene alguna sesión, la
banda se abre en esa pestaña.

## Decisiones

- **Quién la escribe:** nadie la escribe en la app. El director sube un `.md` por sesión, como las crónicas del Diario. El borrador
  se saca después de cada sesión de la Transcripción, la Bitácora y la auditoría, y el director lo valida antes de subirlo.
- **Por sesiones y por escenas** (Xavi, 7 dic 2026). Cada escena se cuenta entera y en el orden de la historia, **aunque en la mesa
  se jugara a trozos**. Por ejemplo, el callejón de la sesión 1 se jugó a tres trozos, intercalado con el puerto, y en «Lo sucedido»
  es una sola escena.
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

## La barcaza a la luz del día
Párrafos en pasado y tercera persona. Los nombres pueden ir como menciones del Diario: [[PJ - Raito]], [[NPC - Enge]],
[[Facción - Hijos de la Ceniza]].

## El callejón de las tenerías
…

## Quedó pendiente
- Una viñeta por cabo suelto.
```

- **Cabecera obligatoria:** `sesion` (o `numero`) y `titulo`. `fecha` es opcional: es la fecha real en que se jugó. Subir otra vez
  el mismo número **sustituye** esa sesión.
- **Cada `## ` es una escena**, numerada en el orden del archivo, salvo `## Quedó pendiente` (también vale «Cabos sueltos» o
  «Pendiente»), que sale aparte, en un recuadro, al final de la sesión.
- Dentro de una escena, solo párrafos, viñetas `- ` y menciones `[[…]]`, como en el Diario. Las líneas `# …` se ignoran.

## Cómo sacar el borrador de una sesión

1. Fuentes: la Transcripción de la sesión (las notas, no las líneas de voz), la Bitácora (escenas marcadas y su hora), la auditoría
   si la hay y los guiones de las escenas jugadas, para los nombres y lo que se leyó en voz alta.
2. Ordena lo jugado por **escenas de la historia**, no por la hora de la grabación. Junta los trozos de una escena que la mesa jugó
   en paralelo con otra.
3. Cuenta solo lo que vivieron los personajes: lo que vieron, oyeron, dijeron e hicieron. Fuera quedan la mecánica (tiradas, daño,
   reglas), las dudas de la mesa, las notas de «App» y los secretos del director.
4. Lo que en la mesa quedó dudoso (un nombre mal dicho, un día que no se fijó) se cuenta como lo oyeron los personajes, y en el chat
   se le pregunta al director si es canon.
5. Termina con «Quedó pendiente»: los cabos sueltos que los personajes conocen.

Código: `src/pages/banda/historia.ts` (lectura del archivo, división en escenas, subir y quitar), `src/pages/banda/PanelHistoria.tsx`
(la pestaña y la hoja de subida) y `src/components/TextoCronica.tsx` (el texto con menciones, compartido con el Diario).
