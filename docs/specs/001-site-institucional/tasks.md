# Tarefas — Spec 001 Site do evento e da Missão Católica Holy Place

Legenda: `[P]` pode rodar em paralelo com as outras da mesma onda · cada tarefa = 1 PR pequeno na `DEV-001` · testes
**sempre** inclusos (Art. V.1) · agentes: `frontend-developer`, `qa-engineer`, `tech lead` (sessão principal/architect).
Sem worktree: tarefas que tocam os mesmos arquivos **nunca** rodam juntas (ver "Arquivos compartilhados").

## DoD de tela (DT) — vale para toda tarefa marcada "DT"

- [ ] Estados (carregando/vazio/erro/sucesso) e microtextos da `spec.md` §3b; conteúdo não confirmado com `data-pending`.
- [ ] Matriz do RNF-02 com screenshots (artefato do CI/relatório) e varredura 320→3840 sem scroll horizontal,
      sobreposição, texto cortado ou elemento fora da tela; primeira dobra 360×740 quando a tarefa tocar o hero.
- [ ] Teclado completo, foco visível, alvos ≥ 44 px, nada só por hover, `prefers-reduced-motion` respeitado.
- [ ] axe sem violações sérias/críticas; html-validate e Stylelint sem erros; console sem erros nem violação de CSP.
- [ ] Lighthouse mobile local da página ≥ 90 nas 4 categorias.
- [ ] `npm test` e `npm run test:e2e` verdes; cobertura ≥ 80% no JS novo; `npm run sync -- --check` sem diferenças.

## Fase 0 — Fundação

- [x] **T01** — Scaffold do repositório · `frontend-developer`
  - Objetivo: `git init` (`master` + `DEV-001`), `.gitignore` (node_modules, coverage, test-results, `assets-src/`),
    `.gitattributes` (`*.sh text eol=lf`), `README.md` (PT-BR), `CLAUDE.md` a partir de
    `C:\Workspace\_templates\project-CLAUDE.md` (modelo Site-Principal/Site-Menu; comandos, regra de concorrência dos
    partials, conteúdo provisório), `package.json` **completo** (scripts e devDependencies do `plan.md` §2, versões fixas),
    `vitest.config.mjs` (jsdom, cobertura v8 lcov em `js/**` e `scripts/**`), `.htmlvalidate.json`, `.stylelintrc.json`
    (`stylelint-config-standard`, kebab/BEM, sem `!important`, sem hex fora de `css/tokens.css`), `playwright.config.mjs`
    com **todos** os projetos (funcionais, matriz RNF-02 Chromium/WebKit, `no-js`; nomes de `devices` conferidos na
    versão instalada), `server.js` de dev (MIME de html/css/js/json/svg/png/jpg/webp/avif/woff2/ico/webmanifest/xml/txt,
    CSP do `plan.md` §9, 404 real), `scripts/check-release.mjs`, `index.html` mínimo válido, `sonar-project.properties`
    (`site-holyplace`), `.github/workflows/ci.yml` (gitleaks, Trivy fs, "build e testes", "e2e" com upload dos
    screenshots, "release-check" que só bloqueia PR para `master`), `.github/required-checks.txt`, `.trivyignore.yaml`.
  - Testes inclusos: `tests/unit/server.test.mjs` (MIME, 404, cabeçalhos), `tests/unit/check-release.test.mjs`
    (detecta `data-pending`, `.invalid`, lorem/TODO), `tests/e2e/smoke.spec.mjs` (abre nos 4 projetos funcionais, axe).
  - Pronto quando: `npm ci && npm test && npm run test:e2e` verdes localmente; nenhum segredo.

- [x] **T25** [P] — Registro externo do projeto · `tech lead`
  - Objetivo: página do projeto no Notion em "Projetos" (skill `notion-docs`); `site-holyplace` em
    `C:\Workspace\sonarqube\provisioning\projects.json` + reprovisionamento; classificação `public` em
    `C:\Workspace\_templates\github-repos.conf` (P2 respondida). **Criação do repositório remoto, push e
    `github-repo-setup.sh apply/check` ficam para o T24**, depois que o usuário vir o site rodando localmente (G2).
  - Testes inclusos: N/A (configuração sem lógica); verificação = `github-repo-setup.sh check` verde e projeto no Sonar.
  - Pronto quando: Notion criado; Sonar provisionado; repositório classificado em `github-repos.conf`.

## Fase 1 — Direção visual (portão G1)

- [x] **T02** [P] — Tokens, tipografia e fontes · `frontend-developer` (skill `frontend-design`) · depende de T01
  - Arquivos: `css/tokens.css`, `css/base.css` (inclui estilo de `[data-pending]`), `fonts/*.woff2` (OFL, licenças em
    `fonts/LICENSES.md`), mapeamento `--bs-*` do Bootstrap.
  - Testes inclusos: `tests/unit/tokens-contrast.test.mjs` (pares declarados ≥ 4,5:1 texto, ≥ 3:1 texto grande, foco e
    bordas; branco sobre o laranja da marca reprovado).
  - Pronto quando: cores (escalas, semânticas, variantes de texto/fundo do laranja), tipografia fluida, espaçamento, raio,
    sombras, z-index, breakpoints, movimento e larguras definidos; teste verde.

- [x] **T03** — Protótipo navegável da Home · `frontend-developer` (skill `frontend-design`) · depende de T02 · DT
  - Notas da Onda 2 (T02): `<link rel="preload" as="font" type="font/woff2" crossorigin>` para
    `fonts/kaushan-script-latin-400.woff2` (fonte do hero); container com `--content-max` (rem) + `--space-gutter`, nunca o
    `.container` do Bootstrap em px (senão não acompanha a escala acima de 1920 px); breakpoints em `@media` são literais
    (`--bp-*` só referência); branco sobre o laranja da marca é proibido para texto; `.font-script` só com token
    `--text-script-*` (≥ 32 px); medir o CLS da troca de fonte no Lighthouse (fallbacks com `size-adjust` já existem).
  - Arquivos: `index.html`, `css/components/*.css`, `css/pages/home.css`, imagens provisórias em `images/prototype/`.
  - Conteúdo: todas as seções da Home (`spec.md` §3b) com a linguagem visual do `plan.md` §5, hero em "em breve",
    propostas de menu mobile com uma mão, CTA fixo e WhatsApp flutuante, seção de redes em dois pesos; o que não está no
    briefing com `data-pending`.
  - Testes inclusos: `tests/visual/prototype.spec.mjs` (matriz RNF-02 com screenshots, sem overflow, primeira dobra
    360×740), axe.
  - Pronto quando: DT atendida; relatório com screenshots entregue. **G1: aprovação do usuário (e do Lucas, se P3).**

## Fase 2 — Módulos JS (lógica e comportamento acessível; markup final nas tarefas de página)

- [x] **T04** [P] — Sincronização da fonte única · `frontend-developer` · depende de T01
  - Arquivos: `scripts/sync-shared.mjs`, `tests/fixtures/sync/**`.
  - Testes inclusos: `tests/unit/sync-shared.test.mjs` (render de `{{chave}}`, escape HTML, listas filtradas por campo
    — ex.: `tier` —, JSON-LD serializado, região ausente/duplicada = erro claro, `--check` falha com divergência, não
    reescreve arquivo inalterado).
  - Pronto quando: `npm run sync` e `npm run sync -- --check` funcionam sobre os fixtures; cobertura ≥ 80%.

- [x] **T05** [P] — Estado da edição e contagem regressiva · `frontend-developer` · depende de T01
  - Arquivos: `js/modules/edition-state.js`, `js/modules/countdown.js`.
  - Testes inclusos: 4 estados e fronteiras (início/fim exatos, offset -03:00), pausa fora da tela/aba oculta, texto
    acessível por minuto, sem `aria-live` agressivo.

- [x] **T10** [P] — Pipeline de imagens · `frontend-developer` · depende de T01
  - Arquivos: `scripts/optimize-images.mjs`, `tests/fixtures/images/**`.
  - Testes inclusos: variantes AVIF/WebP/JPG nas larguras do `plan.md` §6 (inclui pôsteres 9:16 e capas quadradas), sem
    upscale, EXIF/GPS removidos, `images/<category>/manifest.json` com dimensões.
  - Pronto quando: script processa os fixtures; README explica o uso com `assets-src/`.

- [x] **T06** [P] — Salvar a data e compartilhar · `frontend-developer` · depende de T01
  - Arquivos: `js/modules/ics.js`, `js/modules/share.js` (Web Share, `wa.me/?text=`, cópia com fallback de campo
    selecionado; reutilizado para a chave PIX).
  - Testes inclusos: `.ics` RFC 5545 (CRLF, escape, UTC, UID, DTSTAMP, nome `holy-place-<n>.ics`), Web Share presente/
    ausente/cancelado, clipboard ok/negado, mensagens da spec.

- [x] **T07** [P] — Fachada de embed (YouTube, mapa, Spotify) · `frontend-developer` · depende de T01
  - Arquivos: `js/modules/embed-facade.js`.
  - Testes inclusos: nenhum iframe antes da ativação; allowlist `youtube` (nocookie), `osm`, `spotify` (formato do embed
    conferido na documentação oficial do Spotify); outro provedor = erro; ativação por clique/Enter/Espaço; iframe com
    `title` vindo do dado ("Player do Spotify: <nome>") e foco nele; timeout/erro mostra mensagem + link.

- [x] **T08** [P] — Lightbox, abas e agenda · `frontend-developer` · depende de T01
  - Arquivos: `js/modules/lightbox.js` (sobre o Modal do Bootstrap), `js/modules/tabs.js` (só se o Tab do Bootstrap não
    cumprir o APG na versão fixada), `js/modules/agenda.js`.
  - Testes inclusos: lightbox (setas, Esc, anterior/próxima, foco preso e retorno), abas (setas, Home/End,
    `aria-selected`), agenda (passadas ocultas, ordem, vazio com o microtexto da spec).
  - Entregue: `tabs.js` não foi criado (o Tab do Bootstrap 5.3.9 cumpre o APG; `tests/unit/bootstrap-tab-apg.test.mjs`
    trava isso). 39 testes; linhas 100%, branches 91,8%.

- [x] **T09** — Carregador e comportamentos globais · `frontend-developer` · depende de T01
  - Arquivos: `js/main.js` (import dinâmico por `data-module`, nome validado por regex), `js/modules/nav.js` (compacta por
    sentinela), `js/modules/reveal.js` (classe só com JS, desliga com reduced motion, nunca no LCP),
    `js/modules/whatsapp-float.js` (regras do `plan.md` §6).
  - Testes inclusos: carregador (nome inválido ignorado, módulo inexistente não quebra a página), nav, reveal,
    whatsapp-float (aparece após o hero, some com menu aberto e com o rodapé visível).
  - Do T08: o carregador chama `initLightbox(el)` em `[data-module="lightbox"]` e `initAgenda(el)` em
    `[data-module="agenda"]`; o lightbox usa `window.bootstrap.Modal` (Bootstrap via CDN com SRI carregado antes).

## Fase 3 — Estrutura compartilhada (após G1)

- [ ] **T11** [P] — Prévia de compartilhamento (WhatsApp/OG) e ícones · `frontend-developer` · depende de G1, T02, T10
  - Arquivos: `og-templates/og.html` + CSS, `scripts/render-og.mjs`, `images/og/og-default-v1.jpg`,
    `og-event-soon-v1.jpg`, `og-missions-v1.jpg`, `og-support-v1.jpg`, `favicons/*`, `site.webmanifest`. **Não edita HTML
    nem `data/site.json`** (nomes pela convenção do `plan.md` §8, usada pelo T12).
  - Testes inclusos: `tests/unit/render-og.test.mjs` (1200×630, JPG, ≤ 200 KB); `tests/unit/open-graph.test.mjs` (tags do
    RNF-06 por página do sitemap, URL absoluta HTTPS, `og:url` = canonical, arquivo existente, peso/dimensões); manifest
    com ícones 192/512 e `apple-touch-icon` 180×180.
  - Pronto quando: artes com zona segura legível em recorte quadrado e miniatura (screenshot reduzido); testes verdes após
    o T12; guia de troca de arte e do Sharing Debugger no README.
  - **Entregue (protótipo)**: `og-templates/og.html` + `og.css` (só tokens), `scripts/render-og.mjs` (`npm run og:render`;
    `--only og|icons`, `--version N`, `--photo <img>` gera variantes com foto em `images/photos/og/`, ignorada pelo git),
    `scripts/og-meta.mjs` (validador), `images/og/og-{default,event-soon,missions,support}-v1.jpg` (só arte da marca, 1200×630,
    ~50 KB), `favicons/*` e `site.webmanifest`. Texto da 6ª edição: "2027 · em breve", sem data nem local. Atualizar arte:
    editar `OG_VARIANTS` no script, subir `--version` e trocar o nome no `og:image`. O teste `open-graph.test.mjs` fica
    pulado até alguma página declarar `og:image`; depois exige todas as páginas indexáveis (sem `noindex`).
  - **`<head>` esperado** (T12; `{{url}}` absoluta HTTPS e `og:url` = canonical):
    ```html
    <meta name="theme-color" content="#08142e">  <!-- = --color-navy-900 -->
    <link rel="icon" href="/favicons/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="/favicons/favicon.ico" sizes="32x32 48x48">
    <link rel="apple-touch-icon" href="/favicons/apple-touch-icon.png">
    <link rel="manifest" href="/site.webmanifest">
    <meta property="og:image" content="https://HOST/images/og/og-default-v1.jpg">
    <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Holy Place, Missão Católica de Batatais-SP">
    <meta name="twitter:card" content="summary_large_image">
    ```
    Home usa `og-event-soon-v1.jpg`; Missões `og-missions-v1.jpg`; Apoie `og-support-v1.jpg`; demais, a padrão.

- [x] **T12** [P] — Shell compartilhado e páginas-esqueleto · `frontend-developer` · depende de G1, T03, T04, T09 · DT
  - Contrato do sync (entregue no T04, `scripts/sync-shared.mjs`): região `<!-- shared:nome -->…<!-- /shared:nome -->`
    (`[a-z0-9-]+`) ↔ `partials/nome.html`; `{{a.b}}` com escape HTML; `{{json a.b}}` seguro dentro de `<script>`;
    `{{#each site.social where="tier:primary"}}…{{/each}}` (filtro obrigatório, um campo, sem aninhar); contexto `site`
    (obrigatório), `edition` (opcional), `page` = `site.pages["about/index.html"]`; chave inexistente = erro. O
    `sitemap.xml` sai do sync quando `site.json` tem `url` e `pages{}` (`noindex: true` fica fora). Teste
    `shared-in-sync.test.mjs`: `sync({ root, check: true })` deve devolver lista vazia.
  - Regras de dados do sync (rodada de correção da Onda 2): `url`/`sameAs` só `https:`; `href` aceita `https:`,
    `mailto:`, `tel:` ou caminho relativo; `src`/`image`/`logo` aceitam `https:` ou relativo (validação em qualquer
    profundidade de `site.json` e `edition.json`); `{{chave}}` só com texto, número ou booleano; `lastmod` = `YYYY-MM-DD`;
    `edition.json` com `startDate` (na raiz ou em `next`) exige `endDate`, ambos ISO com offset e `end >= start`.
  - Arquivos: `data/site.json` (organização, NAP, seis redes com `tier` e ordem do `plan.md` §3, contato, navegação,
    metadados por página), `partials/head-common.html`, `header.html` (redes principais no desktop; menu Offcanvas com
    redes principais, uma mão), `footer.html` (seis redes e contatos), `social-links.html`, `org-jsonld.html`,
    `breadcrumb.html`, ícones SVG oficiais monocromáticos (`plan.md` §3, diretrizes de marca conferidas); `index.html`
    (aplica o shell ao protótipo), `about/`, `missions/`, `gallery/`, `support/`, `privacy/`, `404.html` com head completo,
    `h1`, introdução factual provisória e breadcrumb; `sitemap.xml` (gerado pelo sync), `robots.txt` inicial;
    `css/components/header.css`, `footer.css`, `social.css`, `whatsapp-float.css`.
  - Testes inclusos: `tests/unit/shared-in-sync.test.mjs` (`sync --check`), `tests/unit/social-links.test.mjs` (fonte
    única, URLs oficiais, lugares por `tier`, ordem, nome acessível, `noopener`, recusa `__cft__`/`__tn__`/`fbclid`/
    `utm_*`/`igsh`/`is_from_webapp`/`sender_device`/`si`/prefixo `intl-xx/`, `sameAs` = seis redes),
    `tests/unit/seo-head.test.mjs` (title/description únicos e no tamanho, canonical com barra final, um `h1`, `lang`,
    viewport sem bloqueio de zoom), `tests/e2e/shell.spec.mjs` (skip link, menu por teclado e toque, Esc, nav compacta,
    CSP sem violações), visual da matriz em todas as páginas.
  - Pronto quando: DT atendida em todas as páginas-esqueleto.
  - **Entregue (protótipo, 22/12/2026)** — contrato para as tarefas de página:
    - **Páginas**: cada HTML tem regiões `head-common`, `org-jsonld`, `sprite`, `header`, `footer` (e `breadcrumb` dentro do
      `.page-hero`), `<body data-module="reveal count parallax marquee">` e `<main id="conteudo">` com `.page-hero` + seções
      `data-task="Txx"` a preencher. CSS da página: `<link>` depois da região `head-common`. Metas vêm de `site.pages[arquivo]`
      (`base` = prefixo relativo "" ou "../"; no 404 é "/" porque o arquivo é servido em qualquer profundidade; `nav` = id do menu).
      Menu com `aria-current` automático ({{ariaCurrent}} nas listas com `id`). Prévia OG do protótipo usa
      `images/photos/og/og-*-photo-v1.jpg` (ignoradas pelo git); as artes sem foto em `images/og/` ficam de reserva (PC-24).
    - **Carregador** (`js/main.js`): `data-module="nome nome"` (regex + registro): `nav reveal count parallax marquee whatsapp
      lightbox agenda embed countdown share ics`. `share`/`ics`/`countdown` leem `#edition-data`; botão com
      `data-share-status="id"` / `data-ics-status="id"` mostra a mensagem no elemento `id`. `js/motion-boot.js` (script clássico no head) só
      marca `html.js-motion` com IntersectionObserver e sem movimento reduzido; se `main.js` não assumir em 4 s, a marca sai.
    - **Movimento** (`css/components/motion.css`, `js/modules/reveal|parallax|marquee.js`): `data-reveal="up|down|left|right|scale|fade"`
      (+ `data-reveal-delay="ms"`); `data-reveal-stagger="up"` no pai revela os filhos em sequência; `data-count="1200"`
      (+ `data-count-prefix/-suffix`, texto final já no HTML); parallax = `.parallax-frame > .photo-layer[data-parallax="0.1"]`
      (o pai recorta); `.kenburns` na `<img>` do hero; `.hero-intro` no bloco do hero (entrada em sequência, CSS puro);
      letreiro = `.marquee[data-marquee] > .marquee__track > ul.marquee__group` (o JS clona o grupo); `.fx-lift`, `.fx-zoom`,
      `.pulse-dot` para hover/zoom/anel; cartões e botões já têm hover rico em `@media (hover: hover)`. Nunca usar
      `data-reveal` no que for o LCP. Transição entre páginas: `@view-transition` + `data-vt="hero"` no hero. Tudo some com
      `prefers-reduced-motion: reduce` e nada fica escondido sem JS.
    - **Fotos**: marcador `<!-- picture:categoria/slug sizes="…" alt="…" class="…" priority="high" --> … <!-- /picture -->`; o
      `npm run sync` gera o `<picture>` AVIF/WebP/JPG a partir de `images/photos/<categoria>/manifest.json` (selo
      `pending-quiet` PC-24 no `<img>`; sem a pasta de fotos o miolo fica como está). `scripts/picture.mjs`.

## Fase 4 — Páginas (Home em sequência no mesmo arquivo; demais páginas em paralelo)

- [ ] **T13** — Home: hero e próxima edição · `frontend-developer` · depende de T12, T05, T06, T10, T11 · DT
  - Contrato do T06: `canSaveDate(edition)` esconde o botão "Salvar a data" sem início/fim; `saveDate(edition, {window,
    document, dateText})` → `{status: saved|unavailable|failed, message}`; `shareNative`, `buildWhatsAppUrl`, `copyLink`.
    `data/edition.json` precisa de `number`, `title`, `startDate`, `endDate`, `location`, `url`. Estilizar `.copy-fallback`.
    Microtextos `shareFailed` e "Segure para copiar" (em `SHARE_MESSAGES`) não estão na spec: revisar com o Lucas.
  - Contrato do T05: `getEditionState({startDate, endDate}, now)` → `soon|scheduled|happening|finished` (ISO **com**
    offset; sem offset = `soon`; sem `endDate` o fim vale início + 24h, por isso `data/edition.json` deve sempre trazer
    `endDate` do evento de 3 dias); `startCountdown(el, {target: parseInstant(iso), onExpire})` → `{stop()}`, `role="timer"`,
    texto acessível em `.countdown__text` por minuto, `data-motion="reduced|full"` (animar só com `full`). Dados injetados
    pelo `<script id="edition-data">`; CSS de `.countdown__*` é desta tarefa.
  - Arquivos: `data/edition.json`, `partials/edition-hero.html`, região do hero em `index.html`, `css/components/hero.css`,
    `images/hero/**`.
  - Conteúdo: US-01 a US-04; estado `soon` (PC-02); CTA conforme RN-03; Event JSON-LD só da 5ª (passada) até haver data;
    vídeo de fundo só se PC-12 e RNF-01 permitirem.
  - Testes inclusos: `tests/unit/edition-coherence.test.mjs` (texto visível = `edition-data` = JSON-LD; sem Event da 6ª
    sem data), `tests/e2e/home-hero.spec.mjs` (4 estados com relógio simulado do Playwright, primeira dobra 360×740, `.ics`
    baixado, compartilhar com e sem Web Share), LCP ≤ 2,5 s no Lighthouse mobile.

- [ ] **T17** [P] — Quem somos · `frontend-developer` · depende de T12 · DT
  - Arquivos: `about/index.html`, `css/pages/about.css`, `images/about/**`.
  - Conteúdo: US-16; primeiro parágrafo factual; linha do tempo (2ª–4ª com `data-pending` PC-07); Igreja local;
    `AboutPage`; `Person` só com PC-14.
  - Testes inclusos: e2e (títulos, breadcrumb, linha do tempo por teclado), JSON-LD da página.

- [ ] **T18** [P] — Missões e agenda · `frontend-developer` · depende de T12, T08 · DT
  - Arquivos: `missions/index.html`, `css/pages/missions.css`, `images/missions/**`.
  - Conteúdo: US-14; agenda (PC-11) com estado vazio; Grupo de Sábado (PC-10); adoração, bazares, Parada de Natal.
  - Testes inclusos: e2e (agenda passadas/futuras/vazia com relógio simulado, link do grupo), JSON-LD.
  - Contrato do T08 (`agenda.js`): lista `data-module="agenda"` com filhos diretos `[data-agenda-item]` + `data-date`
    (AAAA-MM-DD ou ISO com offset) e `data-end` opcional; fuso -03:00; visível até o fim do dia (ou `data-end`); passadas
    saem do DOM; sem data válida vai para o fim; vazio em `[data-agenda-empty]` (com `hidden`, **irmão logo após a lista**);
    `data-end` inválido ou anterior ao início é ignorado. O CSS não pode usar
    `display` que anule `hidden`.

- [ ] **T19** [P] — Galeria e vídeos · `frontend-developer` · depende de T12, T07, T08, T10 · DT
  - Contrato do T07 (`embed-facade.js`): contêiner `data-embed="youtube|osm|spotify"` + `data-embed-title` +
    `data-embed-href` (https de fallback) com `<button type="button" data-embed-trigger>` (pôster local); YouTube
    `data-embed-id`; Spotify `data-embed-kind` + `data-embed-id` + `data-embed-height` (152|352); OSM `data-embed-bbox`
    (+ `data-embed-marker`). CSS por `data-embed-state` (idle|loading|ready|error), `.embed-facade__frame`,
    `[data-embed-error]`. Confirmar no e2e que o `load` do iframe dispara nos três provedores (timeout de 10 s).
  - Arquivos: `gallery/index.html`, `css/pages/gallery.css`, `images/gallery/**`, `images/videos/**`.
  - Conteúdo: US-12, US-13; álbuns só com fotos triadas (RN-06, PC-08); vídeos com fachada e "Inscrever-se no canal";
    `VideoObject`.
  - Testes inclusos: e2e (nenhuma requisição ao YouTube antes do toque, lightbox por teclado, foto quebrada sem CLS),
    JSON-LD.
  - Contrato do T08 (`lightbox.js`): contêiner `data-module="lightbox"`; itens `[data-lightbox-item]` com
    `data-lightbox-src` (ou `href`), `data-lightbox-alt`, `data-lightbox-caption`, `data-lightbox-group` opcional;
    diálogo `.modal[data-lightbox-dialog]` com `[data-lightbox-image]`, `[data-lightbox-caption]`,
    `[data-lightbox-counter]` (região viva), `[data-lightbox-prev]`, `[data-lightbox-next]` e Fechar com
    `data-bs-dismiss="modal"`. Estilizar `data-state="error"` da imagem; seletores de legenda escopados ao diálogo;
    CSS sem `display` que anule `hidden` nos botões.

- [ ] **T14** — Home: "Primeira vez?", line-up e programação · `frontend-developer` · depende de T13, T08 · DT
  - Arquivos: seções em `index.html`, `css/components/story-card.css`, `css/components/schedule.css`, `images/lineup/**`.
  - Conteúdo: US-06, US-07; line-up vazio mostra "Quem já passou por aqui" (nomes do briefing, PC-14); programação "em
    breve".
  - Testes inclusos: e2e (abas por teclado, cards story sem esticar na matriz, estados vazios).
  - Abas (do T08): Tab do Bootstrap com `role=tablist`, aba inicial `class="active"`, `data-bs-toggle="tab"`,
    `data-bs-target`, `aria-controls`; painéis `role=tabpanel` + `aria-labelledby` + `tabindex=0`.

- [ ] **T20** [P] — Apoie · `frontend-developer` · depende de T12, T06 · DT
  - Contrato do T06: `copyPixKey(key, {navigator, document}, opts)` → `{status: copied|manual, message, field?}`;
    estilizar `.copy-fallback`.
  - Arquivos: `support/index.html`, `css/pages/support.css`.
  - Conteúdo: US-15; PIX/loja/voluntariado com `data-pending` (PC-04) e estado "em breve".
  - Testes inclusos: e2e (copiar PIX ok/negado, estado sem PIX).

- [ ] **T21** [P] — Privacidade e 404 · `frontend-developer` · depende de T12 · DT
  - Arquivos: `privacy/index.html`, `404.html`, `css/pages/legal.css`.
  - Conteúdo: US-19, US-20; sem cookies/rastreadores, uso de imagem, canal de remoção.
  - Testes inclusos: e2e (status 404 no `server.js`, links de volta), html-validate.

- [ ] **T15** — Home: local e mapa, FAQ e famílias · `frontend-developer` · depende de T14, T07 · DT
  - Contrato do T07 (`embed-facade.js`): contêiner `data-embed="youtube|osm|spotify"` + `data-embed-title` +
    `data-embed-href` (https de fallback) com `<button type="button" data-embed-trigger>` (pôster local); YouTube
    `data-embed-id`; Spotify `data-embed-kind` + `data-embed-id` + `data-embed-height` (152|352); OSM `data-embed-bbox`
    (+ `data-embed-marker`). CSS por `data-embed-state` (idle|loading|ready|error), `.embed-facade__frame`,
    `[data-embed-error]`. Confirmar no e2e que o `load` do iframe dispara nos três provedores (timeout de 10 s).
  - Arquivos: seções em `index.html`, `css/components/venue.css`, `css/components/faq.css`, `images/venue/**`.
  - Conteúdo: US-08, US-09; FAQ com `<details>`, primeira frase responde direto; `FAQPage` idêntico ao visível; seção
    famílias/Espaço Kids/Holyzinho com peso secundário.
  - Testes inclusos: e2e (mapa só após o toque, links de rota, erro do mapa), `tests/unit/faq-jsonld.test.mjs`.

- [ ] **T16** — Home: edições anteriores e prova social · `frontend-developer` · depende de T15, T07 · DT
  - Arquivos: seções em `index.html`, `css/components/stats.css`, `css/components/testimonial.css`, `images/editions/**`.
  - Conteúdo: US-10 e parte da US-12; números só confirmados (RN-10); depoimentos ocultos sem conteúdo (PC-09); vídeos
    curtos do YouTube com fachada; `VideoObject`.
  - Testes inclusos: e2e (números sem `data-pending` só quando confirmados, nenhuma requisição ao YouTube no
    carregamento), JSON-LD.

- [ ] **T22** [P] — SEO técnico e busca por IA · `frontend-developer` · depende de T12 · **não edita HTML** (problemas
  encontrados viram correção do tech lead entre ondas)
  - Arquivos: `robots.txt` (política do `plan.md` §7 conforme P8, nomes reconfirmados nas docs oficiais), `llms.txt`
    (opcional), testes.
  - Testes inclusos: `tests/e2e/no-js.spec.mjs` (fetch simples + projeto sem JS: `h1`, conteúdo, metadados, JSON-LD),
    `tests/unit/jsonld.test.mjs` (JSON válido, tipos/propriedades obrigatórias por página, `@id` coerentes),
    `tests/unit/nap.test.mjs`, `tests/unit/links.test.mjs` (links internos existem, sitemap ↔ canonical ↔ robots).
  - Pronto quando: testes verdes; validação manual no validator.schema.org registrada.

- [ ] **T28** — Home: música, redes e CTA final · `frontend-developer` · depende de T16, T07, T10 · DT
  - Contrato do T07 (`embed-facade.js`): contêiner `data-embed="youtube|osm|spotify"` + `data-embed-title` +
    `data-embed-href` (https de fallback) com `<button type="button" data-embed-trigger>` (pôster local); YouTube
    `data-embed-id`; Spotify `data-embed-kind` + `data-embed-id` + `data-embed-height` (152|352); OSM `data-embed-bbox`
    (+ `data-embed-marker`). CSS por `data-embed-state` (idle|loading|ready|error), `.embed-facade__frame`,
    `[data-embed-error]`. Confirmar no e2e que o `load` do iframe dispara nos três provedores (timeout de 10 s).
  - Arquivos: seções em `index.html`, `partials/social-cards.html` (só da Home, lê `data/site.json`),
    `css/components/music.css`, `css/components/social-card.css`, `images/music/**`, `images/social/**`.
  - Conteúdo: US-21 ("Ouça o Holy Place": capas de "Tema" e "Porque Ele Vive" conforme PC-18, "Tocar aqui" com fachada do
    Spotify, "Ouvir no Spotify"; sem ouvintes mensais); US-11 ("Vem com a gente nas redes": cards grandes Instagram,
    TikTok, YouTube; Spotify, Facebook e Threads com menos peso; faixa do Instagram e pôsteres 9:16 do TikTok com link, sem
    embed); CTA final.
  - Testes inclusos: e2e (nenhuma requisição a Instagram/TikTok/YouTube/Spotify/Facebook/Threads no carregamento; player
    do Spotify só após o toque com `title`; cards na ordem e no peso da fonte), `social-links.test.mjs` cobrindo a seção,
    orçamento total da Home no Lighthouse.

- [ ] **T27** — VLibras sob demanda (condicional: só se P9 = sim) · `frontend-developer` · depende de T28, T17–T21
  - Arquivos: `partials/header.html` ou `footer.html` (botão "Libras"), `partials/head-common.html` (CSP com os domínios
    do widget), `js/modules/vlibras-facade.js`.
  - Testes inclusos: nenhum script do VLibras antes do clique; carrega após o clique; CSP sem violações; axe.

## Fase 5 — Qualidade, publicação e documentação

- [ ] **T23** — QA final · `qa-engineer` · depende de T13–T22, T28 (e T27, se houver)
  - Arquivos: `lighthouserc.json`, job "lighthouse" no `.github/workflows/ci.yml`, relatório.
  - Verifica: todos os critérios da spec; matriz RNF-02 completa + varredura 320→3840 em todas as páginas (evidência);
    axe em toda a matriz; Lighthouse mobile e desktop (≥ 90 bloqueante; metas a11y/SEO = 100, perf Home ≥ 95); orçamento
    de bytes; CSP; Quality Gate do SonarQube; `check:release` listando as pendências restantes.
  - Pronto quando: relatório sem defeito bloqueante; pendências de conteúdo listadas para o G2.

- [ ] **T24** — Publicação · `frontend-developer` + `tech lead` + usuário/Lucas · depende de T23, **G2**, P1, PC-05
  - Antes do deploy (tech lead, com pedido explícito do usuário): criar `cfo-cassiooliveira/Site-HolyPlace` **público**,
    push de `master` e `DEV-001`, `github-repo-setup.sh apply` e `check` verdes (ruleset `protect-master`, checks de
    `.github/required-checks.txt`), mesmas regras de CI e `master` do Site-Principal.
  - Registro 22/12/2026: **prévia publicada da DEV-001** em https://holyplace.com.br (`.github/workflows/pages.yml`, artefato por `scripts/build-site.mjs`) com `noindex, nofollow` em todas as páginas (sem Disallow no robots.txt, para as prévias de link) e **fotos otimizadas versionadas** por decisão do usuário (`images/photos/` fora do .gitignore; `assets-src/` segue ignorada). O `check:release` continua bloqueando o lançamento por noindex, fotos sem autorização (PC-24), data-pending e hosts .invalid. Domínio `holyplace.com.br` em uso (PC-05 resolvido); chave PIX CNPJ oficial no ar. No lançamento: remover o noindex do partial `head-common` (a 404 precisa do próprio noindex) e restringir o deploy à master.
  - Pages com "Enforce HTTPS" ligado (a CSP não tem `upgrade-insecure-requests`; decisão da T03, `plan.md` §9).
  - Prévia OG com a **foto do público ao fundo** (decisão do Cassio, 22/12/2026): no protótipo as páginas apontam para `images/photos/og/og-*-photo-v1.jpg` (pasta no `.gitignore`). Antes de publicar: com a foto `hero-009` autorizada (PC-24), mover as variantes com foto para `images/og/` e ajustar os `og:image`; sem autorização, voltar às artes sem foto de `images/og/`.
  - Arquivos: `.github/workflows/pages.yml` (deploy por Actions com lista explícita de arquivos públicos), `CNAME`, chave
    IndexNow, `scripts/smoke-deploy.mjs`, guia de SEO fora do código (Google Business Profile, Search Console, Bing
    Webmaster) no README.
  - Testes inclusos: smoke pós-deploy (200 sem redirect nas páginas e nas og:image, `Content-Type`, robots, sitemap).
  - Pronto quando: checklist de entrega do `plan.md` §10 completo (aparelhos reais, leitores de tela, Sharing Debugger,
    envios reais no WhatsApp/Instagram/Telegram com prints), `check:release` verde e ok do Cassio e do Lucas no PR.

- [ ] **T26** — Fechamento da documentação · `tech lead` · depende de T24
  - Atualiza `summary.md` e `docs/INDEX.md`, move o detalhe da spec para o Notion (ADR-0005 do Workspace), atualiza o
    `CLAUDE.md` do projeto.

## Grafo de dependências e ondas (teto de 4 tarefas por onda)

| Onda | Tarefas | Observação |
|---|---|---|
| 1 | T01 · T25 | T25 parcial até P2 |
| 2 | T02 · T04 · T05 · T10 | arquivos disjuntos |
| 3 | T03 · T06 · T07 · T08 | T03 é o único que toca `index.html` |
| 4 | T09 | roda enquanto o usuário avalia o protótipo |
| G1 | aprovação do protótipo | bloqueia T11 em diante |
| 5 | T11 · T12 | T11 não edita HTML nem `site.json` |
| 6 | T13 · T17 · T18 · T19 | cada uma no seu HTML; nenhuma mexe em partial compartilhado |
| 7 | T14 · T20 · T21 | |
| 8 | T15 | Home é sequencial (`index.html`) |
| 9 | T16 · T22 | T22 não edita HTML |
| 10 | T28 | |
| 11 | T27 (condicional) | mexe em partials compartilhados: roda sozinha |
| 12 | T23 | |
| G2 | usuário vê o site rodando local (`npm start`) + ok do Cassio e do Lucas + pendências resolvidas | nada vai para o GitHub antes (decisão de 22/12/2026) |
| 13 | T24 | |
| 14 | T26 | |

## Arquivos compartilhados (não podem ser editados por duas tarefas na mesma onda)

| Arquivo / área | Tarefas (em ordem) |
|---|---|
| `index.html` | T01 → T03 → T12 → T13 → T14 → T15 → T16 → T28 (T27 via sync) |
| `about/`, `missions/`, `gallery/`, `support/`, `privacy/`, `404.html` | T12 → T17 / T18 / T19 / T20 / T21 (uma por arquivo; T27 via sync) |
| `data/site.json` e partials compartilhados (head-common, header, footer, social-links, org-jsonld, breadcrumb) | T12 → T27; demais só leem |
| `data/edition.json`, `partials/edition-hero.html` | T13 |
| `package.json`, `package-lock.json`, `playwright.config.mjs`, `vitest.config.mjs` | T01 apenas |
| `.github/workflows/ci.yml` | T01 → T23 (T24 cria `pages.yml`) |
| `css/tokens.css`, `css/base.css` | T02 → T03 (depois só correção do tech lead) |
| `js/main.js` | T09 |
| `robots.txt` | T12 → T22 |
| `sitemap.xml` | gerado pelo sync (T12); ninguém edita à mão |
| `site.webmanifest`, `favicons/`, `images/og/` | T11 |
| `images/<category>/` e seu `manifest.json` | uma tarefa por categoria |

## Pendências externas (entram quando chegarem; não são tarefas de agente)

PC-01 a PC-18 da `spec.md` §7: cada chegada vira um PR curto do mantenedor (troca de `data-pending` por conteúdo
aprovado + `npm run sync`), feito entre ondas, respeitando a tabela acima.

## Definition of Done da feature

- [ ] Todos os critérios de aceite da spec cobertos por testes (unitários, conteúdo/SEO, E2E, visual)
- [ ] Quality Gate do SonarQube aprovado; Lighthouse e axe conforme RNF
- [ ] Checklist de entrega do `plan.md` §10 completo, com evidências
- [ ] Revisão via skill `code-review-qa` sem itens bloqueantes por onda
