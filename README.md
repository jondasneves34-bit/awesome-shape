# Awesome Shape

Treino de musculação e calistenia no celular: plano montado a partir de algumas perguntas, treino guiado com demonstração em 3D, e uma barra que ganha uma anilha a cada dia cumprido. Funciona sem internet e, sem conta, guarda tudo só no aparelho. Quem quiser cria uma conta, com usuário e senha e sem e-mail, para levar o histórico a outro celular, receber notificações, trocar treinos com amigos e disputar um placar em grupo. Peso do corpo, dores e respostas de saúde nunca saem do aparelho.

## Rodar

```sh
npm install
npm run data   # baixa e prepara os exercícios em 3D (cerca de 300 MB)
npm run dev
```

## Conferir

```sh
npm test                          # regras de treino e de sequência
npx playwright install chromium webkit
npm run build && npm run e2e      # o app inteiro em Android e iPhone
```

## Publicar

Todo envio para `main` publica na Vercel (`vercel.json`), em https://awesome-shape.vercel.app, depois dos testes das regras de treino. Também testa tudo e publica no GitHub Pages (`.github/workflows/publicar.yml`), o endereço antigo. No repositório, em **Settings > Pages**, a origem precisa ser **GitHub Actions**.

## Onde mexer

| O quê | Arquivo |
|---|---|
| Regras do plano, escadas de calistenia | `src/lib/plano.ts` |
| Subir carga ou variação | `src/lib/progresso.ts` |
| Sequência, anilhas e presilhas | `src/lib/sequencia.ts` |
| Semana do plano e sugestões para dias livres | `src/lib/agenda.ts` |
| Desafios do mês | `src/lib/desafios.ts` |
| Peso e meta | `src/lib/peso.ts` |
| Fadiga, força e tempos da Estatística | `src/lib/numeros.ts` |
| Emblemas | `src/estado.ts` |
| Histórico na conta | `src/lib/copia.ts` (junta) e `src/lib/nuvem.ts` (envia) |
| Textos e horários das notificações | `src/lib/avisos.ts` |
| Mapa de músculos do corpo 3D (gerado) | `scripts/mapa.mjs` |
| Textos do "Entenda" | `src/data/familias.ts` |
| Tradução dos erros comuns | `src/data/erros.ts` |
| Lista de exercícios (gerada) | `scripts/data.mjs` |

O desenho do app e as fontes científicas estão em [docs/projeto.md](docs/projeto.md). Os créditos, em [CREDITOS.md](CREDITOS.md).
