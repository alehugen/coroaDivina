import { exigir, supabase } from '@/shared/lib/supabase'
import type { AvisosRepository } from '../application/ports/AvisosRepository'

interface AvisoRow {
  id: string
  titulo: string
  mensagem: string
  remetente: string
  autor_id: string | null
  enviar_em: string
  enviado_em: string | null
}

interface MensagemRow {
  id: string
  titulo: string
  corpo: string
  remetente: string
  url: string | null
  lida_em: string | null
  created_at: string
}

export const supabaseAvisosRepository: AvisosRepository = {
  async listar() {
    const { data, error } = await supabase
      .from('avisos')
      .select('id, titulo, mensagem, remetente, autor_id, enviar_em, enviado_em')
      .order('enviar_em', { ascending: false })
      .limit(50)
      .returns<AvisoRow[]>()
    if (error) throw error
    return data.map((r) => ({
      id: r.id,
      titulo: r.titulo,
      mensagem: r.mensagem,
      remetente: r.remetente,
      autorId: r.autor_id,
      enviarEm: r.enviar_em,
      enviadoEm: r.enviado_em,
    }))
  },

  criar: ({ titulo, mensagem, enviarEm }) =>
    exigir(
      supabase
        .from('avisos')
        .insert({ titulo, mensagem, ...(enviarEm ? { enviar_em: enviarEm } : {}) })
        .select('id'),
    ),
  remover: (id) => exigir(supabase.from('avisos').delete().eq('id', id).select('id')),

  async listarMensagens() {
    const { data, error } = await supabase
      .from('mensagens')
      .select('id, titulo, corpo, remetente, url, lida_em, created_at')
      .order('created_at', { ascending: false })
      .limit(50)
      .returns<MensagemRow[]>()
    if (error) throw error
    return data.map((r) => ({
      id: r.id,
      titulo: r.titulo,
      corpo: r.corpo,
      remetente: r.remetente,
      url: r.url,
      lida: !!r.lida_em,
      criadaEm: r.created_at,
    }))
  },

  async marcarLidas(ids) {
    const { error } = await supabase.from('mensagens').update({ lida_em: new Date().toISOString() }).in('id', ids)
    if (error) throw error
  },

  observarMensagens(profileId, aoMudar) {
    const canal = supabase
      .channel(`mensagens-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'mensagens', filter: `profile_id=eq.${profileId}` },
        aoMudar,
      )
      .subscribe()
    return () => {
      supabase.removeChannel(canal)
    }
  },

  async registrarAparelho({ endpoint, p256dh, auth }) {
    const { error } = await supabase.rpc('registrar_push', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth })
    if (error) throw error
  },

  async removerAparelho(endpoint) {
    const { error } = await supabase.rpc('remover_push', { p_endpoint: endpoint })
    if (error) throw error
  },
}
