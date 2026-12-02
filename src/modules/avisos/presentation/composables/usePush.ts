import { ref } from 'vue'
import { fail, ok, type Result } from '@/shared/lib/result'
import { avisos } from '../..'

/**
 * indisponivel: navegador sem push, iPhone fora da Tela de Início ou app sem a chave VAPID
 * bloqueado: a pessoa negou a permissão (só dá para liberar nos ajustes do aparelho)
 */
export type StatusPush = 'indisponivel' | 'bloqueado' | 'desligado' | 'ligado'

const CHAVE = import.meta.env.VITE_VAPID_PUBLIC_KEY
const suportado = !!CHAVE && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const status = ref<StatusPush>('indisponivel')

const inscricaoAtual = async () =>
  (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null

async function registrar(s: PushSubscription): Promise<Result<void>> {
  const { p256dh = '', auth = '' } = s.toJSON().keys ?? {}
  const r = await avisos.registrarAparelho({ endpoint: s.endpoint, p256dh, auth })
  if (r.ok) status.value = 'ligado'
  return r
}

/** Ao abrir o app: descobre o estado e regrava o aparelho (o navegador pode ter trocado o endereço). */
async function verificar() {
  if (!suportado) return
  if (Notification.permission === 'denied') {
    status.value = 'bloqueado'
    return
  }
  const s = await inscricaoAtual().catch(() => null)
  status.value = s ? 'ligado' : 'desligado'
  if (s) await registrar(s)
}

/** Chamar direto no toque: o iPhone só mostra o pedido de permissão dentro do gesto. */
async function ligar(): Promise<Result<void>> {
  const permissao = await Notification.requestPermission()
  if (permissao === 'denied') status.value = 'bloqueado'
  if (permissao !== 'granted') return fail('As notificações não foram permitidas neste aparelho.')
  try {
    // `ready` nunca resolve sem service worker (ex.: npm run dev)
    if (!(await navigator.serviceWorker.getRegistration())) throw new Error('sem service worker')
    const { pushManager } = await navigator.serviceWorker.ready
    const s =
      (await pushManager.getSubscription()) ??
      (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: CHAVE }))
    return await registrar(s)
  } catch {
    return fail('Não foi possível ligar as notificações. Tente de novo em instantes.')
  }
}

/** Também ao sair da conta: este aparelho para de receber os avisos dela. */
async function desligar(): Promise<Result<void>> {
  if (!suportado) return ok(undefined)
  try {
    const s = await inscricaoAtual()
    if (s) {
      await avisos.removerAparelho(s.endpoint)
      await s.unsubscribe() // sem rede acima, o envio recebe 410 e apaga o aparelho
    }
    status.value = 'desligado'
    return ok(undefined)
  } catch {
    return fail('Não foi possível desligar as notificações. Tente de novo.')
  }
}

/** Notificações push neste aparelho. */
export const usePush = () => ({ status, verificar, ligar, desligar })
