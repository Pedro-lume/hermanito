# herman.ito

Treinador de xadrez para 4 sessões de 30 minutos por semana: erros das suas partidas, aberturas, finais, tática, cálculo e xadrez às cegas. Abre no celular e no computador, funciona sem internet depois da primeira abertura e não depende do Claude.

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

- **Hoje:** a sessão do dia, a lição da vez e os tutoriais.
- **Partidas:** seus erros, suas derrotas e o tabuleiro de análise com o Stockfish ao vivo.
- **Jogar:** ganhar a posição ganha, segurar a ruim, escalada com relógio, partidas de mestres e partida livre contra o motor.
- **Aberturas, Finais, Tática e Cegas:** os treinos avulsos.

## Usuários

- Cada aparelho pode ter vários usuários, com progresso separado. Toque no nome, no alto da tela, para trocar, adicionar ou apagar.
- O perfil tem nome, usuário do chess.com, usuário do Lichess e nível. O nível pode vir da própria nota.
- Não há senha: quem pega o aparelho pode trocar de usuário. Não é uma conta na internet.
- Em Usuários, "Chamar um amigo" tem uma mensagem pronta.

## Levar o progresso para outro aparelho

Na tela Hoje, abra "Levar meu progresso", copie o código e cole no outro aparelho. Os dois progressos são somados, nada é apagado.

## Sincronizar entre aparelhos

Na tela Hoje, abra "Sincronizar entre aparelhos" e siga os passos, uma vez em cada aparelho. O progresso fica em `progresso.json`, num repositório **privado** seu, e o histórico dele guarda as versões anteriores. A chave fica só no aparelho e abre apenas esse repositório. Perdeu o aparelho? Apague a chave dele em GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens.

## Se algo parar

- **Partidas não chegam:** toque em "Buscar agora", em Partidas. Se usa o robô, veja em **Actions**, no repositório privado, se a última execução ficou vermelha.
- **Versão antiga no celular:** feche o app por completo e abra de novo com internet.

## Licenças

O motor é o Stockfish (GPL-3), os problemas vêm do banco aberto do Lichess (CC0). Os textos completos estão em `licencas/`.
