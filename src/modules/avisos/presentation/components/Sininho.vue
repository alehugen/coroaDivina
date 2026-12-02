<script setup lang="ts">
import { PhBell } from '@phosphor-icons/vue'
import { onMounted, onUnmounted } from 'vue'
import { Button } from '@/components/ui/button'
import { useMensagensStore } from '../stores/mensagens'

const props = defineProps<{ profileId: string }>()
const store = useMensagensStore()

let parar: (() => void) | undefined
onMounted(() => (parar = store.iniciar(props.profileId)))
onUnmounted(() => parar?.())
</script>

<template>
  <Button as-child variant="ghost" size="icon" class="relative">
    <RouterLink
      to="/notificacoes"
      :aria-label="store.naoLidas.length ? `Notificações: ${store.naoLidas.length} não lidas` : 'Notificações'"
    >
      <PhBell class="size-5" :weight="store.naoLidas.length ? 'fill' : 'regular'" />
      <span
        v-if="store.naoLidas.length"
        class="absolute top-0 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-highlight px-1 text-xs font-bold text-highlight-foreground tabular-nums"
        aria-hidden="true"
      >
        {{ store.naoLidas.length > 9 ? '9+' : store.naoLidas.length }}
      </span>
    </RouterLink>
  </Button>
</template>
