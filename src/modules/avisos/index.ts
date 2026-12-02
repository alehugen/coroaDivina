import { criarUseCasesAvisos } from './application/use-cases'
import { supabaseAvisosRepository } from './infrastructure/SupabaseAvisosRepository'

/** Composition root dos avisos: diretoria → sininho e push dos sócios. */
export const avisos = criarUseCasesAvisos(supabaseAvisosRepository)

export { usePush } from './presentation/composables/usePush'
export { default as FaixaPush } from './presentation/components/FaixaPush.vue'
export { default as Sininho } from './presentation/components/Sininho.vue'
