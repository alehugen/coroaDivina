<script setup lang="ts">
import { PhMagnifyingGlass, PhUsers, PhWarningCircle } from '@phosphor-icons/vue'
import { computed, onMounted, ref, watch } from 'vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { NOME_GRAU, useSessionStore, type Cargo, type Grau } from '@/modules/identity'
import { confirmar, type ConfirmOpcoes } from '@/shared/composables/useConfirm'
import { toast } from '@/shared/composables/useToast'
import type { Result } from '@/shared/lib/result'
import { CarregandoConteudo, EmptyState } from '@/shared/ui'
import { membros } from '../..'
import {
  acoesPermitidas,
  filtrarSocios,
  type AcoesSocio,
  type GrupoStatus,
  type Socio,
} from '../../domain/Socio'
import SocioItem from '../components/SocioItem.vue'
import { useMembersStore } from '../stores/members'

const session = useSessionStore()
const store = useMembersStore()

const grupo = ref<GrupoStatus>('aprovado')
const busca = ref('')
const ocupado = ref<string | null>(null)

// Abre nos pedidos de exclusão quando há algum — só se a pessoa ainda não trocou de aba
let grupoEscolhido = false
onMounted(async () => {
  await Promise.all([store.carregarSocios(), store.carregarMandatos()])
  if (!grupoEscolhido && session.admin && store.contagem.exclusao) grupo.value = 'exclusao'
})
function escolherGrupo(g: GrupoStatus) {
  grupoEscolhido = true
  grupo.value = g
}

watch(grupo, () => (busca.value = ''))

const opcoes = computed(() => [
  ...(store.contagem.exclusao
    ? [{ value: 'exclusao' as const, label: 'Pedidos de exclusão', contador: store.contagem.exclusao }]
    : []),
  { value: 'aprovado' as const, label: 'Ativos', contador: store.contagem.aprovado },
  { value: 'inativo' as const, label: 'Inativos', contador: store.contagem.inativo },
])

const lista = computed(() => filtrarSocios(store.socios, grupo.value, busca.value))
const meuId = computed(() => session.conta?.id ?? '')

// QM (sem ser admin) só define o grau; as demais ações são do admin
const SEM_ACOES: AcoesSocio = {
  desativar: false,
  reativar: false,
  tornarAdmin: false,
  removerAdmin: false,
  excluir: false,
  recusarExclusao: false,
}
const acoesDe = (s: Socio) => (session.admin ? acoesPermitidas(s, meuId.value) : SEM_ACOES)
const podeAlterarGrauDe = (s: Socio) =>
  s.status === 'aprovado' && session.defineGrau && (session.admin || s.id !== meuId.value)

async function alterar(s: Socio, acao: Promise<Result<void>>, sucesso: string) {
  ocupado.value = s.id
  const r = await acao
  ocupado.value = null
  if (!r.ok) return toast(r.error, 'danger')
  toast(sucesso)
  await store.carregarSocios()
  if (s.id === meuId.value) await session.recarregar()
}
const alterarGrau = (s: Socio, grau: Grau) =>
  alterar(s, membros.definirGrau(s.id, grau), `${s.nome} agora é ${grau} · ${NOME_GRAU[grau]}.`)
const alterarCargo = (s: Socio, cargo: Cargo | null) =>
  alterar(s, membros.definirCargo(s.id, cargo), cargo ? `${s.nome} agora é ${cargo}.` : `${s.nome} não tem mais cargo.`)

const ACOES: Record<keyof AcoesSocio, { confirmacao?: (s: Socio) => ConfirmOpcoes; sucesso: (s: Socio) => string }> = {
  reativar: { sucesso: (s) => `${s.nome} foi reativado(a).` },
  desativar: {
    confirmacao: (s) => ({
      titulo: `Desativar ${s.nome}?`,
      mensagem: 'A pessoa perderá o acesso ao app e sairá das funções a partir de hoje, liberando as vagas. O histórico de escalas passadas é mantido.',
      confirmar: 'Desativar',
      tom: 'danger',
    }),
    sucesso: (s) => `${s.nome} foi desativado(a).`,
  },
  tornarAdmin: {
    confirmacao: (s) => ({
      titulo: `Tornar ${s.nome} admin?`,
      mensagem: 'Admins podem alterar permissões, desativar sócios, definir Orgãs e gerenciar todas as escalas.',
      confirmar: 'Tornar admin',
    }),
    sucesso: (s) => `${s.nome} agora é admin.`,
  },
  removerAdmin: {
    confirmacao: (s) => ({
      titulo: `Remover o acesso de admin de ${s.nome}?`,
      mensagem: 'A pessoa continuará como sócia, sem permissões de administração.',
      confirmar: 'Remover admin',
      tom: 'danger',
    }),
    sucesso: (s) => `${s.nome} não é mais admin.`,
  },
  excluir: {
    confirmacao: (s) => ({
      titulo: `Excluir ${s.nome} permanentemente?`,
      mensagem:
        'A conta, o login e todas as inscrições dessa pessoa serão apagados de vez. Essa ação NÃO pode ser desfeita. Se quiser só bloquear o acesso, use "Desativar".',
      confirmar: 'Excluir permanentemente',
      tom: 'danger',
    }),
    sucesso: (s) => `A conta de ${s.nome} foi excluída.`,
  },
  recusarExclusao: {
    confirmacao: (s) => ({
      titulo: `Recusar o pedido de exclusão de ${s.nome}?`,
      mensagem: 'A conta continua ativa. A pessoa pode pedir de novo depois.',
      confirmar: 'Recusar pedido',
    }),
    sucesso: (s) => `Pedido de ${s.nome} recusado.`,
  },
}

async function executar(acao: keyof AcoesSocio, s: Socio) {
  const cfg = ACOES[acao]
  if (cfg.confirmacao && !(await confirmar(cfg.confirmacao(s)))) return

  ocupado.value = s.id
  const r = await membros[acao](s.id)
  if (r.ok) {
    toast(cfg.sucesso(s))
    await store.carregarSocios()
  } else {
    toast(r.error, 'danger')
  }
  ocupado.value = null
}

const TITULOS_VAZIO: Record<GrupoStatus, string> = {
  aprovado: 'Nenhum sócio cadastrado',
  inativo: 'Nenhum sócio inativo',
  exclusao: 'Nenhum pedido de exclusão',
}
</script>

<template>
  <section class="flex flex-col gap-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <Tabs :model-value="grupo" class="max-w-full overflow-x-auto" @update:model-value="escolherGrupo($event as GrupoStatus)">
        <TabsList class="h-11!">
          <TabsTrigger v-for="o in opcoes" :key="o.value" :value="o.value" class="gap-1.5 px-3">
            {{ o.label }}
            <span class="text-xs text-muted-foreground tabular-nums">{{ o.contador }}</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <div class="relative sm:w-72">
        <PhMagnifyingGlass class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="busca" type="search" class="h-10 pl-9" placeholder="Nome, e-mail ou telefone" aria-label="Buscar sócio" />
      </div>
    </div>

    <Alert v-if="store.erro" variant="destructive">
      <PhWarningCircle />
      <AlertDescription>{{ store.erro }}</AlertDescription>
    </Alert>

    <CarregandoConteudo v-if="store.carregandoSocios && !store.socios.length" forma="lista" />

    <EmptyState
      v-else-if="!lista.length"
      :icone="PhUsers"
      :titulo="busca ? 'Ninguém encontrado' : TITULOS_VAZIO[grupo]"
      :descricao="busca ? 'Tente outro nome, e-mail ou telefone.' : undefined"
    />

    <ul v-else class="divide-y overflow-hidden rounded-xl border bg-card">
      <SocioItem
        v-for="s in lista"
        :key="s.id"
        :socio="s"
        :acoes="acoesDe(s)"
        :pode-alterar-grau="podeAlterarGrauDe(s)"
        :pode-alterar-cargo="session.admin && s.status === 'aprovado'"
        :is-orga="store.orgasVigentes.has(s.id)"
        :eu-mesmo="s.id === meuId"
        :ocupado="ocupado === s.id"
        @acao="executar($event, s)"
        @grau="alterarGrau(s, $event)"
        @cargo="alterarCargo(s, $event)"
      />
    </ul>
  </section>
</template>
