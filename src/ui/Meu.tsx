import { useEffect, useState } from 'preact/hooks'
import { mudar, useEstado } from '../estado'
import { EQUIPAMENTOS, MUSCULOS, type Medida, type Proprio } from '../lib/base'
import { apagar, guardar, pegar, preparar, useUrl, type Midia } from '../lib/midia'
import { dataDe } from '../lib/sequencia'
import { Arquivo } from './Arquivo'
import { Botao, calmo, Seletor } from './pecas'

/** Foto ou vídeo do exercício criado pela pessoa. */
export function MidiaDoMeu({ id, nome }: { id: string; nome: string }) {
  const [m, muda] = useState<Midia | null | undefined>(undefined)
  const url = useUrl(m)
  useEffect(() => { let vivo = true; pegar('exercicios', id).then((x) => vivo && muda(x ?? null), () => vivo && muda(null)); return () => { vivo = false } }, [id])
  if (m === undefined) return null
  if (!m || !url) return <p class="aviso3d">Exercício criado por você, sem foto ou vídeo.</p>
  return m.tipo.startsWith('video/') ? <video src={url} aria-label={`Vídeo: ${nome}`} muted loop playsInline controls={calmo()} autoPlay={!calmo()} /> : <img src={url} alt={`Foto: ${nome}`} />
}

/** Criar ou corrigir um exercício próprio. */
export function FormularioMeu({ de, pronto }: { de?: Proprio; pronto: (id: string) => void }) {
  const { perfil } = useEstado()
  const [x, muda] = useState<Proprio>(() => de ?? { id: `meu-${Date.now().toString(36)}`, n: '', m: 'Chest', eq: [], medida: 'carga' })
  const [midia, mudaMidia] = useState<Midia | null | undefined>(undefined)
  const [aviso, avisa] = useState('')
  const set = (y: Partial<Proprio>) => muda({ ...x, ...y })
  const escolher = async (f: File) => { avisa(''); try { mudaMidia(await preparar(f, x.id, dataDe())) } catch (e) { avisa((e as Error).message) } }
  const salvar = async () => {
    try { if (midia) await guardar('exercicios', midia); else if (midia === null) await apagar('exercicios', x.id) } catch { return avisa('A foto ou o vídeo não coube no aparelho. Tire a mídia ou escolha outra menor.') }
    const novo = { ...x, n: x.n.trim(), d: x.d?.trim() || undefined }
    mudar((e) => ({ proprios: de ? e.proprios.map((p) => (p.id === x.id ? novo : p)) : [...e.proprios, novo] }))
    pronto(x.id)
  }
  return (
    <div class="pilha">
      {aviso && <p class="faixa-aviso" role="status">{aviso}</p>}
      <label class="campo"><span>Nome</span><input value={x.n} maxLength={60} onInput={(e) => set({ n: e.currentTarget.value })} /></label>
      <label class="campo"><span>Músculo principal</span><select value={x.m} onChange={(e) => set({ m: e.currentTarget.value })}>{Object.entries(MUSCULOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      {/* Depois de criado não muda: o histórico guarda só o número, sem dizer se era repetição ou segundo. */}
      {!de && <Seletor<Medida> rotulo="Como anotar" valor={x.medida} muda={(medida) => set({ medida })} opcoes={[['carga', 'Com carga'], ['corpo', 'Sem carga'], ['tempo', 'Por tempo']]} />}
      <p class="miudo">O que ele usa</p>
      <div class="fichas" role="group" aria-label="Equipamento">{Object.entries(EQUIPAMENTOS).filter(([k]) => perfil!.equip.includes(k) || x.eq.includes(k)).map(([k, n]) => <button key={k} aria-pressed={x.eq.includes(k)} onClick={() => set({ eq: x.eq.includes(k) ? x.eq.filter((q) => q !== k) : [...x.eq, k] })}>{n}</button>)}</div>
      <label class="campo"><span>Como fazer (opcional)</span><textarea rows={3} maxLength={600} value={x.d ?? ''} onInput={(e) => set({ d: e.currentTarget.value })} /></label>
      <Arquivo rotulo={midia ? 'Trocar foto ou vídeo' : 'Escolher foto ou vídeo'} aceita="image/*,video/*" nome="Foto ou vídeo do exercício" escolher={(f) => void escolher(f)} />
      {midia ? <p class="miudo">Pronto para salvar.</p> : de && midia === undefined && <button class="link" onClick={() => mudaMidia(null)}>Tirar foto ou vídeo</button>}
      {midia === null && <p class="miudo">A mídia sai quando você salvar.</p>}
      <Botao disabled={!x.n.trim()} onClick={() => void salvar()}>Salvar exercício</Botao>
    </div>
  )
}
