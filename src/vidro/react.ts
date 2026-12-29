// O kit importa de "react". Aqui vai só o que ele usa, direto do Preact.
// `preact/compat` fica de fora de propósito: ele troca o onChange dos campos do app inteiro.
import { useEffect, useState } from 'preact/hooks'
import type { ComponentChildren, CSSProperties as Estilo } from 'preact'

export { createContext, isValidElement } from 'preact'
export { useContext, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
export type ReactNode = ComponentChildren
export type CSSProperties = Estilo
export function useSyncExternalStore<T>(assina: (muda: () => void) => () => void, le: () => T, _servidor?: () => T): T {
  const [, vira] = useState(0)
  useEffect(() => assina(() => vira((n) => n + 1)), [assina])
  return le()
}
