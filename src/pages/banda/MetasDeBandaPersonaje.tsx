/**
 * The crew's goals a character carries, on their «Metas» page (read-only): the book says an organization goal joins the personal goals of
 * whoever carries it. It reads the crew sheet with the same query as «La banda» and shows nothing when the character carries none or the
 * sheet is not within reach (a player it was not shared with). Loaded lazily from MetasDetailPage. Spec: docs/banda/propuesta-metas.md
 */
import { useId } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Check, TriangleAlert, Users } from 'lucide-react'
import { crewApi } from '../../api/crew'
import { Badge, Card, SectionTitle } from '../../components/ui'
import { c, eyebrow, font, fs, radius, tone } from '../../theme'
import { metaCumplida, normalizarBanda } from './estado'
import { nombresAsignados } from './operaciones'
import { claveBanda } from './useBanda'

export default function MetasDeBandaPersonaje({ campaignId, characterId }: { campaignId: number; characterId: number }) {
  const tituloId = useId()
  const { data } = useQuery({
    queryKey: claveBanda(campaignId),
    queryFn: () => crewApi.get(campaignId),
    // A 403 (not shared) or 404 does not get better by retrying
    retry: false,
  })
  if (!data) return null
  const metas = normalizarBanda(data.state).metas.filter((m) => m.estado === 'activa' && m.asignadaA.some((p) => p.characterId === characterId))
  if (metas.length === 0) return null

  return (
    <section aria-labelledby={tituloId}>
      <SectionTitle id={tituloId}>De la banda</SectionTitle>
      <ul role="list" style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {metas.map((m) => {
          const hechos = m.hitos.filter((h) => h.hecho).length
          const otros = { asignadaA: m.asignadaA.filter((p) => p.characterId !== characterId) }
          return (
            <Card as="li" key={m.id} padding={16} style={{ display: 'grid', gap: 10 }}>
              <div>
                <p style={{ ...eyebrow, display: 'flex', alignItems: 'center', gap: 6, color: c.muted }}>
                  <Users size={13} aria-hidden />
                  Meta de banda
                </p>
                <h3 style={{ fontFamily: font.display, fontSize: fs.lg, fontWeight: 600, color: c.text, lineHeight: 1.25, marginTop: 4 }}>{m.titulo}</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  <Badge tone={metaCumplida(m) ? 'esmeralda' : 'cuarzo'}>Hitos {hechos}/{m.hitos.length}</Badge>
                  {otros.asignadaA.length > 0 && <Badge tone="cuarzo">Con {nombresAsignados(otros)}</Badge>}
                </div>
              </div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
                {m.hitos.map((h) => (
                  <li key={h.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <span
                      aria-hidden
                      style={{
                        width: 22, height: 22, flexShrink: 0, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        background: h.hecho ? c.brandFill : c.s2, border: `1.5px solid ${h.hecho ? c.brandFill : c.borderStrong}`, color: c.onBrand,
                      }}
                    >
                      {h.hecho && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span style={{ fontSize: fs.sm, color: h.hecho ? c.muted : c.text, textDecoration: h.hecho ? 'line-through' : 'none' }}>
                      <span className="sr-only">{h.hecho ? 'Cumplido: ' : 'Pendiente: '}</span>{h.texto}
                      {!h.hecho && h.perjuicio && (
                        <span style={{ display: 'flex', gap: 6, alignItems: 'flex-start', fontSize: fs.xs, lineHeight: 1.45, color: c.muted, marginTop: 2 }}>
                          <TriangleAlert size={13} aria-hidden style={{ flexShrink: 0, marginTop: 2, color: tone.rubi.fg }} />
                          <span><span className="sr-only">Perjuicio hasta cumplirlo: </span>{h.perjuicio}</span>
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              {m.perjuicio && (
                <p style={{ fontSize: fs.sm, lineHeight: 1.5, display: 'flex', gap: 8, alignItems: 'flex-start', padding: '8px 10px', borderRadius: radius.md, background: tone.rubi.bg, border: `1px solid ${tone.rubi.border}`, color: c.text }}>
                  <TriangleAlert size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2, color: tone.rubi.fg }} />
                  <span><strong>Mientras siga activa:</strong> {m.perjuicio}</span>
                </p>
              )}
              <Link
                to={`/campaigns/${campaignId}/banda?pestana=metas`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: fs.sm, fontWeight: 600, color: c.brand, minHeight: 44 }}
              >
                Ver en la banda <ArrowRight size={15} aria-hidden />
              </Link>
            </Card>
          )
        })}
      </ul>
    </section>
  )
}
