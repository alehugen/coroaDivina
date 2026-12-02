import type { Aviso, Mensagem, NovoAviso } from '../../domain/Aviso'

export interface AvisosRepository {
  listar(): Promise<Aviso[]>
  criar(a: NovoAviso): Promise<void>
  /** Tira também do sininho de todos (o push já entregue não volta). */
  remover(id: string): Promise<void>

  listarMensagens(): Promise<Mensagem[]>
  marcarLidas(ids: string[]): Promise<void>
  /** Avisa quando chega mensagem nova para o sócio. Devolve a função para parar. */
  observarMensagens(profileId: string, aoMudar: () => void): () => void

  registrarAparelho(a: { endpoint: string; p256dh: string; auth: string }): Promise<void>
  removerAparelho(endpoint: string): Promise<void>
}
