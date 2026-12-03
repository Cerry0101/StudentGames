# Arcade da Escola

Vitrine pública de jogos dos alunos, com carrossel de destaques do semestre, busca por título ou autoria e links individuais.

## Publicar um jogo

1. Entre como Admin e abra **Área do professor → Publicar um jogo novo**.
2. Escolha a trilha Games, Robótica ou Designer, preencha os dados e selecione o ZIP de até 50 MB exportado pelo Construct 3 em **Web (HTML5)**, com index.html na raiz ou dentro da pasta do jogo. No projeto, deixe **Use worker** em **No** e desative **Offline support** na exportação. A capa opcional pode ter até 10 MB.
3. Se o jogo for um dos destaques do semestre, marque **Destacar no semestre**.
4. Clique em **Publicar jogo**. O Arcade salva os arquivos e atualiza o catálogo no Supabase. Os jogos da trilha Games marcados como destaque aparecem no carrossel.

Os jogos antigos de `games/` continuam disponíveis pelo GitHub Pages. A vitrine e os jogos são públicos. O Supabase valida a conta Admin para novos envios pelo formulário.

## Compilar localmente

Execute `npm ci` e `npm run build`, depois sirva a pasta `dist/` em um servidor HTTP. O workflow **Publicar Arcade** compila e publica essa mesma pasta.
