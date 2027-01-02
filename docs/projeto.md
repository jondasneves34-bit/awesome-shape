# Awesome Shape: projeto

App web instalável (PWA) de treino em português, para musculação e calistenia. Publicado na Vercel (e no GitHub Pages, endereço antigo), sem lojas, sem cadastro obrigatório, com os dados no aparelho.

## Conceito visual: a barra da semana

A sequência de dias é uma barra sendo carregada. Cada dia cumprido encaixa uma anilha, e a cor diz o que foi treinado, com as cores oficiais de anilha:

| Dia | Cor |
|---|---|
| Empurrar | vermelho |
| Puxar | azul |
| Pernas | amarelo |
| Corpo todo / core | verde |
| Descanso ativo | branca, pequena |

A **presilha** é o protetor da sequência: segura as anilhas quando um dia é perdido. Sete dias fecham a barra, que vai para o suporte (histórico). Fundo claro e números enormes, porque a tela é lida de longe, em ambiente claro, entre uma série e outra. Durante o treino, a tela assume a cor do dia. Fonte: Archivo (largura variável).

## Perguntas iniciais

1. Objetivo: ganhar músculo, ficar mais forte, perder gordura e condicionar, saúde e constância
2. Modalidade: musculação, calistenia ou mista
3. Experiência e, para calistenia, teste rápido: quantas flexões e barras seguidas
4. Dias por semana (2 a 6) e minutos por treino (15 a 75)
5. Onde treina e equipamentos disponíveis
6. Dores ou limitações (ombro, lombar, joelho, punho) e triagem de saúde
7. Idade, corpo do modelo 3D (masculino ou feminino) e horário preferido

Somente para maiores de 18 anos, que é a população das diretrizes usadas. Sinal de alerta na triagem (dor no peito, desmaio, gravidez, doença cardíaca) orienta procurar um profissional e libera só mobilidade leve.

## Evidência e regra no app

| Evidência | Regra |
|---|---|
| ACSM 2026, 137 revisões (PMID 41843416): força com ≥80% de 1RM, 2-3 séries, ≥2x/semana; músculo com ≥10 séries/semana; falha, tipo de equipamento e periodização não mudam o resultado de forma consistente | Todo grupo muscular 2x/semana. Força: 3 a 6 repetições nos compostos, no início. Músculo: meta de 10+ séries, chegando aos poucos |
| Pelland 2026, 67 estudos (PMID 41343037): mais volume ajuda com retorno decrescente; série indireta conta menos | Conta série direta como 1 e indireta como 0,5 |
| Remmert 2026 (PMID 43155272): retorno decrescente também por sessão | Volume é distribuído entre os dias, não acumulado em um |
| Robinson 2024 (PMID 38970765): perto da falha ajuda músculo, não faz diferença clara em força | Músculo: parar com 1-2 repetições sobrando. Força: 2-4 |
| Singer 2024 (PMID 39205815): pequeno ganho com descanso >60 s, sem ganho claro além de 90 s | Descanso de 90 s; 2-3 min em força |
| Kikuchi 2017 (PMID 29541130): flexão e supino com carga parecida dão ganho parecido | Calistenia e musculação são trocáveis quando a dificuldade é equivalente |
| Dose mínima 2024 (PMID 38509414): pouco treino é melhor que nenhum | Botão "só tenho 10 minutos", que vale para a sequência |
| Milkman 2021, 61.293 pessoas (PMID 34880497): a melhor de 54 intervenções foi recompensar quem volta após faltar | Bônus de retorno, sem mensagem de culpa |
| Mazeas 2022 (PMID 34982715): gamificação aumenta atividade, com efeito menor depois que acaba | Recompensa ligada a cumprir o plano, nunca a treinar mais |

Não há ensaio que prove a sequência diária em si. É uma escolha de produto.

## Treino

- **Divisão:** 2-3 dias corpo todo; 4 dias superior/inferior; 5-6 dias empurrar/puxar/pernas.
- **Progressão com carga:** faixa dupla. Completou o topo da faixa em todas as séries, sobe a carga; ficou abaixo do mínimo duas vezes, reduz 10%.
- **Progressão na calistenia:** escadas. Completou o topo, passa à variação mais difícil. Escadas de flexão, barra, paralelas, remada, agachamento unilateral, posterior e core (até muscle-up, pistol, L-sit e dragon flag).
- **Liberdade:** trocar qualquer exercício por equivalentes, criar treinos próprios e buscar nos 680+ exercícios. O app mostra o volume semanal por músculo, sem bloquear.
- **Dor:** botão no exercício que o troca e evita a região.

## Sequência e recompensas

- Conta o dia: treino concluído, versão de 10 minutos ou 5 minutos de mobilidade no descanso.
- Presilha: ganha 1 por barra fechada, guarda até 2, usada sozinha.
- Volta após quebra: bônus e recorde preservado.
- Emblemas por dias seguidos e desafios do mês. Placar só em grupo de amigos, por convite.

## Entenda o movimento (opcional)

Método do Visualize: pergunta de previsão, execução em etapas controlada pelo dedo, músculos ativos, comparação certo/errado em 3D com o motivo e uma dica para sentir o movimento. Gerado para todos os exercícios a partir do padrão de movimento, dos músculos e dos erros.

## Dados e licenças

| Fonte | Uso |
|---|---|
| talktofit-3d-exercises (MIT; máquinas gym3d, MIT) | 682 exercícios em 3D, músculos e erros |
| MoveKit (CC BY 4.0) | nomes em português, equipamento, padrão, dificuldade. Vídeos e textos de instrução **não** entram: a licença proíbe |
| workout-motion-gifs (CC0) | exercícios que faltam no 3D, só GIFs sem anatomia |

Créditos em tela própria.

## Técnica

Vite, TypeScript, Preact, three (player do TalkToFit), GSAP. Dados em armazenamento local com pedido de persistência e backup por arquivo. Service worker: app e exercícios do plano offline; os demais sob demanda (cerca de 160 KB cada). Testes: regras do gerador, progressão e sequência; Playwright em telas de Android e iPhone (Chromium e WebKit).

## Limites conhecidos

- Notificação precisa de conta e, no iPhone, do app na Tela de Início. Sem isso, resta o lembrete no calendário do celular.
- Parada de mão, planche e front lever não existem em 3D nas bases; ficam fora.
- Sem conta, os dados ficam presos ao aparelho: trocar de celular exige o backup.
- Não substitui profissional de educação física ou médico.

## Segunda rodada (28/12/2026)

- **Abas:** Casa, Plano, Começar, Estatística, Exercícios. O play verde do meio liga o cronômetro, que para quando a pessoa sai da tela do treino. Mais de 10 minutos sem tocar em nada não contam como treino.
- **Tipos:** Archivo larga nos títulos, Archivo estreita nos subtítulos, Literata nos textos longos.
- **Desafios do mês:** criados na primeira abertura do mês, a partir do plano e dos últimos 30 dias. Nunca pedem mais treinos do que o plano marca.
- **Peso:** o ritmo sugerido é 0,5% do peso por semana para perder e 0,25% para ganhar. Metas a mais de 15% do peso atual mostram um aviso para ir por etapas.
- **Fadiga:** estimativa. Dez séries no mesmo dia valem 100%, e metade some a cada 36 horas. Não mede sono nem dor.
- **Força:** carga máxima estimada pela fórmula de Epley, só com séries de até 12 repetições.
- **Emblemas:** Ferro Quente (25 dias), Forja Acesa (50), Aço Temperado (100), Lenda da Forja (365).
- **Boneco:** cada face do corpo recebe o músculo que mais exercícios pintam ali (`scripts/mapa.mjs`).
- **Aparência:** automática (segue o celular), clara ou escura, em Ajustes. A Apple recomenda só seguir o sistema (`dark-mode.md › Best practices`); a escolha fixa é pedido de quem usa, e a automática é o padrão. Cores com `light-dark()` em `src/estilo.css`: `--vermelha`, `--azul` e `--verde` são fundos com texto branco, e as versões `-traco` são para texto e linhas.
- **Revisão de design:** feita com [apple-design-skill](https://github.com/dickwu/apple-design-skill). A barra de abas flutua e o play fica dentro dela, para não cobrir o conteúdo; escolhas entre opções usam controle segmentado; contornos grossos viraram preenchimento.
- **Giro do 3D:** só para os lados, com a inclinação fixa na de cada exercício. O dedo para cima ou para baixo sobre o corpo rola a página.
- **Vidro:** a barra de abas, a ação principal de cada tela, o play e os botões sobre o corpo 3D usam o [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass), adaptado em `src/vidro` (ver `LEIA.md` lá). A escolha na barra e nos controles segmentados corre como uma lente, e dá para arrastá-la. Botões secundários ficam lisos, para o vidro marcar só o que importa. Sem WebGL2 ou placa de vídeo, ou enquanto os shaders compilam, vale o CSS. Com transparência reduzida ou contraste alto, a barra e os botões sobre o 3D ficam opacos.
- **Logo:** opção C de `docs/logo/opcoes.png`, o "A" que segura uma barra no travessão. Desenho em `src/ui/Logo.tsx` e `public/icones/icone.svg`; `node scripts/icones.mjs` refaz os ícones.

## Amigos (Supabase)

- Opcional. A conta tem usuário único e senha, sem e-mail, e abre em qualquer aparelho. Sem e-mail não há como recuperar senha esquecida; dá para trocá-la onde a pessoa estiver conectada. O histórico vai junto, como descrito em "Histórico na conta".
- **Função `conta`** (`supabase/functions`): o app abre uma sessão anônima e a função grava o usuário e cria o login, com um e-mail montado do usuário que não existe (`.invalid`). O app não tem permissão de gravar `perfis.usuario`, para usuário e login nunca se separarem. Conta antiga, anônima, escolhe usuário e mantém os amigos.
- **Busca:** pelo começo do usuário ou do nome, para quem tem conta. Mostra só nome, usuário e visual; a foto, a sequência e o código não. Quem sai da busca continua achável pelo link.
- **Convite:** `#/amigo/usuario`. Quem ainda não respondeu as perguntas ou não tem conta passa por isso antes, e o convite espera em `awesome-shape-convite`. No iPhone, o link abre no Safari, e não no app instalado. O código antigo (`#/amigos/CODIGO`) ainda vale.
- Vão ao servidor: nome, usuário, foto ou visual, sequência, recorde, até quando a sequência vale, dia do último treino, os treinos enviados, a cópia do histórico (só a pessoa lê) e, com notificações ligadas, a hora e o texto de cada aviso. Peso do corpo, dores e saúde nunca vão.
- **Comparar números** começa desligado. Ligado, envia um resumo (`src/lib/placar.ts`): dias, carga, repetições, tempo e recordes da semana e do mês, melhor série de até 40 exercícios e o último treino. Só vê quem também mostra, e o banco garante isso. Desligar apaga do servidor.
- **Placar em grupo:** de 3 a 20 pessoas. Só se convida amigo, e cada um aceita antes de aparecer. Não há dono: qualquer membro chama amigos, qualquer um sai, e o grupo some quando esvazia. A medida inicial são os pontos (`pontosDe`): 40 pela sequência (cheio em 30 dias), 40 pela intensidade (cada série contra a melhor da própria pessoa, para força não decidir) e 20 pelo tempo médio por exercício (cheio de 3 a 8 minutos, para ninguém ganhar cortando descanso). Os números são declarados pelo app de cada um, sem prova.
- `testes/banco.test.ts` roda as migrações e as regras de acesso num Postgres local (PGlite), sem tocar no servidor. Migração nova entra lá sozinha.
- As regras de acesso ficam no banco (`supabase/migrations`): só amigos aceitos se veem, e quem recebe um pedido vê quem pediu.
- O app fala com o servidor por `src/lib/amigos.ts`. Sem `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` no build, a parte de amigos some e o resto segue igual.
- O plano grátis do Supabase pausa o projeto depois de uma semana sem uso.

## Terceira rodada (29/12/2026)

Recursos inspirados no [openGym](https://github.com/DuarteSantos8/openGym). Ele é AGPL-3.0: só as ideias entraram, sem código, textos ou imagens de lá. Manter assim, porque copiar um trecho obrigaria a abrir o app inteiro na mesma licença.

- **No treino:** montar a barra com as anilhas da pessoa, aquecimento em rampa, corrigir ou apagar séries, recorde na hora, dupla de exercícios (`sup` no item) e esforço por série (opcional, terceiro número da série).
- **Histórico:** corrigir, apagar, mudar o dia e anotar treinos antigos. A próxima carga é refeita só quando muda o último treino daquele exercício. Treino anotado depois conta na sequência, mas não dá presilha.
- **Semana leve:** opcional. Metade das séries, 10% menos peso, sem mexer na progressão.
- **Arquivos:** treinos do Strong, Hevy e FitNotes por CSV, planilha do histórico e treinos para compartilhar. A pessoa confere o par de cada exercício antes de gravar.
- **Exercícios próprios:** ids `meu-…`, registrados em `lib/base.ts`. Nunca são apagados de verdade, só ocultos, porque o histórico aponta para eles. Não vão para amigos.
- **Fotos e vídeos:** no IndexedDB (`lib/midia.ts`), só no aparelho e fora do backup.
- **Ficou de fora:** servidor próprio, relógio, widgets, saúde do celular, coach de IA e mapa por academia. Pedem app nativo ou servidor.
- **Cartão do treino:** `src/ui/cartao.ts` desenha a imagem (story 1080×1920 ou feed 1080×1350) no próprio aparelho, com foto da câmera ou da galeria no fundo. Peso do corpo nunca aparece.

## Trocar de modalidade e importar ficha (29/12/2026)

- **Academia, Calistenia ou As duas:** seletor fixo na Casa (`src/ui/Modo.tsx`). Cada modalidade guarda plano, posição na fila, equipamento e dias (`guardados`), então ir e voltar não perde a evolução.
- **Importar:** `#/importar` lê PDF, Word (.docx), Excel (.xlsx), CSV, texto, foto e link público do Google Sheets. `lib/arquivos.ts` vira linhas e colunas; `lib/ficha.ts` entende exercícios, séries, carga e calendário. Tudo no aparelho: os leitores de PDF e de foto são servidos por nós em `leitor/`, copiados de `node_modules` pelo `vite.config.ts`, e só baixam no primeiro uso. A pessoa confere antes de gravar.
- **Calendário:** `quando` no `Dia` guarda [semana, dia da semana]; semana 0 é toda semana. O ciclo começa em `inicio` e, no fim, volta à primeira semana. Treino de dia fixo não anda na fila: o perdido aparece em Começar como "Repor". Aceita semanas escritas, abas, colunas, grade de mês, datas e "Dia 1" a "Dia 30". Datas passadas valem pelo dia da semana, a partir da semana atual.
- **O plano em uso nunca some:** vai para a modalidade dele ou para Montados por você.
- **Limites:** letra de mão, .doc e .xls antigos, e planilha privada. A carga da ficha só entra em exercício sem carga conhecida, e dali em diante quem manda é a progressão, não a carga escrita para cada semana.

## Troca de abas e ícone vitruviano (29/12/2026)

- **Troca de abas:** a tela nova entra do lado da aba tocada (`--lado`, em `main.tsx`), só com opacidade e posição. O corpo 3D espera a animação acabar (`aposTroca`): montado no meio dela, congelava a tela por até meio segundo num celular lento.
- **Ícone de Exercícios:** homem ou mulher de Vitrúvio, conforme o corpo escolhido. `src/ui/silhueta.ts` sai da malha 3D, por `node scripts/vitruviano.mjs`.

## Perfil e telas mais limpas (29/12/2026)

- **Ícone de Exercícios:** só a figura, com um par de braços e um de pernas, sem círculo nem quadrado.
- **Zoom no corpo 3D:** com zoom, um dedo também sobe e desce, até o limite do que o zoom escondeu. Sem zoom, o dedo na vertical rola a página. "Tirar zoom" volta ao normal.
- **Exercícios:** um botão "Filtros" no lugar das fichas soltas. O que está em uso aparece abaixo da busca e sai com um toque.
- **Perfil:** botão no alto das cinco abas, com um ponto quando há pedido, treino ou convite à espera. Três partes: Perfil, Amigos e Ajustes, este em grupos que abrem (`#/ajustes/dados` já abre o grupo).
- **Visuais:** `public/perfis`, gerados dos personagens 3D por `node scripts/perfis.mjs`. A foto própria vira um JPEG de 160 px guardado no perfil.
- Espaço, contraste e um só destaque por tela seguem as regras comuns dos guias em [awesome-design-md](https://github.com/VoltAgent/awesome-design-md).

## Histórico na conta (29/12/2026)

- **O que vai:** treinos, cargas, plano, planos guardados, agenda, emblemas e preferências (`paraCopia`, em `src/lib/copia.ts`). Ficam no aparelho: peso do corpo, meta, dores, saúde, fotos, tema e o treino em andamento. Por isso, quem entra em um celular novo responde de novo só dores e saúde (`perfil.conferir`).
- **Juntar:** comparação de três lados, com as marcas da última versão em comum (`awesome-shape-copia`). Treino feito em qualquer aparelho entra, apagado em um some no outro. O plano troca inteiro, nunca pela metade; se os dois mudaram, vale o aparelho em uso. No primeiro encontro vale o plano da conta, e o do aparelho vai para Montados por você.
- **Gravar:** `guardar_copia` só aceita quem leu a última versão. Senão o app lê, junta e tenta de novo. Uma cópia que o app não entende (versão mais nova) não é tocada.
- **Escolha:** conta nova nasce com a cópia ligada, dito no formulário. Quem já tinha conta decide em um recado na Casa, porque antes o app prometia não enviar. Desligar apaga do servidor e desliga nos outros aparelhos.
- **Versão nova:** ao voltar para a tela, o app procura atualização, menos durante o treino. Ela baixa e espera, com os arquivos da antiga intactos. Só assume e recarrega com o app visível em uma aba principal, sem treino, folha aberta nem campo em uso (`src/main.tsx`, `src/sw.js`).
- **Celular dividido:** treinos de outra conta não se misturam. O app pergunta e não envia nada até a resposta.

## Notificações (29/12/2026)

- **Quando:** hora do treino, última noite para salvar a sequência, saudade (3, 7, 15 e 30 dias, e chega), resumo de domingo e novidades de amigos. Cada tipo se desliga em Ajustes, Notificações.
- **Tom:** a graça é com a barra, o sofá e o app. Nunca com o corpo, a força ou a falta de quem lê. Os textos do treino estão em `src/lib/avisos.ts`; os de amigos, na migração `copia_e_avisos`.
- **Como:** o app monta a agenda do próximo mês supondo que a pessoa não treine (`planejar`) e manda para o servidor a cada mudança. O banco confere a fila a cada 5 minutos e chama a função `avisos`, que entrega. Quem já treinou no dia não é lembrado, e aviso com mais de 3 horas de atraso é descartado.
- **Chaves:** a função `avisos` cria as próprias chaves na primeira chamada e as guarda em `avisos_chaves`, que o app não lê. Apagar essa tabela obriga todos a ligar as notificações de novo.
- **Permissão:** o navegador só deixa perguntar depois de um toque. O convite aparece na Casa logo depois das perguntas iniciais, até a pessoa responder. Quem diz sim sem ter conta dá a permissão na hora, e as notificações ligam sozinhas quando a conta é criada (`cumprirAvisos`). Quem diz não, ou desliga, não ouve o convite de novo. No Safari do iPhone, o convite ensina a instalar o app.

## Tela do treino (29/12/2026)

- **Um por vez ou lista inteira** (`vista`): a pessoa escolhe no primeiro treino e troca em Ajustes, Treino. As duas usam o mesmo painel de séries (`Series`, em `Treino.tsx`).
- **Na lista** dá para tocar em qualquer exercício e fazer fora de ordem. O que ficou para trás continua contando, e o app volta a ele no fim.
