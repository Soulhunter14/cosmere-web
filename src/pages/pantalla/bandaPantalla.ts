/** The crew sheet («La banda») as the GM screen reads it: the Grupo card and the reserve's deadlines. Spec: docs/banda/propuesta-calendario.md */
import { useQuery } from '@tanstack/react-query'
import { crewApi } from '../../api/crew'
import { useWorldConfig } from '../../store/campaignStore'
import { normalizarBanda, normalizarSecretos, type BandaEstado, type BandaSecretos } from '../banda/estado'
import { claveBanda } from '../banda/useBanda'

/** The crew sheet with the director's part, for the GM screen (null while it loads, without access or in a world without a crew) */
export function useBandaPantalla(cId: number): { banda: BandaEstado; secretos: BandaSecretos } | null {
  const cfg = useWorldConfig()
  const { data } = useQuery({ queryKey: claveBanda(cId), queryFn: () => crewApi.get(cId), retry: false, enabled: cfg.features.banda && cId > 0 })
  if (!cfg.features.banda || !data) return null
  return { banda: normalizarBanda(data.state), secretos: normalizarSecretos(data.gmState, data.state) }
}
