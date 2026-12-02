import { describe, expect, it } from 'vitest'
import { validarAviso } from './Aviso'

const agora = new Date('2026-12-02T12:00:00-03:00')
const base = { titulo: ' Reunião ', mensagem: ' Sábado às 9h ', agendarPara: null }

describe('validarAviso', () => {
  it('aviso imediato: limpa os textos e deixa o horário com o banco', () => {
    expect(validarAviso(base, agora)).toEqual({
      ok: true,
      value: { titulo: 'Reunião', mensagem: 'Sábado às 9h', enviarEm: null },
    })
  })
  it('lembrete: converte o horário local para ISO', () => {
    const r = validarAviso({ ...base, agendarPara: '2026-12-10T19:00' }, agora)
    expect(r.ok && r.value.enviarEm).toBe(new Date(2026, 11, 10, 19, 0).toISOString())
  })
  it('recusa texto vazio, lembrete sem data e horário passado', () => {
    expect(validarAviso({ ...base, titulo: ' ' }, agora).ok).toBe(false)
    expect(validarAviso({ ...base, mensagem: '' }, agora).ok).toBe(false)
    expect(validarAviso({ ...base, agendarPara: '' }, agora).ok).toBe(false)
    expect(validarAviso({ ...base, agendarPara: '2026-12-01T10:00' }, agora).ok).toBe(false)
  })
})
