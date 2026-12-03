# Arcade da Escola

Vitrine pública de jogos dos alunos, com carrossel de destaques do semestre, busca por título ou autoria e links individuais.

## Publicar um jogo

1. Abra **Área do professor → Preparar um jogo** na vitrine.
2. Escolha a trilha Games, Robótica ou Designer, preencha os dados e selecione o ZIP de até 12 MB exportado pelo Construct 3 em **Web (HTML5)**, com index.html na raiz. No projeto, deixe **Use worker** em **No** e desative **Offline support** na exportação. A capa opcional pode ter até 2 MB.
3. Se o jogo for um dos destaques do semestre, marque **Destacar no semestre**.
4. Baixe o arquivo JSON e use **Enviar arquivo ao GitHub** para colocá-lo na pasta `games/`. Confirme o commit ou abra um pull request, conforme as permissões da sua conta.
5. Quando a alteração chegar à branch `main`, a publicação é feita pelo GitHub Actions.

Para mudar o destaque de um jogo já cadastrado, edite apenas o valor de `featured` no JSON correspondente, usando `true` para incluir ou `false` para retirar. Preserve o nome do arquivo para manter o link do jogo.

A hospedagem é pública. A permissão de escrita no repositório controla quem pode publicar. Use um nome de exibição autorizado para a autoria.

## Compilar localmente

Execute `npm run build` e sirva a pasta `dist/` em um servidor HTTP. O workflow **Publicar Arcade** compila e publica essa mesma pasta.
