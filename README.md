# Gibiteca — Biblioteca Virtual & Estúdio de Gibis

Biblioteca virtual completa de gibis e histórias em quadrinhos em **React + TypeScript + Vite**, com catálogo de gibis verdadeiros em domínio público, leitor imersivo, importação de `.cbz` / imagens e um **Estúdio Criativo com Assistente (`GibiBot`)** para inventar e montar seus próprios gibis.

## Funcionalidades

- **Estante Interativa & Coleções**: visualização em grade de capas ou lista de catálogo, busca em tempo real, filtros por status (*Lendo*, *Favoritos*, *Quero Ler*, *Lidos*) e gênero, coleções personalizadas e temas **Papel Jornal (Claro)** e **Leitura Noturna (Escuro)**.
- **Gibis Verdadeiros em Domínio Público**: 12 revistas digitalizadas completas transmitidas via IIIF do **Internet Archive** (incluindo edições históricas brasileiras de *O Tico-Tico* de 1905 e clássicos da Era de Ouro como *Whiz Comics*, *Captain Marvel Adventures*, *Plastic Man*, *Felix the Cat*, *Blue Beetle* e *Daredevil Comics*), além da aba **Explorar Banca Pública** para pesquisar novas edições online.
- **Leitor Imersivo de HQs**: modos **Página Única**, **Página Dupla (livro aberto)** e **Rolagem Vertical (Webtoon)**, direção **Ocidental (E→D)** ou **Mangá (D→E)**, zoom, tela cheia, atalhos de teclado, barra de miniaturas e marcadores de página salvos em `IndexedDB`.
- **Importação Local**: arraste e solte arquivos **`.cbz` / `.zip`** ou múltiplas imagens (`.jpg`, `.png`, `.webp`, `.gif`).
- **Estúdio de Criação & Assistente `GibiBot`**:
  - Crie histórias conversando em português (modo inteligente local offline ou conectando sua chave da API **Google Gemini 3.5 Flash Lite**).
  - Editor visual com 6 layouts de página, 10 cenários, upload de fotos próprias, personagens com expressões faciais, balões de fala, onomatopeias e **desenho livre com pincel**.
  - Publique direto na sua estante ou baixe sua HQ pronta em formato **`.CBZ`**.

## Como executar localmente

```bash
npm install
npm run dev
```

Abra [http://localhost:5173/](http://localhost:5173/) no navegador.

## Configurar IA Gemini (opcional)

Copie `.env.example` para `.env.local` e adicione sua chave da API Gemini:

```env
VITE_GEMINI_API_KEY=sua_chave_aqui
```

*(Você também pode colar a chave diretamente no botão **Ativar IA Gemini** dentro do Estúdio.)*

## Build de produção

```bash
npm run build
```
