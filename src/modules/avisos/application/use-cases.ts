import { tentar } from '@/shared/lib/errors'
import type { Result } from '@/shared/lib/result'
import { validarAviso, type DadosAviso } from '../domain/Aviso'
import type { AvisosRepository } from './ports/AvisosRepository'

export function criarUseCasesAvisos(repo: AvisosRepository) {
  return {
    listar: () => tentar(() => repo.listar()),
    async criar(dados: DadosAviso): Promise<Result<void>> {
      const v = validarAviso(dados)
      if (!v.ok) return v
      return tentar(() => repo.criar(v.value))
    },
    remover: (id: string) => tentar(() => repo.remover(id)),

    listarMensagens: () => tentar(() => repo.listarMensagens()),
    marcarLidas: (ids: string[]) => tentar(() => repo.marcarLidas(ids)),
    observarMensagens: (profileId: string, aoMudar: () => void) => repo.observarMensagens(profileId, aoMudar),

    registrarAparelho: (a: { endpoint: string; p256dh: string; auth: string }) =>
      tentar(() => repo.registrarAparelho(a)),
    removerAparelho: (endpoint: string) => tentar(() => repo.removerAparelho(endpoint)),
  }
}
