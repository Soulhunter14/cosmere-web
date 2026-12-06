// Envía líneas a la pestaña «Transcripción» de la pantalla del director de una campaña: lo que se oye en la llamada donde se
// graba la sesión (tipo «voz») y las notas sacadas de ello (tipo «nota»). La pantalla las lee cada 5 segundos.
//
// Uso: node enviar.mjs <campaignId> <archivo.json | ->
//   El JSON es una lista (o { "lineas": [...] }) de líneas en el orden en que se dijeron:
//     { "en": "2026-12-06T13:39:30Z", "tipo": "voz",  "quien": "Xavier Pujol", "texto": "Et voilà.", "clave": "meet:<sesión>:1" }
//     { "en": "2026-12-06T13:41:02Z", "tipo": "nota", "etiqueta": "Pista", "texto": "Pella miente sobre el sello" }
//   «en» es opcional (ahora); «clave» también, pero con ella reenviar un tramo no duplica nada (la llamada y el número de línea).
//   SUBIR_TOKEN   token de un director de la campaña (nunca se imprime)
//   PANTALLA_API  base de la API; por defecto http://localhost:5200. En PRO: https://albertsalud.ddns.net:8742/api
import { readFileSync } from 'node:fs'

const [cId, archivo] = process.argv.slice(2)
const base = (process.env.PANTALLA_API ?? 'http://localhost:5200').replace(/\/+$/, '')
const token = process.env.SUBIR_TOKEN
if (!cId || !archivo || !token) {
  console.log('Uso: SUBIR_TOKEN=<token> [PANTALLA_API=<base>] node enviar.mjs <campaignId> <archivo.json | ->')
  process.exit(1)
}

const texto = readFileSync(archivo === '-' ? 0 : archivo, 'utf8')
const datos = JSON.parse(texto)
const lineas = Array.isArray(datos) ? datos : datos.lineas
if (!Array.isArray(lineas)) { console.log('El JSON debe ser una lista de líneas o { "lineas": [...] }'); process.exit(1) }

const LOTE = 500
let anadidas = 0
let repetidas = 0
for (let i = 0; i < lineas.length; i += LOTE) {
  const r = await fetch(`${base}/campaigns/${cId}/gm-screen/transcripcion`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ lineas: lineas.slice(i, i + LOTE) }),
  })
  if (!r.ok) { console.log(`POST → ${r.status} ${await r.text()}`); process.exit(1) }
  const res = await r.json()
  anadidas += res.anadidas
  repetidas += res.repetidas
}
console.log(`${base} · campaña ${cId} · ${anadidas} añadida${anadidas === 1 ? '' : 's'}, ${repetidas} repetida${repetidas === 1 ? '' : 's'}`)
