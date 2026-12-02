<script setup lang="ts">
import { PhArrowRight, PhWarningCircle } from '@phosphor-icons/vue'
import { reactive, watch } from 'vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { formatarData } from '@/shared/lib/datas'
import { CarregandoConteudo, EmptyState } from '@/shared/ui'
import { useMensagensStore } from '../stores/mensagens'

const store = useMensagensStore()

// Abrir a tela já marca como lidas; o selo "Nova" continua até sair dela
const novas = reactive(new Set<string>())
watch(
  () => store.naoLidas,
  (naoLidas) => {
    const chegaram = naoLidas.filter((m) => !novas.has(m.id)) // já tentadas não repetem: evita laço se falhar
    for (const m of chegaram) novas.add(m.id)
    if (chegaram.length) store.marcarLidas()
  },
  { immediate: true },
)
</script>

<template>
  <div class="mx-auto flex max-w-2xl flex-col gap-6">
    <h1 class="text-2xl font-bold">Notificações</h1>

    <Alert v-if="store.erro" variant="destructive">
      <PhWarningCircle />
      <AlertDescription>{{ store.erro }}</AlertDescription>
    </Alert>

    <CarregandoConteudo v-if="!store.carregado" forma="lista" />

    <EmptyState
      v-else-if="!store.lista.length && !store.erro"
      coroa
      titulo="Nenhuma notificação"
      descricao="Os avisos do núcleo e os lembretes das suas escalas aparecem aqui."
    />

    <ul v-else-if="store.lista.length" class="divide-y overflow-hidden rounded-xl border bg-card">
      <li v-for="m in store.lista" :key="m.id" class="flex flex-col gap-1 px-4 py-4 sm:px-5" :class="novas.has(m.id) && 'bg-accent/50'">
        <p class="flex items-start justify-between gap-2 font-semibold">
          <span class="min-w-0 break-words">{{ m.titulo }}</span>
          <Badge v-if="novas.has(m.id)" class="bg-highlight text-highlight-foreground">Nova</Badge>
        </p>
        <p class="break-words whitespace-pre-line">{{ m.corpo }}</p>
        <RouterLink v-if="m.url" :to="m.url" class="inline-flex items-center gap-1 self-start py-1 font-medium text-primary hover:underline">
          Ver no app <PhArrowRight class="size-4" />
        </RouterLink>
        <p class="text-sm text-muted-foreground">
          <template v-if="m.remetente">{{ m.remetente }} · </template>{{ formatarData(m.criadaEm, "dd/MM 'às' HH:mm") }}
        </p>
      </li>
    </ul>
  </div>
</template>
