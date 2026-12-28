// Mapa do corpo inteiro: para cada face, o músculo que mais exercícios pintam ali. Zero é "nenhum".
// Os músculos entram em ordem alfabética, a mesma de src/ui/Boneco.tsx.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

export function mapa(exercicios) {
  const lista = exercicios.filter((e) => !e.gif)
  const nomes = [...new Set(lista.flatMap((e) => e.m.map(([m]) => m)))].sort()
  mkdirSync('public/data/musculos', { recursive: true })
  for (const sexo of ['male', 'female']) {
    const total = JSON.parse(readFileSync(`public/data/rigs/body-palm-${sexo}.json`)).counts[0] / 3
    const votos = nomes.map(() => new Uint16Array(total))
    for (const e of lista) {
      const b = readFileSync(`public/data/clips/${e.id}-${sexo}.bin`)
      const inicio = b.readUInt32LE(4)
      const h = JSON.parse(b.subarray(8, inicio).toString().replace(/\0+$/, ''))
      const [onde, bytes] = h.layout.faces
      const faces = new Uint16Array(b.buffer.slice(b.byteOffset + inicio + onde, b.byteOffset + inicio + onde + bytes))
      let p = 0
      e.m.forEach(([m], i) => {
        const v = votos[nomes.indexOf(m)]
        for (const fim = p + h.counts[i + 1] / 3; p < fim; p++) v[faces[p]]++
      })
    }
    const saida = new Uint8Array(total)
    for (let f = 0; f < total; f++) {
      let melhor = 0
      votos.forEach((v, i) => { if (v[f] > melhor) { melhor = v[f]; saida[f] = i + 1 } })
    }
    writeFileSync(`public/data/musculos/${sexo}.bin`, saida)
  }
}
