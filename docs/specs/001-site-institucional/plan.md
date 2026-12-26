# Plano técnico — Spec 001 Site do evento e da Missão Católica Holy Place

## 0. Conformidade com a Constituição

| Artigo | Status | Observação |
|---|---|---|
| I — Idioma | ✅ | Código, arquivos, classes CSS, chaves JSON e URLs em inglês; comentários e docs em PT-BR; textos da UI em PT-BR no HTML (site monolíngue, sem i18n: YAGNI). |
| II — Simplicidade | ✅ | HTML/CSS/JS sem framework e sem build no deploy. Únicos componentes novos: script de sincronização (DRY de cabeçalho, rodapé, redes, NAP, heads), pipeline de imagens e render das artes OG, justificados em §3, §6 e §8. |
| III — Arquitetura | ✅ | Sem backend nem banco. Módulos JS pequenos e independentes, carregados por atributo `data-module`. ADR-0001 e ADR-0002. |
| IV — Segurança / LGPD | ✅ | Sem autenticação (site público, nenhum dado pessoal coletado). CSP sem `unsafe-inline`, SRI, sem segredos, sem rastreadores; regras de imagem de menores (RN-06). |
| V — Testes / Quality Gate | ✅ | Vitest + jsdom (cobertura ≥ 80% em `js/` e `scripts/`), html-validate, Stylelint, Playwright + axe na matriz ampliada, Lighthouse CI, SonarQube local. Testes nascem no T01. |
| VI — Observabilidade | ⚠️ N/A | Site estático sem servidor próprio: sem logs, Graylog ou health checks. Monitoramento = smoke test pós-deploy (T24), Search Console e Bing Webmaster. |
| VII — Confiabilidade | ✅ | Sem chamadas remotas próprias; iframes de terceiros só sob demanda, com estado de erro e link alternativo. |
| VIII — Dados | ✅ | Sem banco. Datas com offset explícito na fonte e UTC no `.ics`. Sem valores monetários. |
| IX — Contratos | ⚠️ N/A | Sem API. O "contrato" público (URLs, OG, JSON-LD) é protegido por testes. |
| X/XI — Fluxo e conduta | ✅ | `DEV-001` → PR → `master`; nenhum dado inventado (RN-04); publicação só com ok do Cassio e do Lucas. |

## 1. Visão da solução

Site estático multipágina (Home do evento + 5 páginas + 404) no GitHub Pages, publicado por GitHub Actions. O HTML
commitado é o próprio site: crawlers, robôs de prévia (WhatsApp) e de IA recebem tudo sem executar JS. Trechos repetidos
(head comum, cabeçalho, rodapé, redes, NAP, JSON-LD da organização, bloco da próxima edição) vêm de uma **fonte única**
(`data/*.json` + `partials/*.html`) aplicada ao HTML por `scripts/sync-shared.mjs` durante o desenvolvimento; um teste
falha se o HTML divergir da fonte. JS é melhoria progressiva: contagem regressiva, `.ics`, compartilhar, fachadas de
vídeo/mapa, lightbox, abas, agenda, navegação compacta, WhatsApp flutuante e animações. Bootstrap 5.3.x (CDN, versão fixa,
SRI) fornece reboot, grid, utilitários, Offcanvas (menu), Modal (lightbox) e Tab (programação, se cumprir o APG na versão
fixada; senão, módulo próprio).

```mermaid
flowchart LR
  subgraph Dev["Desenvolvimento (DEV-001)"]
    DATA["data/site.json + data/edition.json"] --> SYNC["scripts/sync-shared.mjs"]
    PARTIALS["partials/*.html"] --> SYNC
    SYNC --> HTML["*.html commitados"]
    SRC["assets-src/ (fora do git)"] --> IMG["scripts/optimize-images.mjs (sharp)"] --> IMAGES["images/** AVIF/WebP/JPG"]
    OGT["og-templates/*.html"] --> OGR["scripts/render-og.mjs (Playwright + sharp)"] --> OGI["images/og/*.jpg"]
  end
  HTML --> CI["CI: testes, E2E na matriz, axe, Lighthouse, gitleaks, Trivy"]
  CI -->|merge na master + ok G2| PAGES["GitHub Pages (HTTPS)"]
  PAGES --> USER["Navegador (celular primeiro)"]
  PAGES --> BOTS["Googlebot, Bingbot, robôs de IA, WhatsApp / facebookexternalhit"]
  USER -.->|só após o toque| YT["youtube-nocookie.com"]
  USER -.->|só após o toque| OSM["openstreetmap.org (embed)"]
  USER -.->|só após o toque| SPOT["open.spotify.com (embed)"]
  USER -.->|link externo| SOCIAL["Instagram, TikTok, YouTube, Spotify, Facebook, Threads"]
  USER --> CDN["cdn.jsdelivr.net (Bootstrap, SRI)"]
```

## 2. Estrutura do repositório

```
index.html                       Home (evento)
about/ missions/ gallery/ support/ privacy/  (index.html em cada)   404.html
css/tokens.css                   tokens (único arquivo com hex)
css/base.css                     tipografia, layout base, conteúdo provisório
css/components/<name>.css        um arquivo por componente (header, hero, story-card, social-card, faq, lightbox…)
css/pages/<page>.css             ajustes específicos de página
js/main.js                       carregador: importa js/modules/<data-module>.js sob demanda (nome validado por regex)
js/modules/*.js                  edition-state, countdown, ics, share, embed-facade, lightbox, tabs, agenda, nav, reveal, whatsapp-float
data/site.json                   organização, NAP, redes oficiais (ordem), navegação, metadados por página (title, description, og)
data/edition.json                próxima edição e edições passadas
partials/*.html                  head-common, header, footer, social-links, org-jsonld, edition-hero, breadcrumb
scripts/sync-shared.mjs          aplica partials+dados nas regiões <!-- shared:<nome> --> … <!-- /shared:<nome> -->
scripts/optimize-images.mjs      sharp: variantes AVIF/WebP/JPG, remove EXIF/GPS, gera images/<categoria>/manifest.json
scripts/render-og.mjs            renderiza og-templates/*.html em 1200×630 e comprime em JPG ≤ 200 KB
scripts/check-release.mjs        falha com data-pending, host .invalid, TODO/lorem, link interno quebrado
og-templates/                    artes de prévia versionadas (HTML/CSS)
images/ fonts/ favicons/         mídia otimizada, fontes woff2 (OFL), ícones
robots.txt sitemap.xml site.webmanifest llms.txt (opcional)
tests/unit/ tests/e2e/ tests/visual/
server.js                        servidor de desenvolvimento (cabeçalhos iguais à CSP do meta), não publicado
```

`package.json` (scripts e devDependencies) é definido inteiro no T01 para que nenhuma outra tarefa precise editá-lo:
`start`, `test` (html-validate + Stylelint + Vitest), `test:coverage`, `test:e2e`, `test:visual`, `sync`, `images`,
`og:render`, `check:release`, `lighthouse`. Versões fixadas no T01 (última estável
em 22/12/2026, `npm audit` = 0): Vitest e `@vitest/coverage-v8` 5.1.2, jsdom 31.3.0, html-validate 11.30.0, Stylelint
18.2.0 + `stylelint-config-standard` 41.1.0, `@playwright/test` 1.66.1, `@axe-core/playwright` 4.14.1, sharp 0.35.6,
`@lhci/cli` 0.18.0. Fonte da verdade: `package.json`.

## 3. Fonte única, edição de conteúdo e conteúdo provisório

- **Por que script e não JS em runtime**: redes, NAP, heads e JSON-LD precisam estar no HTML estático (robôs de prévia e
  muitos crawlers de IA não executam JS). **Por que não um gerador de site (Eleventy etc.)**: o que se repete é pouco; um
  script de ~200 linhas com testes, sem dependência nova, resolve (Art. II). O deploy publica os arquivos commitados.
- `sync-shared.mjs` troca o conteúdo entre `<!-- shared:<name> -->` e `<!-- /shared:<name> -->` pelo partial renderizado
  com `{{chave}}` (valores escapados para HTML; JSON-LD com `JSON.stringify`) e listas (redes, navegação). Modo `--check`
  (rodado por um teste do Vitest) falha se algum arquivo divergir. Só reescreve arquivos cujo resultado muda.
- **Redes (fonte única)**: `data/site.json.social[]` com `id`, `label`, `url`, `handle`, `cta`, `accessibleName`, `icon`,
  `tier`. Decisão ajustável (trocar `tier` ou a ordem do array): **principais** Instagram → TikTok → YouTube (cards grandes
  na seção de redes, ícones no cabeçalho desktop e no menu mobile); **secundárias** Spotify → Facebook → Threads (cards
  menores ou linha de ícones com nome na seção de redes); **rodapé** com as seis e os contatos:

  | Rede | URL oficial (limpa) |
  |---|---|
  | Instagram | `https://www.instagram.com/holyplacebatatais` |
  | TikTok | `https://www.tiktok.com/@holyplacebatatais` |
  | YouTube | `https://www.youtube.com/@MissaoHolyPlace` |
  | Spotify | `https://open.spotify.com/artist/6eKScdM7He66XTL9hub9oT` (artista "Holy Place Batatais") |
  | Facebook | `https://www.facebook.com/profile.php?id=100083137080781` (trocar pelo nome de usuário quando existir, PC-17) |
  | Threads | `https://www.threads.com/@holyplacebatatais` |

  Contato: `contact.whatsapp` (`https://wa.me/5516994388663`, confirmar PC-10) e `contact.email`. A lista alimenta o
  cabeçalho (desktop), o menu mobile, a seção "Vem com a gente nas redes", o botão de inscrição no YouTube junto dos
  vídeos, o bloco de compartilhar, o rodapé, o WhatsApp flutuante e o `sameAs`. Links usam a URL https padrão (abre o app
  quando instalado), ícone SVG inline com `aria-hidden="true"` e nome acessível no link.
- **Ícones das redes (decisão)**: glifo oficial de cada marca, obtido dos kits de marca oficiais (sem redesenhar),
  **monocromático na identidade do site** (azul-marinho sobre claro, off-white sobre escuro, laranja no hover/foco), por
  coesão visual e contraste AA garantido pelos tokens. Na T12 confere-se a diretriz de cada rede; onde ela não permitir
  versão monocromática, usa-se a cor oficial só naquele ícone.
- **Regra de concorrência**: mudar partial compartilhado (head-common, header, footer, social-links, org-jsonld) ou
  `data/site.json` reescreve todas as páginas. Só T12 e T27 (e correções do tech lead entre ondas) mexem neles. Tarefas de
  página só criam partials próprios usados na sua página; `data/edition.json` é do T13.
- **Edição de conteúdo**: o mantenedor edita `data/*.json` ou o HTML da página por PR, roda `npm run sync` e o CI valida.
  Agenda e próxima edição mudam poucas vezes por ano; sem CMS (YAGNI, P5).
- **Conteúdo provisório**: elemento com `data-pending="PC-xx"` ganha contorno tracejado e etiqueta "Conteúdo provisório
  (PC-xx)". URLs absolutas usam o host `holyplace.pending.invalid` enquanto o domínio não existia; o domínio `holyplace.com.br` já está em uso (22/12/2026) (PC-05). `npm run check:release`
  (job do CI que só bloqueia PR para a `master`) falha se restar qualquer marcador.

## 4. Próxima edição: modelo de estado (RN-01, RN-02)

`data/edition.json` → região `shared:edition-hero` (data, local e CTA em texto) + `<script type="application/json"
id="edition-data">` (dados para o JS) + JSON-LD `Event` (só com datas). Datas ISO 8601 com offset `-03:00`.

| Estado | Condição | Hero | Ações |
|---|---|---|---|
| `soon` | sem `startDate` | "6º Holy Place: em breve" | Seguir no Instagram; Chamar os amigos |
| `scheduled` | agora < início | data por extenso + contagem (`role="timer"`, sem `aria-live`; texto acessível atualizado por minuto) | Quero participar (se `registrationUrl`), Salvar a data, Chamar os amigos |
| `happening` | início ≤ agora ≤ fim | "Está rolando agora!" | Assistir ao vivo (se `liveUrl`), Como chegar |
| `finished` | agora > fim | "Obrigado por viver o Holy Place com a gente!" | Ver como foi, Seguir no Instagram |

`edition-state.js` é função pura `getEditionState(edition, now)`; `countdown.js` só atualiza enquanto visível
(IntersectionObserver + `visibilitychange`). Sem JS vale o texto gerado pelo sync; após cada edição, o mantenedor atualiza
`edition.json` (checklist pós-evento).

## 5. Direção visual, tokens e contraste (T02, T03, skill frontend-design)

- **Paleta** (hex exatos dependem do logo vetorial, PC-01; T02 propõe e testa): `--color-navy-*` (principal, 50–900),
  `--color-orange-*` (destaque), `--color-offwhite`, `--color-sky-*` (fundos suaves), `--color-yellow-*` (pontual),
  semânticas (sucesso, aviso, erro, info).
- **Contraste** (`tests/unit/tokens-contrast.test.mjs` lê `css/tokens.css` e calcula a razão WCAG de cada par declarado):
  laranja da marca é **fundo** (com texto azul-marinho) ou **texto grande sobre azul-marinho**; texto laranja sobre claro
  usa `--color-accent-text` (laranja escurecido ≥ 4,5:1); botão primário = fundo laranja + texto azul-marinho (≥ 4,5:1);
  foco = contorno ≥ 2 px com ≥ 3:1 nos fundos claro e escuro; branco sobre o laranja da marca é proibido como texto.
- **Tipografia**: no máximo 2 famílias OFL self-hosted em `woff2` com subset latino: uma script (títulos afetivos ≥ 32 px)
  e uma sans com pesos bold/black (chamadas em caixa alta; corpo ≥ 16 px). Escala fluida com `clamp()`; pré-carregar só a
  fonte do título do hero. Exceção pedida pelo responsável (26/12/2026): **Lora itálica 500** (`--font-quote`, ~22 KB, fora do carregamento inicial), só nas frases dos cartões
  com foto da Home ("O que rola no Holy Place") e de "Quem somos" ("Pregação, oração e música").
- **Tokens também para**: espaçamento (base 4/8), raio, sombras, z-index, breakpoints, movimento (`--motion-duration-*`,
  `--motion-ease-*`) e larguras (`--content-max`, `--text-max: 70ch`).
- **Linguagem visual**: seções escuras/claras alternadas, gradiente sutil azul-marinho → laranja, fotos grandes com recortes
  (`clip-path`/máscaras) e sobreposições, cards verticais 9:16 (story/reels, também para os vídeos do TikTok), seção de
  redes com estética de perfil (avatar, @, botão seguir), micro-interações (hover só em `@media (hover: hover)`,
  equivalente em `:active`/`:focus-visible`), animações de entrada por IntersectionObserver (`reveal.js`) que nunca escondem
  o LCP e desligam com `prefers-reduced-motion`. Conteúdo visível sem JS. Decisão do usuário de 22/12/2026: sem botão de pausar animações; letreiro pausa por hover/foco/toque/Enter/Espaço e as demais animações têm no máximo 5 s (WCAG 2.2.2).
- **Protótipo (T03)**: Home navegável com todas as seções e conteúdo provisório marcado, screenshots na matriz, propostas de
  posição do menu mobile (uma mão), CTA fixo no celular e comportamento do WhatsApp flutuante. **Portão G1**: aprovação
  (P3) antes do T11 em diante.

## 6. Responsividade, imagens e mídia

- Mobile-first com breakpoints em tokens; `--content-max` centraliza o conteúdo em telas ultra; hero e fundos em largura
  total. Grids com `repeat(auto-fit, minmax(...))` e container queries nos cards.
- Hero: `min-height: 100svh` (fallback `100vh`), `env(safe-area-inset-*)`, `viewport-fit=cover`.
- **WhatsApp flutuante**: só no mobile, aparece depois que o hero sai da tela (IntersectionObserver), 56 px, canto inferior
  com `env(safe-area-inset-bottom)`; some com o menu aberto e quando o rodapé (que já tem o WhatsApp) está visível; o
  `body` ganha espaço inferior para não cobrir o fim do conteúdo; nunca sobre o CTA fixo (se houver, ficam empilhados).
- **Pipeline (`optimize-images.mjs`, sharp)**: originais em `assets-src/` (fora do git, baixados do Drive após a triagem
  PC-08); saída `images/<category>/<slug>-<width>.{avif,webp,jpg}`. Larguras: conteúdo 480, 768, 1080, 1440, 1920;
  full-bleed também 2560 e 3840; pôsteres 9:16 em 360, 540, 720. Metadados EXIF/GPS removidos (confirmar o comportamento
  padrão do sharp na versão instalada). Gera `images/<category>/manifest.json` com dimensões (um por categoria, para
  tarefas paralelas não disputarem o mesmo arquivo).
- Marcação: `<picture>` AVIF → WebP → JPG com `sizes`; LCP com `fetchpriority="high"` e sem lazy; demais `loading="lazy"`
  e `decoding="async"`.
- **Vídeo de fundo** (só se PC-12 existir e couber no RNF-01): ≤ 2 MB, 720p, sem áudio, pôster = LCP; não carrega com
  `prefers-reduced-motion`, `Save-Data` ou abaixo de 768 px (decisão final no protótipo).
- **Fachadas (`embed-facade.js`)**: provedores permitidos `youtube` (`https://www.youtube-nocookie.com/embed/<id>`) e `osm`
  (`https://www.openstreetmap.org/export/embed.html?...`) e `spotify` (player de faixa/álbum em `open.spotify.com/embed/...`;
  formato exato conferido na documentação oficial de embeds do Spotify na T07). Miniaturas do YouTube e capas dos singles
  otimizadas no repositório (capas só com a permissão de PC-18; sem ela, pôster próprio da fachada).
  Botão nativo com nome acessível; depois de carregar, foco no iframe com `title`; erro/timeout → mensagem + link externo.
- **Música ("Ouça o Holy Place", Home)**: singles publicados (conferidos no Spotify em 22/12/2026): "Tema" (2022, feat.
  Wellington Almeida; faixa `56AXKRPIga18sxUqvpxvcb`, álbum `4kuhpkPL6AO5LgsSrXT9Fl`) e "Porque Ele Vive" (2024, álbum
  `1m4VZWQdmyqiHcyyMH63Ef`). Capa + "Tocar aqui" (fachada) + "Ouvir no Spotify" (link). Ouvintes mensais nunca exibidos.
- **Redes sem embed**: faixa do Instagram com 6–9 prévias curadas e vídeos do TikTok como pôsteres verticais 9:16 (imagem
  otimizada + link para o post/vídeo + `alt`), atualizados por PR. Sem embed oficial do Instagram, TikTok ou Facebook, sem
  API. Se um dia houver embed do TikTok, só pela fachada (novo provedor na allowlist + `frame-src`, com ADR). Feed
  automático = evolução futura (token de API guardado fora do site, revisão de app, avaliação de LGPD).

## 7. SEO, busca por IA e dados estruturados

- **Head por página** (gerado de `data/site.json`): title (≈ 50–60), description (≈ 140–160), canonical absoluto com barra
  final, Open Graph/Twitter (§8), `theme-color`, favicons, manifest, CSP meta.
- **JSON-LD** (validado no validator.schema.org e Rich Results Test; tipos e propriedades conferidos em schema.org na T22,
  sem inventar tipos):

| Página | Tipos |
|---|---|
| Todas | `Organization` (`@id` `<site>/#organization`; subtipo mais específico só se existir em schema.org): name, alternateName, url, logo, foundingDate 2022-03-05, address (Batatais, SP, BR), email, telephone, `sameAs` = redes de `site.json` (Instagram, TikTok, YouTube, Spotify, Facebook, Threads); `founder` só com PC-14 |
| Home | `WebSite`; `Event` da próxima edição só com datas (eventStatus, eventAttendanceMode Offline, location, organizer, isAccessibleForFree e `offers` preço 0 BRL só se confirmado gratuito); `Event` das edições passadas com data confirmada (hoje: 5ª, 20–22/11/2026, Clube de Campo da ABR Operária, Batatais-SP); `FAQPage` = FAQ visível; `VideoObject` dos vídeos do YouTube exibidos |
| Quem somos | `AboutPage`, `BreadcrumbList`, `Person` dos fundadores (Amanda e Lucas) só com PC-14 |
| Missões | `CollectionPage`, `BreadcrumbList`; `Event` de missões futuras com data e local confirmados |
| Galeria | `CollectionPage`, `BreadcrumbList`, `VideoObject` (name, description, thumbnailUrl, uploadDate, embedUrl) |
| Apoie, Privacidade | `WebPage`, `BreadcrumbList` |

- **Música**: `MusicGroup`/`MusicRecording` **não** entram no MVP. O artista "Holy Place Batatais" seria uma entidade
  separada da organização, e marcar os singles direito pede dados que o site não exibe (duração, ISRC). O ganho é baixo;
  o Spotify no `sameAs` basta. Reavaliar se a missão lançar mais músicas.
- **Conteúdo citável**: cada seção abre com uma frase factual (o que é, quando, onde, quanto custa, quem pode ir), redigida
  só com fatos confirmados; FAQ em linguagem natural; mesmos fatos em todo o site (testes de NAP, redes e datas).
- **robots.txt** (nomes conferidos em 22/12/2026 nas docs da OpenAI e no suporte da Anthropic; Perplexity, Google-Extended e
  CCBot reconfirmados nas docs oficiais na T22):
  - `User-agent: *` liberado (inclui Googlebot, Bingbot, facebookexternalhit e o robô de prévia do WhatsApp).
  - Busca/citação explicitamente liberados: `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`,
    `PerplexityBot`, `Perplexity-User`. Agentes acionados por usuário (`ChatGPT-User`, `Claude-User`, `Perplexity-User`)
    podem não seguir o robots.txt.
  - Treinamento (`GPTBot`, `ClaudeBot`, `Google-Extended`, `CCBot`): conforme P8.
  - `Sitemap:` absoluto.
- **llms.txt** (opcional, T22): resumo em Markdown com o que é a missão e links das páginas. É proposta da comunidade, não
  padrão adotado pelos buscadores; não substitui HTML e JSON-LD.
- **Fora do código** (guia na T24, executado pelo usuário/Lucas): Google Business Profile, Google Search Console, Bing
  Webmaster Tools (o índice do Bing alimenta o ChatGPT search e o Copilot). **IndexNow**: arquivo de chave na raiz (a chave
  é pública por desenho) + chamada pós-deploy no workflow; incluído por ser simples.
- **Critério no-JS**: `tests/e2e/no-js.spec.mjs` faz `fetch` simples de cada página no servidor local e confere `h1`, texto
  principal, title, description, canonical, OG e JSON-LD; projeto Playwright com `javaScriptEnabled: false` confirma.

## 8. Prévia de compartilhamento (WhatsApp, Instagram, Telegram) e ícones (T11)

- **Artes**: `og-default-vN.jpg` (site), `og-event-soon-vN.jpg` (Home até a data; depois `og-event-<yyyy-mm-dd>-vN.jpg`),
  `og-missions-vN.jpg`, `og-support-vN.jpg`; Quem somos, Galeria e Privacidade usam a padrão. 1200×630, JPG progressivo,
  ≤ 200 KB (teto 300 KB), zona segura central (~630×630) com logo e "Holy Place · Batatais-SP" + próxima edição legíveis em
  miniatura, alto contraste, azul-marinho/laranja. Nada de WebP/AVIF na og:image.
- **Geração**: `og-templates/og.html` + CSS com variantes por parâmetro, renderizado por `scripts/render-og.mjs`
  (Playwright já instalado; sharp comprime). Atualizar arte = trocar parâmetro e rodar o script, sem designer. Roda local
  e commita o JPG (gerar no CI não compensa: KISS).
- **Cache**: nome novo a cada mudança de arte (versão `vN`, RN-13). Forçar atualização: Facebook Sharing Debugger ("Scrape
  Again"), que também renova o cache de Instagram/Messenger; o WhatsApp pode manter a prévia antiga em conversas já
  abertas.
- **Servidor**: página e imagem com 200 direto (canonical com barra final, sem redirects), `Content-Type: image/jpeg`;
  robots.txt não bloqueia `facebookexternalhit` nem `WhatsApp`.
- **Ícones** (Bom Pastor do logo oficial sobre laranja, gerados por `npm run og:render -- --only icons`): `favicon.ico`, PNG 16/32/48, `apple-touch-icon.png` 180×180, ícones 192/512 (+ `maskable`) no
  `site.webmanifest` (`name`, `short_name`, `theme_color`, `background_color`). Provisórios a partir da foto de perfil até
  o logo vetorial (PC-01, `data-pending`).
- **Teste** `tests/unit/open-graph.test.mjs`: para cada página do `sitemap.xml`, todas as tags do RNF-06, URL absoluta
  HTTPS, `og:url` = canonical, arquivo existente, 1200×630, JPG, peso ≤ 200 KB (falha > 300 KB).

## 9. Segurança e LGPD

- **CSP** (meta em todas as páginas; cabeçalho igual no `server.js` de dev):
  `default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; style-src 'self' https://cdn.jsdelivr.net;
  img-src 'self' data:; font-src 'self';
  frame-src https://www.youtube-nocookie.com https://www.openstreetmap.org https://open.spotify.com;
  connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`.
  Sem `upgrade-insecure-requests` (decisão da T03, 22/12/2026): o WebKit a aplica em `http://localhost` e quebra o dev e o
  e2e; em produção não faz falta, porque todo recurso é `'self'` ou https e o Pages roda com "Enforce HTTPS" (T24).
  Blocos `application/ld+json` e `application/json` não são executados; T12 confirma console sem violações. VLibras (P9)
  exige acrescentar os domínios do widget, só se aprovado.
- **Limitação do GitHub Pages** (ADR-0001): sem cabeçalhos HTTP próprios (`frame-ancestors`, HSTS próprio, `nosniff`);
  risco baixo (site sem ações sensíveis). Com Cloudflare Pages (P1), os cabeçalhos vão em `_headers`.
- **STRIDE resumido**: Spoofing (página falsa da missão) → domínio próprio + `sameAs`; Tampering (CDN comprometida) → SRI +
  versão fixa; Information disclosure (EXIF/GPS, rostos de crianças, IP a terceiros) → pipeline remove metadados, triagem
  RN-06, fachadas e fontes self-hosted; DoS → hospedagem estática; Repudiation/Elevation N/A.
- **Links**: `target="_blank"` sempre com `rel="noopener"`; URLs das redes sem parâmetros de rastreamento (`__cft__`,
  `__tn__`, `fbclid`, `utm_*`, `igsh`, `is_from_webapp`, `sender_device`, `si`) e sem prefixo de idioma `intl-xx/`.
- **Sem segredos**: nenhum token de API no repositório; gitleaks no CI. A chave IndexNow é pública.
- **LGPD**: sem cookies, analytics, formulários ou embeds de redes; privacidade com canal de remoção; fotos e depoimentos
  com autorização (RN-06/RN-07).

## 10. Estratégia de testes e checklist de entrega

| Nível | O quê | Ferramenta |
|---|---|---|
| Unitário | edition-state (4 estados, fronteiras, fuso), countdown (pausa fora da tela), ics (RFC 5545: CRLF, escape, UTC, UID, DTSTAMP), share (Web Share presente/ausente, cópia ok/negada), embed-facade (nada antes do clique, allowlist, erro), lightbox (teclado, foco), tabs, agenda (passadas somem, vazio), nav (compacta por sentinela), reveal (reduced motion), whatsapp-float (visibilidade), sync-shared (render, escape, `--check`), optimize-images (dimensões, metadados removidos), render-og, check-release | Vitest + jsdom, cobertura ≥ 80% |
| Conteúdo/SEO | contraste dos tokens; OG por página; JSON-LD válido e coerente (Event só com data, FAQPage = FAQ visível); NAP idêntico; **redes** (`tests/unit/social-links.test.mjs`): todo link de rede vem de `site.json`, aponta para a URL oficial, aparece nos lugares definidos pelo `tier` (principais no cabeçalho e no menu; todas na seção da Home e no rodapé; YouTube junto dos vídeos; WhatsApp no flutuante), na ordem da fonte, com nome acessível e `rel="noopener"`; recusa URL com `__cft__`, `__tn__`, `fbclid`, `utm_*`, `igsh`, `is_from_webapp`, `sender_device`, `si` ou prefixo `intl-xx/`; `sameAs` = lista de redes; um `h1`; title/description únicos; sitemap ↔ robots ↔ canonical; imagens com `width`/`height` e arquivos existentes | Vitest (lendo os HTML) |
| Estático | HTML válido; CSS (kebab/BEM, sem `!important`, sem hex fora de tokens) | html-validate, Stylelint |
| E2E funcional + a11y | jornadas US-01 a US-20 em `android-chromium` (360×800), `iphone-webkit` (390×844), `ipad-webkit` (820×1180), `desktop-chromium` (1440×900); axe em todas as páginas; projeto `no-js`; nenhuma requisição a Instagram/TikTok/YouTube/Spotify/Facebook no carregamento | Playwright + `@axe-core/playwright` |
| Visual | matriz completa do RNF-02 por página (Chromium/WebKit conforme a classe): screenshot como artefato do CI, sem overflow horizontal, sem sobreposição dos elementos-chave, alvos ≥ 44 px, primeira dobra 360×740, axe; varredura 320→3840 no Chromium e nos breakpoints no WebKit | Playwright |
| Lighthouse | mobile e desktop por página: ≥ 0,90 bloqueante; metas a11y = 1, SEO = 1, perf ≥ 0,95 na Home; orçamento de bytes | Lighthouse CI |
| Qualidade | Quality Gate "Workspace Way" | SonarQube local |

Nomes de `devices` do Playwright e opções do Lighthouse CI conferidos na versão instalada (Context7) no T01/T23.

**O que a emulação não garante**: o WebKit do Playwright não é o Safari do iOS (barra de endereço dinâmica e `svh`/`dvh`
reais, `env(safe-area-inset-*)` real, teclado virtual, rolagem com inércia, renderização de fontes, folha de
compartilhamento nativa, permissão da área de transferência, `.ics` no Calendário); o Chromium emulado não é o Chrome
Android real (abertura de apps pelos links https, intents de WhatsApp/Maps/Waze, fonte ampliada do sistema). Daí o
checklist manual.

**Checklist de entrega (T24, antes do merge na `master`)**
- [ ] iPhone real (Safari) e Android real (Chrome): Home, menu, hero, contagem, `.ics`, compartilhar, WhatsApp flutuante,
      links de redes abrindo os apps (Instagram, TikTok, YouTube, Spotify, Facebook, Threads), player do Spotify, galeria, vídeo, mapa; prints anexados.
- [ ] Leitores de tela: NVDA (desktop), VoiceOver (iPhone), TalkBack (Android) na Home e numa página interna.
- [ ] Facebook Sharing Debugger sem avisos em todas as páginas; envio real do link no WhatsApp (Android e iPhone), Instagram
      (DM) e Telegram, com print da prévia.
- [ ] Rich Results Test e validator.schema.org sem erros; `curl` sem JS em cada página.
- [ ] `npm run check:release`, Lighthouse e axe verdes; ok do Cassio e do Lucas registrado no PR.

## 11. Perguntas para o usuário

| # | Pergunta | Recomendação | Bloqueia | Resposta |
|---|---|---|---|---|
| P1 | Hospedagem e domínio: GitHub Pages ou Cloudflare Pages? Quem registra o domínio (Registro.br exige titular com CPF/CNPJ)? | GitHub Pages (padrão dos sites atuais, gratuito); domínio em nome da missão/Lucas | T24 | **Respondida em 22/12/2026: GitHub Pages.** Domínio ainda em aberto (até lá, URL padrão do Pages) |
| P2 | Conta GitHub, nome e visibilidade do repositório | Conta do Cassio, `Site-HolyPlace`, público (Pages gratuito exige público), transferível depois | T25, T24 | **Respondida em 22/12/2026: conta do Cassio, `Site-HolyPlace`, público** (o usuário desistiu do privado porque Pages em repositório privado exige plano pago). Mesmas regras do Site-Principal: `github-repo-setup.sh apply` (ruleset `protect-master`, PR com merge commit, CI obrigatório) e classificação `public` em `github-repos.conf` (T25) |
| P3 | Quem aprova o protótipo (G1) e a publicação (G2)? | Cassio + Lucas nos dois | G1 |
| P4 | Canal oficial de inscrição/camping (formulário externo, plataforma de ingressos, WhatsApp)? | Link para o canal existente; o site não coleta dados | T13 |
| P5 | Quem mantém o conteúdo depois do lançamento? | Cassio por PR; se o Lucas precisar editar sozinho, reavaliar CMS com ADR | ADR-0001 |
| P6 | Loja: só link ou catálogo no site? | Só link | T20 |
| P7 | Sites de referência "modernos"? Há corte do aftermovie do 5º Holy Place para o hero? | Hero com foto por padrão; vídeo só com corte leve | T03 |
| P8 | Liberar também os robôs de treinamento de IA (GPTBot, ClaudeBot, Google-Extended, CCBot)? | Liberar (conteúdo público, objetivo de alcance; reversível) | T22 |
| P9 | Incluir o VLibras? | Sim, sob demanda: botão "Libras" que carrega o widget só no clique | T27 |
| P10 | Gírias/expressões e faixas etárias que o Lucas quer ou não; há depoimentos e vídeos curtos de jovens? | Tom do Instagram sem gíria forçada; depoimentos só com autorização | T14, T16 |
| P11 | Existe canal/comunidade oficial de WhatsApp? Perfis pessoais (Lucas, Amanda, Dom Moacir) podem aparecer? | Só as 6 redes confirmadas até nova confirmação; perfis pessoais fora | T12 |
| P12 | `Person` dos fundadores (o casal Amanda e Lucas) no JSON-LD e citação de nomes (atrações, arcebispo)? | Sim, com aprovação do Lucas | T14, T17 |
| P13 | Analytics? | Nenhum no lançamento; Search Console e Bing Webmaster | — |

## 12. Riscos

| Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|
| Foto de criança sem autorização publicada (LGPD/ECA) | Média | Alto | RN-06, triagem PC-08 antes do pipeline, revisão no G2, canal de remoção |
| Dado da missão inventado ou divergente entre páginas | Média | Alto | RN-04, `data-pending`, fonte única, testes de coerência, check de release |
| Pendências do Lucas atrasam o lançamento | Alta | Médio | Desenvolvimento segue com conteúdo provisório marcado; só a publicação espera (G2) |
| Visual "moderno" pesar (vídeo, fontes, animações) | Média | Alto | Orçamento do RNF-01 no Lighthouse CI, vídeo opcional, fachadas, fontes self-hosted |
| Laranja e script ilegíveis | Média | Médio | Teste de contraste dos tokens; script só em títulos grandes |
| Prévia do WhatsApp sem imagem ou desatualizada | Média | Alto | JPG ≤ 200 KB, URL absoluta, teste OG, versão no nome, Sharing Debugger, envio real |
| Emulação aprova e aparelho real falha | Média | Médio | Checklist com iPhone e Android reais |
| GitHub Pages sem cabeçalhos HTTP (CSP só por meta) | Alta | Baixo | Aceito no ADR-0001; Cloudflare Pages como alternativa (P1) |
| Indisponibilidade da CDN do Bootstrap | Baixa | Médio | Versão fixa + SRI; conteúdo legível sem Bootstrap |
| Repositório pesado com imagens | Média | Baixo | Curadoria, variantes limitadas, originais fora do git; meta < 300 MB |
| Partial compartilhado alterado durante tarefa paralela | Média | Médio | Regra de concorrência (§3) e tabela de arquivos do `tasks.md` |
| Links de redes copiados com rastreamento ou endereço numérico do Facebook mudar | Média | Baixo | URLs limpas na fonte única + teste anti-rastreamento; nome de usuário (PC-17) |
| Nomes de robôs de IA mudam | Média | Baixo | Reconfirmar nas docs oficiais na T22 e em revisão anual |

## 13. Decisões (ADRs)

- `docs/adr/0001-static-multipage-site-github-pages.md` — site estático multipágina, sem build no deploy, fonte única com
  sincronização, GitHub Pages — **Proposto**.
- `docs/adr/0002-media-and-third-parties.md` — mídia no repositório, fachadas, prévias OG em JPG, redes sem embed, sem
  rastreadores, fontes self-hosted — **Proposto**.
