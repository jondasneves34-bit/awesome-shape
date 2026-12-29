import { useCallback, useEffect, useState } from 'preact/hooks'
import { mudar } from '../estado'
import { carregar, temConta, type Turma } from './amigos'

const SEM_REDE = 'Não consegui falar com o servidor. Confira a internet e tente de novo.'
/** Falha de rede ao baixar a biblioteca vem em inglês. */
export const motivo = (e: unknown) => (e instanceof TypeError ? SEM_REDE : (e as Error).message)

/** Busca a conta e roda as ações, com um aviso pronto quando algo falha. Indefinida enquanto carrega, nula sem conta. */
export function useTurma(busca: boolean) {
  const [turma, muda] = useState<Turma | null | undefined>(undefined)
  const [aviso, avisa] = useState('')
  const [ocupado, ocupa] = useState(false)
  const faz = useCallback(async (f?: () => Promise<string | void>) => {
    ocupa(true)
    avisa('')
    try {
      const texto = await f?.()
      const t = temConta() ? await carregar() : null
      muda(t)
      // A conta manda: quem entra em outro aparelho encontra o mesmo nome e a mesma foto.
      if (t) mudar((e) => ({ eu: { nome: t.eu.apelido, visual: t.eu.visual ?? e.eu.visual, foto: t.eu.foto ?? '' }, ...(t.grupos && { comparar: !!t.numeros[t.eu.id] }) }))
      if (texto) avisa(texto)
      return true
    } catch (e) {
      avisa(motivo(e))
      return false
    } finally { ocupa(false) }
  }, [])
  useEffect(() => { if (busca) void faz() }, [busca])
  return { turma, aviso, avisa, ocupado, faz }
}
