# Resumo — Spec 001 Site do evento e da Missão Católica Holy Place

**Status**: protótipo local aprovado (aprovada em 22/12/2026; nada publicado antes de o usuário ver o site rodando local) · P1 e P2 respondidas · **Atualizado**: 2026-12-22

**Objetivo**: site de evento moderno, acessível (WCAG 2.2 AA) e rápido no celular, com o evento anual no centro, público
principal jovem (15–29), redes oficiais em destaque, SEO local e para buscas por IA, e prévia caprichada no WhatsApp.

**Decisões-chave**
- [ADR-0001](../../adr/0001-static-multipage-site-github-pages.md): estático multipágina, sem build no deploy; fonte única
  (`data/site.json`, `data/edition.json`, `partials/`) aplicada por `scripts/sync-shared.mjs`; GitHub Pages.
- [ADR-0002](../../adr/0002-media-and-third-parties.md): imagens otimizadas no repositório, fachadas (YouTube, mapa,
  Spotify), redes sem embed, og:image JPG ≤ 200 KB, nenhum rastreador.
- Matriz de dispositivos ampliada (Android, iPhone, iPad, ultra até 3840) + checagem em aparelhos reais.
- Redes: principais Instagram, TikTok, YouTube; secundárias Spotify, Facebook, Threads (ajustável).

**Contratos públicos**: URLs (`/`, `/about/`, `/missions/`, `/gallery/`, `/support/`, `/privacy/`), metadados OG por
página, JSON-LD (Organization com `sameAs`, WebSite, Event só com data, FAQPage, VideoObject, BreadcrumbList),
`robots.txt` com política para robôs de IA, `sitemap.xml`.

**Portões**: G1 (aprovação do protótipo da Home, T03) · G2 (ok do Cassio e do Lucas + pendências PC-01..24 resolvidas).

**Tarefas**: 28 (T01–T28, T27 condicional) — protótipo aprovado em 22/12/2026 (G1): 7 páginas, fotos do Drive só locais (PC-24), logo provisório, efeitos e modo `?apresentacao`; revisão + QA, 2 rodadas de correção; 888 testes, e2e (445) e matriz visual (280) verdes. Falta: G2 (pendências PC-xx e ok do Lucas), T23 (Lighthouse CI), T24 (repositório público, Pages e aparelhos reais).

Detalhes: [spec.md](spec.md) · [plan.md](plan.md) · [tasks.md](tasks.md)
