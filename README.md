# Site Holy Place

Site do evento anual e da **Missão Católica Holy Place** (Batatais-SP): programação, missões, galeria, como apoiar e
redes oficiais. HTML, CSS e JavaScript sem framework, pensado para o celular primeiro, acessível (WCAG 2.2 AA) e sem
rastreadores.

> Em construção: a spec 001 está em implementação. Ver [docs/INDEX.md](docs/INDEX.md).

## Rodando localmente

Requer Node.js 24 ou superior.

```bash
npm ci
npm start        # http://localhost:8000
```

## Testes

```bash
npm test                              # html-validate, Stylelint e Vitest
npx playwright install chromium webkit
npm run test:e2e                      # jornadas e acessibilidade (axe) em Android, iPhone, iPad e desktop
npm run test:coverage                 # cobertura para o SonarQube
```

## Estrutura

| Caminho | O que é |
|---|---|
| `index.html` e páginas em pastas | Páginas estáticas (cada pasta tem um `index.html`) |
| `css/`, `js/` | Estilos com tokens e comportamentos opcionais (melhoria progressiva) |
| `scripts/` | Utilitários de desenvolvimento (`check-release.mjs`) |
| `tests/` | `unit` (Vitest), `e2e` e `visual` (Playwright) |
| `server.js` | Servidor local, só para desenvolvimento |
| `docs/` | Índice, ADRs e a spec em andamento |

## Uso de IA

Projeto desenvolvido com auxílio de IA (Claude Code), na implementação e na revisão. Toda mudança passa por testes
automatizados e pelo CI antes de entrar na `master`.

## Imagens

As fotos otimizadas ficam em `images/` e são versionadas. Os originais **não** entram no git: ficam em `assets-src/`
(já no `.gitignore`), baixados dos Drives da missão depois da triagem de fotos com crianças e autorização de uso.

```text
assets-src/
  hero/            # imagens de largura total (até 3840 px)
  posters/         # pôsteres verticais 9:16 (TikTok, Instagram)
  covers/          # capas quadradas (singles)
  <outra-pasta>/   # conteúdo comum (480 a 1920 px)
```

```bash
npm run images                          # processa todas as pastas de assets-src/
npm run images -- --category hero       # só uma pasta
```

O script gera `images/<pasta>/<nome>-<largura>.{avif,webp,jpg}` e `images/<pasta>/manifest.json` (com `width`/`height`
de cada variante, para usar nos atributos da imagem e no `srcset`). Regras:

- Nunca amplia: larguras maiores que a foto não são geradas.
- Converte as cores para sRGB (ex.: fotos Display P3 do iPhone) e remove EXIF, GPS e demais metadados (fotos de celular
  guardam localização); a rotação do EXIF é aplicada antes.
- Aceita JPG, PNG, WebP e TIFF. Fotos HEIC do iPhone devem ser exportadas como JPG antes. No JPG, transparência vira
  fundo off-white (`#faf9f6`); WebP e AVIF mantêm o alpha.
- A cada execução, variantes antigas da pasta (`<slug>-<largura>.{avif,webp,jpg}`) que deixaram de existir são removidas.
- Pôsteres e capas são recortados para 9:16 e 1:1; `hero` e `fullbleed` também geram 2560 e 3840 px.
- O nome do arquivo vira o `slug` (minúsculas, sem acento, hífens); dois arquivos com o mesmo `slug` na pasta dão erro.
- Depois de rodar, revise o resultado no navegador e inclua `images/` no commit; nunca inclua `assets-src/`.
