import { fail, ok, type Result } from '@/shared/lib/result'

/** Aviso da diretoria para todos os sócios. Com `enviarEm` no futuro, é um lembrete agendado. */
export interface Aviso {
  id: string
  titulo: string
  mensagem: string
  remetente: string
  autorId: string | null
  enviarEm: string
  enviadoEm: string | null
}

/** Item do sininho de um sócio. */
export interface Mensagem {
  id: string
  titulo: string
  corpo: string
  remetente: string
  /** Tela do app relacionada (ex.: lembrete da escala) */
  url: string | null
  lida: boolean
  criadaEm: string
}

export interface DadosAviso {
  titulo: string
  mensagem: string
  /** Valor do campo datetime-local ('2026-12-10T19:00'); null = enviar agora */
  agendarPara: string | null
}

export interface NovoAviso {
  titulo: string
  mensagem: string
  /** ISO com fuso; null = o banco envia na hora */
  enviarEm: string | null
}

export const MAX_TITULO = 80
export const MAX_MENSAGEM = 500

export function validarAviso(d: DadosAviso, agora = new Date()): Result<NovoAviso> {
  const titulo = d.titulo.trim()
  const mensagem = d.mensagem.trim()
  if (titulo.length < 2) return fail('Informe o título.')
  if (mensagem.length < 2) return fail('Escreva a mensagem.')
  if (d.agendarPara === null) return ok({ titulo, mensagem, enviarEm: null })
  const quando = new Date(d.agendarPara)
  if (Number.isNaN(quando.getTime())) return fail('Escolha o dia e o horário do lembrete.')
  if (quando <= agora) return fail('Escolha um horário no futuro.')
  return ok({ titulo, mensagem, enviarEm: quando.toISOString() })
}
