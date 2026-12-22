# ADR-0001: Site estático multipágina, sem build no deploy, com fonte única sincronizada e GitHub Pages

- **Status**: Proposto
- **Data**: 2026-12-22
- **Decisores**: Cassio (responsável técnico); a confirmar com o Lucas (hospedagem e domínio, P1/P2)
- **Artigos da Constituição relacionados**: Art. II.1, II.4, III.6, IV.4, V.1

## Contexto

A Missão Holy Place precisa de um site de evento rápido no celular, encontrável no Google e nas buscas por IA e com prévia
correta no WhatsApp. Robôs de prévia e muitos crawlers de IA não executam JavaScript, então o conteúdo essencial precisa
estar no HTML estático. O conteúdo muda poucas vezes por ano (próxima edição, agenda, PIX) e será mantido por
desenvolvedor via PR (P5). Cabeçalho, rodapé, redes sociais (seis canais), NAP e JSON-LD da organização se repetem em
todas as páginas. O Workspace já tem sites estáticos (Site-Principal, Site-Menu) com HTML/CSS/JS, Vitest, CI no GitHub e
GitHub Pages.

## Decisão

1. **Multipágina**: Home do evento (página longa com âncoras para as seções do evento) + `/about/`, `/missions/`,
   `/gallery/`, `/support/`, `/privacy/` e `404.html`. Cada página tem title, description, canonical, Open Graph e JSON-LD
   próprios.
2. **Sem framework e sem etapa de build no deploy**: HTML/CSS/JS + Bootstrap 5.3.x (CDN, versão fixa, SRI). O que está no
   repositório é o que é publicado.
3. **Fonte única sincronizada**: `data/site.json` e `data/edition.json` + `partials/*.html` aplicados ao HTML por
   `scripts/sync-shared.mjs` (regiões marcadas por comentários), rodado pelo desenvolvedor e verificado por teste
   (`--check`). Só tarefas autorizadas alteram partials compartilhados (regra de concorrência do plano).
4. **Hospedagem GitHub Pages** com deploy por GitHub Actions (só os arquivos públicos), HTTPS obrigatório e domínio próprio
   quando existir.

## Alternativas consideradas

| Alternativa | Prós | Contras | Motivo da rejeição |
|---|---|---|---|
| Página única com âncoras | Simples; navegação rápida | Um só title/description/OG; pior para SEO e para compartilhar seções (Missões, Apoie) | SEO e prévias por página são requisitos |
| Conteúdo renderizado por JS a partir de JSON | Edição em um lugar | Robôs de prévia e de IA não veem o conteúdo | Viola RNF-04/05/06 |
| Gerador de site (Eleventy, Astro) | Includes e dados nativos | Dependência e etapa de build a mais para pouco conteúdo repetido | YAGNI; script de ~200 linhas resolve |
| Duplicar cabeçalho/rodapé à mão em cada página | Zero ferramenta | Seis redes, NAP e heads divergem com o tempo | DRY de conceito; risco de dado inconsistente |
| CMS (headless ou Decap) | Lucas editaria sozinho | Conta, autenticação, manutenção | Só se P5 exigir; vira novo ADR |
| Cloudflare Pages | Cabeçalhos HTTP próprios (`_headers`) | Mais uma conta/plataforma | Alternativa válida se P1 preferir; GitHub Pages é o padrão do Workspace |

## Consequências

- **Positivas**: conteúdo completo sem JS para crawlers, IA e WhatsApp; hospedagem gratuita; padrão já conhecido; dados
  compartilhados coerentes por teste.
- **Negativas / riscos**: GitHub Pages não permite cabeçalhos HTTP próprios (CSP só por `meta`, sem `frame-ancestors` nem
  HSTS configurável), risco aceito por ser site sem ações sensíveis; o mantenedor precisa rodar `npm run sync` (o CI
  barra se esquecer); mudança em partial compartilhado reescreve todas as páginas.
- **Ações decorrentes**: tarefas T01, T04, T12 e T24 do `docs/specs/001-site-institucional/tasks.md`; revisar este ADR se
  P1 escolher Cloudflare Pages ou se P5 exigir CMS.
