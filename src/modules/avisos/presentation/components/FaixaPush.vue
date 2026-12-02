<script setup lang="ts">
import { PhBellRinging, PhX } from '@phosphor-icons/vue'
import { useLocalStorage } from '@vueuse/core'
import { onMounted } from 'vue'
import { Button } from '@/components/ui/button'
import { useInstalarApp } from '@/shared/composables/useInstalarApp'
import { toast } from '@/shared/composables/useToast'
import { usePush } from '../composables/usePush'

/** Convite para ligar as notificações neste aparelho (depois, a opção fica em Meu perfil). */
const { status, verificar, ligar } = usePush()
const { mostrarConvite } = useInstalarApp() // uma faixa por vez: primeiro instalar
const dispensado = useLocalStorage('escalas-push-dispensado', false)

onMounted(verificar)

async function aceitar() {
  const r = await ligar()
  if (r.ok) toast('Pronto! Você vai receber os avisos neste aparelho.')
  else toast(r.error, 'danger')
}
</script>

<template>
  <div
    v-if="status === 'desligado' && !dispensado && !mostrarConvite"
    class="flex items-center gap-3 border-b bg-accent px-4 py-2.5 text-sm text-accent-foreground sm:px-6"
    role="region"
    aria-label="Ligar notificações"
  >
    <PhBellRinging class="size-6 shrink-0 text-primary" />
    <p class="flex-1">
      <strong>Receba os avisos do núcleo</strong>
      <span class="hidden sm:inline"> e os lembretes das suas escalas neste aparelho.</span>
    </p>
    <Button size="lg" @click="aceitar">Ligar</Button>
    <Button variant="ghost" size="icon-lg" aria-label="Agora não" @click="dispensado = true"><PhX /></Button>
  </div>
</template>
