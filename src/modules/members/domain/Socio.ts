import type { Cargo, Role, StatusCadastro } from '@/modules/identity/domain/Conta'
import type { Grau } from '@/modules/identity/domain/Grau'
import { normalizar } from '@/shared/lib/texto'

export interface Socio {
  id: string
  nome: string
  email: string
  telefone: string
  role: Role
  status: StatusCadastro
  criadoEm: string
  /** Pediu exclusão permanente (aguardando decisão do admin). */
  exclusaoSolicitadaEm: string | null
  grau: Grau
  cargo: Cargo | null
}

/**
 * Abas do painel: ativos e inativos.
 * "exclusao" é transversal: quem pediu exclusão, em qualquer status.
 */
export type GrupoStatus = 'aprovado' | 'inativo' | 'exclusao'

export function contarPorGrupo(socios: Socio[]): Record<GrupoStatus, number> {
  const c = { aprovado: 0, inativo: 0, exclusao: 0 }
  for (const s of socios) {
    c[s.status]++
    if (s.exclusaoSolicitadaEm) c.exclusao++
  }
  return c
}

const pertence = (s: Socio, grupo: GrupoStatus) =>
  grupo === 'exclusao' ? !!s.exclusaoSolicitadaEm : s.status === grupo

export function filtrarSocios(socios: Socio[], grupo: GrupoStatus, busca = ''): Socio[] {
  const q = normalizar(busca)
  const digitos = busca.replace(/\D/g, '')
  return socios
    .filter((s) => pertence(s, grupo))
    .filter(
      (s) =>
        !q ||
        normalizar(s.nome).includes(q) ||
        s.email.includes(q) ||
        (digitos.length >= 3 && s.telefone.includes(digitos)),
    )
    .sort((a, b) => {
      // pedidos de exclusão: mais antigos primeiro; demais: alfabético
      if (grupo === 'exclusao') return a.exclusaoSolicitadaEm!.localeCompare(b.exclusaoSolicitadaEm!)
      return a.nome.localeCompare(b.nome, 'pt-BR')
    })
}

export interface AcoesSocio {
  desativar: boolean
  reativar: boolean
  tornarAdmin: boolean
  removerAdmin: boolean
  /** Exclusão permanente (apaga conta e inscrições). */
  excluir: boolean
  recusarExclusao: boolean
}

/** Quais ações o admin logado pode executar sobre um sócio (ninguém altera a si mesmo). */
export function acoesPermitidas(s: Socio, meuId: string): AcoesSocio {
  const euMesmo = s.id === meuId
  return {
    desativar: s.status === 'aprovado' && !euMesmo,
    reativar: s.status === 'inativo',
    tornarAdmin: s.status === 'aprovado' && s.role !== 'admin',
    removerAdmin: s.status === 'aprovado' && s.role === 'admin' && !euMesmo,
    // Admin precisa perder o papel de admin antes (evita excluir admins por engano)
    excluir: !euMesmo && s.role !== 'admin',
    recusarExclusao: !!s.exclusaoSolicitadaEm,
  }
}

export function linkWhatsApp(telefone: string): string | null {
  const d = telefone.replace(/\D/g, '')
  return d.length >= 10 ? `https://wa.me/55${d}` : null
}
