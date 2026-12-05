/** The crew sheet («La banda») as the GM screen reads it: the Grupo card and the reserve's deadlines. Spec: docs/banda/propuesta-calendario.md */
import { useQuery } from '@tanstack/react-query'
import { crewApi } from '../../api/crew'
import { useWorldConfig } from '../../store/campaignStore'
import { normalizarBanda, normalizarSecretos, type BandaCalendario, type BandaEstado, type BandaSecretos } from '../banda/estado'
import { claveBanda } from '../banda/useBanda'
import { ESTADO_EVENTO, cuandoEvento, quedaTexto, vencido, type EventoVisto } from '../banda/calendario'
import type { ToneName } from '../../theme'

/** The crew sheet with the director's part, for the GM screen (null while it loads, without access or in a world without a crew) */
export function useBandaPantalla(cId: number): { banda: BandaEstado; secretos: BandaSecretos } | null {
  const cfg = useWorldConfig()
  const { data } = useQuery({ queryKey: claveBanda(cId), queryFn: () => crewApi.get(cId), retry: false, enabled: cfg.features.banda && cId > 0 })
  if (!cfg.features.banda || !data) return null
  return { banda: normalizarBanda(data.state), secretos: normalizarSecretos(data.gmState, data.state) }
}

/** How an event of a mission reads in a badge: when it is and what is left while open, its state and title once closed */
export function insigniaEvento(v: EventoVisto, cal: BandaCalendario): { texto: string; tono: ToneName } {
  const hoy = cal.dia
  const queda = quedaTexto(v, hoy)
  if (!queda) return { texto: `${ESTADO_EVENTO[v.evento.estado].label}: ${v.evento.titulo}`, tono: ESTADO_EVENTO[v.evento.estado].tono }
  return { texto: `${cuandoEvento(v.evento, cal)} · ${queda.texto}`, tono: vencido(v, hoy) || queda.alerta ? 'rubi' : 'zafiro' }
}
