# herman.ito

Treinador de xadrez para 4 sessões de 30 minutos por semana, ou 8 de 15: erros das suas partidas, aberturas, finais, tática, cálculo e xadrez às cegas. Abre no celular e no computador, funciona sem internet depois da primeira abertura e não depende do Claude.

## Colocar no ar (uma vez só)

1. No GitHub, crie um repositório **público** e vazio, por exemplo `hermanito`.
2. Envie para ele todos os arquivos desta pasta, inclusive a pasta `.github`, na branch `main`.
3. No repositório, abra **Settings > Pages** e, em **Source**, escolha **GitHub Actions**.
4. Abra **Actions > Publicar o app > Run workflow**. O endereço será `https://SEU-USUARIO.github.io/hermanito/`.

Este repositório só tem o programa. Partidas e progresso de quem usa nunca vêm para cá.

## Instalar

- **iPhone:** abra o endereço no Safari, toque em Compartilhar e em "Adicionar à Tela de Início".
- **Android:** abra no Chrome, toque no menu e em "Instalar app" ou "Adicionar à tela inicial".
- **Computador:** abra no Chrome ou no Edge e clique no ícone de instalar na barra de endereço.

## Partidas do chess.com e do Lichess

- O app busca as partidas mais recentes ao abrir e analisa no próprio aparelho. Não precisa de mais nada.
- O chess.com pode levar até 12 horas para liberar uma partida nova por esse caminho.
- **Opcional, com o robô:** quem sincroniza por um repositório privado pode deixar a análise pronta. Copie `robo/exemplo.yml` para `.github/workflows/partidas.yml` **no repositório privado** e troque os usuários. Ele roda a cada 6 horas e grava `partidas.json` lá, que o app lê com a sua chave.

## O que há em cada tela

- **Hoje:** a sessão, o plano (tempo previsto e feito em cada área), a lição da vez e os tutoriais.
- **Finais:** cinco famílias (peões, torre, torre com peça menor, peças menores, dama), cada uma com nota própria, 11,6 mil problemas do nível 400 ao 3000, 66 posições clássicas com teoria e jogo contra o Stockfish.
- **Tática:** temas, cálculo, mates e ameaças, às cegas, recriar posições, relâmpago e escalada.
- **Aberturas:** o repertório montado a partir do que você joga, ou o modelo comentado.
- **Partidas:** seus erros, o relógio nos erros, contra o Stockfish, partidas de mestres nas suas aberturas, posições famosas, partidas de memória e o tabuleiro de análise.

## A sessão e o plano

- **Um tema por dia.** Alguns minutos de revisão e depois um assunto só, até o fim do tempo. Com 60 minutos, dois temas.
- **O tempo decide.** O app mede os segundos ativos em cada área, dentro e fora da sessão, e o tema do dia é a área mais atrasada em relação ao plano, sem repetir mais de dois dias seguidos.
- **As partes** saem do nível, do que custou pontos nas últimas 60 partidas, da nota de cada categoria e de cinco perguntas. São escolha de método, em `js/plano.js`, e não resultado de pesquisa.
- **Nada fica dominado para sempre.** Um final firme volta em 2, 6, 15, 40, 90 e 180 dias.
- **Tempo por problema.** O esperado cresce com os lances e a dificuldade e se ajusta ao ritmo de cada um (`js/tempo.js`). O relógio visível é opcional, em "Ver motivos e ajustar".

## Repertório pessoal

`js/pessoal.js` lê as suas partidas, segue o seu lance mais comum em cada posição e completa com uma árvore de 41 mil partidas de doze mestres (`dados/arvore.txt`). Lances seus que os mestres não jogam passam pelo Stockfish, na profundidade 20.

## Tabelas exatas

Até quatro peças, e em alguns finais de cinco, a tabela está no próprio app. Daí até sete peças, o app consulta o serviço público do Lichess, se houver internet. Sem ela, vale o Stockfish.

## Nota e progresso

- **Como é a conta:** cada problema vale como uma partida contra a nota dele no Lichess, pelo sistema Glicko (sem a volatilidade da segunda versão). A margem começa em 120 e cai até 60.
- **O que é acerto:** de primeira e sem ajuda. Espiar vale metade; ver a solução ou abrir o Stockfish antes do fim conta como erro.
- **Histórico:** em Hoje, "Notas e histórico". Há um gráfico por habilidade e outro com o seu rating de partidas.
- **Subiu ou não:** o app compara a metade recente dos seus problemas com a anterior e só afirma quando a diferença passa da margem.

## Stockfish em qualquer posição

A faixa abre no alto do tabuleiro, com a avaliação e as três melhores linhas, em todo exercício e lição. Depois de terminar, mover uma peça ou tocar numa linha abre a análise naquele lance. Antes de terminar, a consulta conta como ajuda: o primeiro toque avisa, o segundo abre. Relâmpago e Escalada não têm o botão, porque correm contra o relógio.

A análise só aparece a partir da profundidade 20 (o botão "Mínimo" sobe para 22 ou 24). Para não demorar, o motor busca primeiro a melhor linha e depois as outras duas. Depois, segue aprofundando por até 30 segundos. Quando o motor julga o seu lance num exercício, também vai até 20.

Como adversário, na força total ele responde à profundidade 22. Nas forças com rating, pensa até a 20 e erra de propósito para imitar aquele nível.

## Conta e sincronização em tempo real

- Toque em "Criar conta" na tela Hoje. É só usuário e senha: o app não pede e-mail.
- **Crie no aparelho que já tem o seu treino.** Nos outros, toque em "Já tenho conta: entrar".
- O que você faz num aparelho aparece no outro em cerca de um segundo. Sem internet, o app guarda e envia depois.
- Cada pessoa só lê e grava o próprio progresso. A regra fica no banco, em `servidor/contas.sql`, e não no app.
- **Esqueceu a senha?** Não há recuperação por e-mail. O progresso continua no aparelho onde a conta já está aberta; quem administra o servidor pode trocar a senha.
- "Apagar conta" remove tudo do servidor. O progresso continua no aparelho.
- A conta é opcional. Sem ela, o progresso fica só no aparelho.

## Usuários no mesmo aparelho

- Cada aparelho pode ter vários usuários, com progresso separado. Toque no nome, no alto da tela, para trocar, adicionar ou apagar.
- O perfil tem nome, usuário do chess.com, usuário do Lichess e nota. O app lê a nota e acompanha as partidas novas; também dá para informar à mão.
- Trocar de usuário no aparelho não pede senha. A senha protege a conta no servidor.
- Em Usuários, "Chamar um amigo" tem uma mensagem pronta.

## Outras formas de levar o progresso

- **Código:** na tela Hoje, abra "Levar meu progresso", copie o código e cole no outro aparelho. Os dois progressos são somados.
- **Repositório privado no GitHub:** continua funcionando, para quem usa o robô de partidas. A chave fica só no aparelho e abre apenas esse repositório.

## O servidor das contas

- Projeto gratuito no Supabase, em São Paulo. O endereço e a chave pública ficam em `js/config.js`; essa chave é feita para ficar no app e não abre dados de ninguém.
- As contas nascem pela função `servidor/criar-conta`. O cadastro padrão do Supabase é recusado, e há um teto de 50 contas.
- No plano gratuito, o projeto pausa depois de uma semana sem uso. O app continua funcionando no aparelho; para religar, abra o projeto no painel do Supabase e toque em "Restore".

## Se algo parar

- **Partidas não chegam:** toque em "Buscar agora", em Partidas. Se usa o robô, veja em **Actions**, no repositório privado, se a última execução ficou vermelha.
- **"Sem conexão" por muito tempo:** o servidor gratuito pode ter pausado. Veja "O servidor das contas".
- **Versão antiga no celular:** feche o app por completo e abra de novo com internet.

## Licenças

O motor é o Stockfish (GPL-3), os problemas vêm do banco aberto do Lichess (CC0). Os textos completos estão em `licencas/`.
