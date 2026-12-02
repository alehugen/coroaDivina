import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { avisos } from '../..'
import type { Mensagem } from '../../domain/Aviso'

/** Sininho do sócio logado. */
export const useMensagensStore = defineStore('mensagens', () => {
  const lista = ref<Mensagem[]>([])
  const carregado = ref(false)
  const erro = ref('')
  const naoLidas = computed(() => lista.value.filter((m) => !m.lida))

  // Só a resposta do pedido mais recente vale (tempo real e volta ao app podem se cruzar)
  let pedido = 0
  async function carregar() {
    const meu = ++pedido
    const r = await avisos.listarMensagens()
    if (meu !== pedido) return
    carregado.value = true
    erro.value = r.ok ? '' : r.error
    if (r.ok) lista.value = r.value
  }

  async function marcarLidas() {
    const ids = naoLidas.value.map((m) => m.id)
    if (!ids.length || !(await avisos.marcarLidas(ids)).ok) return
    await carregar()
  }

  /** Liga o tempo real; ao voltar para o app, confere de novo (o celular derruba a conexão em segundo plano). */
  function iniciar(profileId: string) {
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') carregar()
    }
    carregar()
    const parar = avisos.observarMensagens(profileId, carregar)
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      parar()
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }

  return { lista, carregado, erro, naoLidas, carregar, marcarLidas, iniciar }
})
