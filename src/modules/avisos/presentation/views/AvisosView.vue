<script setup lang="ts">
import { PhMegaphone, PhPaperPlaneTilt, PhTrash, PhWarningCircle } from '@phosphor-icons/vue'
import { onMounted, reactive, ref } from 'vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSessionStore } from '@/modules/identity'
import { confirmar } from '@/shared/composables/useConfirm'
import { toast } from '@/shared/composables/useToast'
import { formatarData } from '@/shared/lib/datas'
import { CarregandoConteudo, EmptyState, FormInput, FormTextarea } from '@/shared/ui'
import { avisos } from '../..'
import { MAX_MENSAGEM, MAX_TITULO, type Aviso } from '../../domain/Aviso'

const session = useSessionStore()
const lista = ref<Aviso[]>([])
const carregando = ref(true)
const erro = ref('')

async function carregar() {
  const r = await avisos.listar()
  carregando.value = false
  erro.value = r.ok ? '' : r.error
  if (r.ok) lista.value = r.value
}
onMounted(carregar)

const quando = ref<'agora' | 'agendar'>('agora')
const form = reactive({ titulo: '', mensagem: '', horario: '' })
const erroForm = ref('')
const salvando = ref(false)

async function enviar() {
  erroForm.value = ''
  const agendado = quando.value === 'agendar'
  if (
    !agendado &&
    form.titulo.trim() &&
    form.mensagem.trim() &&
    !(await confirmar({
      titulo: 'Enviar para todos os sócios?',
      mensagem: 'O aviso chega na hora no sininho e no celular de quem ligou as notificações.',
      confirmar: 'Enviar',
    }))
  )
    return
  salvando.value = true
  const r = await avisos.criar({ ...form, agendarPara: agendado ? form.horario : null })
  salvando.value = false
  if (!r.ok) {
    erroForm.value = r.error
    return
  }
  toast(agendado ? 'Lembrete agendado.' : 'Aviso enviado.')
  Object.assign(form, { titulo: '', mensagem: '', horario: '' })
  await carregar()
}

const podeRemover = (a: Aviso) => session.admin || a.autorId === session.conta?.id

async function remover(a: Aviso) {
  const ok = await confirmar({
    titulo: `Remover "${a.titulo}"?`,
    mensagem: a.enviadoEm
      ? 'Ele some do sininho de todos. A notificação que já chegou no celular não é apagada.'
      : 'O lembrete não será enviado.',
    confirmar: 'Remover',
    tom: 'danger',
  })
  if (!ok) return
  const r = await avisos.remover(a.id)
  if (!r.ok) return toast(r.error, 'danger')
  toast('Removido.')
  await carregar()
}
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-[24rem_1fr] lg:items-start">
    <Card>
      <CardHeader>
        <CardTitle>Novo aviso</CardTitle>
        <CardDescription>Vai para todos os sócios, com seu nome e cargo.</CardDescription>
      </CardHeader>
      <CardContent>
        <form novalidate @submit.prevent="enviar">
          <FieldGroup class="gap-4">
            <Alert v-if="erroForm" variant="destructive">
              <PhWarningCircle />
              <AlertDescription>{{ erroForm }}</AlertDescription>
            </Alert>
            <Tabs v-model="quando">
              <TabsList class="h-11! w-full" aria-label="Quando enviar">
                <TabsTrigger value="agora">Aviso agora</TabsTrigger>
                <TabsTrigger value="agendar">Lembrete agendado</TabsTrigger>
              </TabsList>
            </Tabs>
            <FormInput v-model="form.titulo" label="Título" placeholder="Ex.: Mensalidade de dezembro" :maxlength="MAX_TITULO" required />
            <FormTextarea v-model="form.mensagem" label="Mensagem" :rows="4" :maxlength="MAX_MENSAGEM" />
            <FormInput
              v-if="quando === 'agendar'"
              v-model="form.horario"
              label="Dia e horário"
              type="datetime-local"
              hint="Pode chegar até 5 minutos depois."
              required
            />
            <Button type="submit" size="lg" :disabled="salvando">
              <Spinner v-if="salvando" />
              <PhPaperPlaneTilt v-else />
              {{ quando === 'agendar' ? 'Agendar lembrete' : 'Enviar aviso' }}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>

    <div class="flex min-w-0 flex-col gap-4">
      <Alert v-if="erro" variant="destructive">
        <PhWarningCircle />
        <AlertDescription>{{ erro }}</AlertDescription>
      </Alert>

      <CarregandoConteudo v-if="carregando" forma="lista" />

      <EmptyState v-else-if="!lista.length && !erro" :icone="PhMegaphone" titulo="Nenhum aviso ainda" />

      <ul v-else-if="lista.length" class="divide-y overflow-hidden rounded-xl border bg-card">
        <li v-for="a in lista" :key="a.id" class="flex items-start gap-3 px-4 py-4 sm:px-5">
          <div class="min-w-0 flex-1">
            <p class="font-semibold break-words">{{ a.titulo }}</p>
            <p class="text-sm break-words whitespace-pre-line">{{ a.mensagem }}</p>
            <p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <Badge :variant="a.enviadoEm ? 'secondary' : 'default'">{{ a.enviadoEm ? 'Enviado' : 'Agendado' }}</Badge>
              {{ formatarData(a.enviadoEm ?? a.enviarEm, "dd/MM/yyyy 'às' HH:mm") }} · {{ a.remetente }}
            </p>
          </div>
          <Button
            v-if="podeRemover(a)"
            variant="ghost"
            size="icon-lg"
            class="-mt-1 -mr-2 hover:text-destructive"
            :aria-label="`Remover ${a.titulo}`"
            @click="remover(a)"
          >
            <PhTrash class="size-5" />
          </Button>
        </li>
      </ul>
    </div>
  </div>
</template>
