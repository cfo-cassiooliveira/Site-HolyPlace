# Site-HolyPlace

Herda a Constituição (`C:\Workspace\CLAUDE.md`) e o steering (`frontend.md`, `testing-quality.md`, `security.md`).
Este arquivo pode restringir, nunca relaxar.

## Produto

- **Propósito**: site do evento anual e da Missão Católica Holy Place (Batatais-SP), com o evento no centro e as redes
  oficiais em destaque; publicado no GitHub Pages (repositório público `cfo-cassiooliveira/Site-HolyPlace`).
- **Usuários**: jovem católico ou afastado da fé (15-29, no celular, vindo do Instagram ou WhatsApp); famílias; paróquias
  que querem receber uma missão; apoiadores; quem pergunta a uma IA; pessoas com deficiência.
- **Fora de escopo**: login, formulários, cookies, analytics, CMS e qualquer coleta de dados pessoais.
- **Requisitos não funcionais**: WCAG 2.2 AA, mobile primeiro, Lighthouse mobile >= 90, SEO e prévia de compartilhamento
  por página, sem rastreadores (LGPD).

## Stack

HTML, CSS e JavaScript sem framework; Bootstrap 5.3.x (CDN com SRI, versão fixa); Vitest + jsdom; Playwright
(Chromium e WebKit) + axe; html-validate e Stylelint; Lighthouse CI. SonarQube local: projeto `site-holyplace`.

## Estrutura

```
index.html  about/ missions/ gallery/ support/ privacy/  404.html
css/ (tokens.css único com hex, base.css, components/, pages/)   js/ (main.js, modules/)
data/ partials/ scripts/ og-templates/ images/ fonts/ favicons/
tests/unit  tests/e2e  tests/visual     server.js (só desenvolvimento)
docs/ (INDEX, ADRs, spec 001)
```

## Comandos

```bash
npm ci --silent --no-audit --no-fund && npm test      # html-validate + Stylelint + Vitest
npm start                                             # http://localhost:8000
npm run test:coverage && ../sonarqube/scripts/scan.sh .
npm run test:e2e                                      # jornadas + axe (4 projetos funcionais e no-js)
npm run test:visual                                   # matriz RNF-02 (projetos matrix-*)
npm run sync -- --check                               # HTML igual à fonte única
npm run check:release                                 # bloqueia data-pending, .invalid, TODO/lorem, link quebrado
npx playwright install chromium webkit                # navegadores do E2E (uma vez por máquina)
```

## Regras do projeto

- **Matriz de dispositivos (RNF-02)** e varredura 320 a 3840 sem scroll horizontal; ver `playwright.config.mjs`.
- **Conteúdo provisório**: o que não foi confirmado leva `data-pending="PC-xx"`; URLs absolutas usam o host
  `holyplace.pending.invalid` enquanto o domínio não existia; o domínio `holyplace.com.br` já está em uso (22/12/2026). O release só sai com `check:release` limpo.
- **Fonte única**: `data/*.json` + `partials/*.html` aplicados por `scripts/sync-shared.mjs`. Mudar partial compartilhado
  reescreve todas as páginas: só T12/T27 mexem neles; tarefas de página criam os próprios partials.
- **Arquivos de configuração** (`package.json`, lockfile, `playwright.config.mjs`, `vitest.config.mjs`) mudam só por
  decisão explícita.
- **Estilo**: sem `!important`, sem hex fora de `css/tokens.css`, classes em kebab-case/BEM, sem estilo inline (CSP).
- **CSP**: a meta das páginas e o cabeçalho do `server.js` são a mesma política (`plan.md` §9); mudar uma muda a outra.
- Código novo em `js/` e `scripts/` vem com testes em `tests/unit`; cobertura >= 80%.

## Fluxo

`master` é produção (publicada pelo Pages); o desenvolvimento ocorre em `DEV-NNN` e entra por PR com o CI verde.
Antes do merge na `master`: spec 001, T24 (checklist em aparelhos reais).

## Documentação (ADR-0005 do Workspace)

No repositório só o essencial: README, este arquivo, ADRs, `docs/INDEX.md`, `summary.md` das specs e a spec em andamento.
O detalhe vai para a página do projeto no Notion (skill `notion-docs`).
