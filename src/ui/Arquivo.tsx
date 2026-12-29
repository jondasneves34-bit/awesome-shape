import { useRef } from 'preact/hooks'
import { Botao } from './pecas'

/** Botão que abre a escolha de arquivo do aparelho. */
export function Arquivo({ rotulo, aceita, nome, escolher, cheio, camera }: { rotulo: string; aceita: string; nome: string; escolher: (f: File) => void; cheio?: boolean; /** Abre direto a câmera do celular. */ camera?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  return (<>
    <Botao leve={!cheio} onClick={() => ref.current!.click()}>{rotulo}</Botao>
    <input ref={ref} type="file" accept={aceita} capture={camera ? 'environment' : undefined} hidden aria-label={nome} onChange={(x) => { const f = x.currentTarget.files?.[0]; if (f) escolher(f); x.currentTarget.value = '' }} />
  </>)
}

export function baixar(nome: string, tipo: string, texto: BlobPart) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }))
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
