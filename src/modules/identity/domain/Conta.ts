import { podeSerOrga, type Grau } from './Grau'

export type Role = 'admin' | 'socio'
/** O cadastro entra ativo; a administração pode desativar. */
export type StatusCadastro = 'aprovado' | 'inativo'

/** Cargo na diretoria: quem tem um pode enviar avisos a todos (definido pelo admin). */
export const CARGOS = ['Presidente', 'Tesoureiro', 'Secretário'] as const
export type Cargo = (typeof CARGOS)[number]

/** Conta do usuário logado, com as permissões calculadas no banco. */
export interface Conta {
  id: string
  nome: string
  email: string
  telefone: string
  role: Role
  status: StatusCadastro
  /** Tem mandato de Orgã vigente hoje */
  isOrga: boolean
  /** Recebe lembrete na véspera (e-mail, sininho e push) */
  receberLembretes: boolean
  /** Pediu exclusão da conta (aguardando admin) */
  exclusaoSolicitadaEm: string | null
  grau: Grau
  cargo: Cargo | null
}

export const isAprovado = (c: Conta | null): c is Conta => c?.status === 'aprovado'
export const isAdmin = (c: Conta | null) => isAprovado(c) && c.role === 'admin'
/** Admin, ou Orgã vigente com grau CDC/QM: pode gerenciar escalas (espelha is_gestor() no banco) */
export const isGestor = (c: Conta | null) =>
  isAprovado(c) && (c.role === 'admin' || (c.isOrga && podeSerOrga(c.grau)))
/** Admin ou QM: edita a agenda e define o grau dos sócios */
export const podeEditarAgenda = (c: Conta | null) => isAdmin(c) || (isAprovado(c) && c.grau === 'QM')
export const podeDefinirGrau = podeEditarAgenda
/** Admin ou diretoria: envia avisos e lembretes (espelha pode_avisar() no banco) */
export const podeAvisar = (c: Conta | null) => isAdmin(c) || (isAprovado(c) && !!c.cargo)

export function primeiroNome(c: Conta | null): string {
  return c?.nome.trim().split(/\s+/)[0] ?? ''
}
