import { tentar } from '@/shared/lib/errors'
import { fail, type Result } from '@/shared/lib/result'
import {
  SENHA_MIN,
  validarCadastro,
  validarPerfil,
  type DadosCadastro,
  type DadosPerfil,
  type ErrosCadastro,
  type ErrosPerfil,
} from '../domain/Cadastro'
import { criarEmail } from '../domain/Email'
import type { AuthRepository } from './ports/AuthRepository'

export type ErrosCadastroUI = ErrosCadastro & { geral?: string }

export function criarUseCasesIdentidade(repo: AuthRepository) {
  return {
    async cadastrarSocio(
      dados: DadosCadastro,
    ): Promise<Result<{ precisaConfirmarEmail: boolean }, ErrosCadastroUI>> {
      const v = validarCadastro(dados)
      if (!v.ok) return v
      const r = await tentar(() => repo.cadastrar(v.value))
      return r.ok ? r : fail({ geral: r.error })
    },

    async entrar(email: string, senha: string): Promise<Result<void>> {
      const e = criarEmail(email)
      if (!e.ok) return e
      if (!senha) return fail('Informe a senha.')
      return tentar(() => repo.entrar(e.value, senha))
    },

    async solicitarRedefinicao(email: string, redirectTo: string): Promise<Result<void>> {
      const e = criarEmail(email)
      if (!e.ok) return e
      return tentar(() => repo.solicitarRedefinicaoSenha(e.value, redirectTo))
    },

    async atualizarPerfil(id: string, dados: DadosPerfil): Promise<Result<void, ErrosPerfil & { geral?: string }>> {
      const v = validarPerfil(dados)
      if (!v.ok) return v
      const r = await tentar(() => repo.atualizarPerfil(id, v.value))
      return r.ok ? r : fail({ geral: r.error })
    },

    definirLembretes: (id: string, receber: boolean) => tentar(() => repo.definirLembretes(id, receber)),
    solicitarExclusao: () => tentar(() => repo.solicitarExclusao()),
    cancelarSolicitacaoExclusao: () => tentar(() => repo.cancelarSolicitacaoExclusao()),

    async redefinirSenha(senha: string, confirmacao: string): Promise<Result<void>> {
      if (senha.length < SENHA_MIN)
        return fail(`A senha deve ter pelo menos ${SENHA_MIN} caracteres.`)
      if (senha !== confirmacao) return fail('As senhas não conferem.')
      return tentar(() => repo.redefinirSenha(senha))
    },
  }
}
