import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useEstado } from '../estado'
import { ligado } from '../lib/amigos'
import { ex, porTempo } from '../lib/base'
import { kgDe } from '../lib/numeros'
import { comoTreino, melhorSerie } from '../lib/placar'
import { corrente, dataDe } from '../lib/sequencia'
import { recordesDe } from '../lib/treino'
import { Arquivo, baixar } from '../ui/Arquivo'
import { abrirFoto, desenhar, type Cartao, type Formato } from '../ui/cartao'
import { Botao, kg, longa, Seletor } from '../ui/pecas'
import { Enviar } from './Amigos'

const TITULOS = ['O de hoje tá pago!', 'Tá pago!', 'Mais um pra conta!', 'Sem desculpa!']
const n = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

/** Imagem do treino para as redes. A foto é montada no aparelho e não passa por servidor nenhum. */
export function Compartilhar({ i }: { i: number }) {
  const e = useEstado()
  const s = e.log[i]
  const hoje = s?.d === dataDe()
  const [titulo, mudaTitulo] = useState(TITULOS[hoje ? 0 : 1])
  const [formato, mudaFormato] = useState<Formato>('story')
  const [partes, mudaPartes] = useState(['kg', 'seguidos', 'ex'])
  const [foto, mudaFoto] = useState<HTMLCanvasElement | null>(null)
  const [posicao, mudaPosicao] = useState(50)
  const [aviso, avisa] = useState('')
  const [enviando, envia] = useState(false)
  const [arquivo, mudaArquivo] = useState<File | null>(null)
  const tela = useRef<HTMLCanvasElement>(null)
  // Não depende da imagem pronta: se o botão sumisse a cada ajuste, a tela pularia debaixo do dedo.
  const compartilhavel = useMemo(() => !!navigator.canShare?.({ files: [new File(['x'], 'treino.jpg', { type: 'image/jpeg' })] }), [])

  const cartao = useMemo<Cartao | null>(() => {
    if (!s) return null
    const leve = s.tipo === 'mobilidade'
    const total = Math.round(kgDe(s)), series = s.ex.reduce((t, x) => t + x.s.length, 0)
    const seguidos = corrente({ feitos: e.log.map((x) => x.d), seguros: e.seguros }, s.d).length
    const recordes = leve ? [] : recordesDe(e.log.slice(0, i), s)
    const numeros: Cartao['numeros'] = [[n(s.min), s.min === 1 ? 'minuto' : 'minutos'], leve ? [n(s.ex.length), 'movimentos'] : [n(series), series === 1 ? 'série' : 'séries']]
    if (total && partes.includes('kg')) numeros.push(total >= 10000 ? [n(total / 1000), 'toneladas'] : [n(total), 'kg no total'])
    if (seguidos > 1 && partes.includes('seguidos')) numeros.push([n(seguidos), 'dias seguidos'])
    const linhas: Cartao['linhas'] = partes.includes('ex') && !leve ? s.ex.filter((x) => x.s.length).slice(0, 4).map((x) => {
      const [r, k] = melhorSerie(x.s)
      return [ex(x.id).n, porTempo(ex(x.id)) ? (r >= 120 ? `${Math.round(r / 60)} min` : `${r} s`) : k && partes.includes('kg') ? `${r} × ${kg(k)}` : `${r} rep.`]
    }) : []
    return { titulo, nome: s.nome, data: longa(s.d).replace(/^./, (c) => c.toUpperCase()), cor: s.cor, numeros, linhas, recorde: recordes.length > 1 ? `${recordes.length} recordes pessoais` : recordes.length ? `Recorde pessoal: ${ex(recordes[0].id).n}` : '' }
  }, [s, e.log, e.seguros, i, titulo, partes])

  useEffect(() => {
    if (!cartao || !tela.current) return
    let vivo = true
    const c = tela.current
    mudaArquivo(null)
    void desenhar(c, cartao, formato, foto, posicao / 100)
    // O arquivo fica pronto antes do toque: o iPhone só abre o compartilhamento na mesma hora.
    const t = setTimeout(() => void desenhar(c, cartao, formato, foto, posicao / 100).then(() => c.toBlob((b) => { if (b && vivo) mudaArquivo(new File([b], `treino-${s.d}.jpg`, { type: 'image/jpeg' })) }, 'image/jpeg', 0.92)), 250)
    return () => { vivo = false; clearTimeout(t) }
  }, [cartao, formato, foto, posicao])

  if (!s || !cartao) return <main><h1>Treino não encontrado</h1><a href="#/historico">Ver o histórico</a></main>
  const escolher = async (f: File) => { avisa(''); try { mudaFoto(await abrirFoto(f)); mudaPosicao(50) } catch { avisa('Não consegui abrir esta imagem. Tente uma foto JPEG ou PNG.') } }
  const mandar = async () => {
    try { await navigator.share({ files: [arquivo!] }) } catch (x) { if ((x as Error).name !== 'AbortError') avisa('O celular não abriu o compartilhamento. Salve a imagem e poste por ela.') }
  }
  const alterna = (p: string) => mudaPartes(partes.includes(p) ? partes.filter((x) => x !== p) : [...partes, p])
  return (
    <main class="compartilhar">
      <a class="volta" href={hoje ? '#/' : `#/historico/${i}`}>{hoje ? '← Casa' : '← Treino'}</a>
      <h1>Mostre seu treino</h1>
      {aviso && <p class="faixa-aviso" role="status">{aviso}</p>}
      <canvas ref={tela} class={formato} role="img" aria-label={`Cartão: ${titulo} ${s.nome}. ${cartao.numeros.map(([v, m]) => `${v} ${m}`).join(', ')}.${cartao.recorde ? ` ${cartao.recorde}.` : ''} ${foto ? 'Com a sua foto no fundo.' : 'Fundo na cor do treino.'}`} />
      {compartilhavel && <Botao disabled={!arquivo} onClick={() => void mandar()}>Compartilhar</Botao>}
      <Botao leve={compartilhavel} disabled={!arquivo} onClick={() => { baixar(arquivo!.name, 'image/jpeg', arquivo!); avisa('Imagem salva.') }}>Salvar imagem</Botao>

      <h2>Fundo</h2>
      <div class="dupla"><Arquivo rotulo="Tirar foto" aceita="image/*" camera nome="Foto da câmera" escolher={(f) => void escolher(f)} /><Arquivo rotulo="Galeria" aceita="image/*" nome="Foto da galeria" escolher={(f) => void escolher(f)} /></div>
      {foto && <><label class="regua"><span>Enquadrar a foto</span><input type="range" min={0} max={100} value={posicao} onInput={(x) => mudaPosicao(x.currentTarget.valueAsNumber)} /></label><button class="link" onClick={() => mudaFoto(null)}>Tirar a foto</button></>}
      <p class="miudo">A foto não sai do seu celular até você compartilhar.</p>
      <h2>Título</h2>
      <div class="fichas" role="group" aria-label="Título">{TITULOS.map((t) => <button key={t} aria-pressed={titulo === t} onClick={() => mudaTitulo(t)}>{t}</button>)}</div>
      <h2>O que mostrar</h2>
      <div class="fichas" role="group" aria-label="O que mostrar">{[['kg', 'Cargas'], ['seguidos', 'Dias seguidos'], ['ex', 'Exercícios']].map(([v, t]) => <button key={v} aria-pressed={partes.includes(v)} onClick={() => alterna(v)}>{t}</button>)}</div>
      <Seletor<Formato> rotulo="Formato" valor={formato} muda={mudaFormato} opcoes={[['story', 'Story'], ['feed', 'Feed']]} />
      {ligado && s.tipo !== 'mobilidade' && s.ex.length > 0 && <><h2>Desafie alguém</h2><p>Mande este treino para um amigo fazer também.</p><Botao leve onClick={() => envia(true)}>Enviar a um amigo</Botao><Enviar dia={comoTreino(s)} aberta={enviando} fechar={() => envia(false)} /></>}
    </main>
  )
}
