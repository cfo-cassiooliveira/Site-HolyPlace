# ADR-0002: Mídia no repositório, fachadas para terceiros, prévias OG em JPG e nenhum rastreador

- **Status**: Proposto
- **Data**: 2026-12-22
- **Decisores**: Cassio (responsável técnico)
- **Artigos da Constituição relacionados**: Art. II.1, IV.1, IV.6, IV.7, VII.1

## Contexto

O site é visual (fotos do evento, line-up, vídeos, músicas, redes sociais) e precisa de LCP ≤ 2,5 s em 4G, Lighthouse
≥ 90 e conformidade com a LGPD, incluindo fotos de crianças do Espaço Kids. As fotos estão em pastas do Google Drive; os
vídeos no YouTube; as músicas no Spotify; as redes são Instagram, TikTok, YouTube, Spotify, Facebook e Threads. Embeds
oficiais dessas plataformas carregam scripts pesados e rastreadores antes de qualquer ação do usuário.

## Decisão

1. **Imagens no repositório**, otimizadas por `scripts/optimize-images.mjs` (sharp): AVIF/WebP/JPG em larguras definidas
   (até 3840 px só para imagens de largura total), metadados EXIF/GPS removidos, `width`/`height` declarados. O Google
   Drive é só a fonte dos originais, que ficam fora do git, e só entram fotos triadas (crianças apenas com autorização).
2. **Fachadas**: YouTube (`youtube-nocookie.com`), mapa (OpenStreetMap) e player do Spotify só carregam após o toque, por
   um módulo com allowlist de provedores; miniaturas e capas ficam no repositório.
3. **Redes sem embed**: Instagram, TikTok, Facebook e Threads entram como links e prévias curadas (imagens otimizadas com
   link para o post/vídeo). Feed automático fica para o futuro (exige token, revisão de app e avaliação de LGPD).
4. **Prévias de compartilhamento** em JPG 1200×630 ≤ 200 KB, geradas a partir de um template HTML versionado; versão no
   nome do arquivo a cada mudança de arte.
5. **Nenhum rastreador**: sem cookies, analytics, pixels ou widgets carregados de início. Fontes self-hosted (OFL). O
   único terceiro carregado de início é o Bootstrap via jsDelivr, com versão fixa e SRI.

## Alternativas consideradas

| Alternativa | Prós | Contras | Motivo da rejeição |
|---|---|---|---|
| Servir fotos direto do Google Drive | Sem trabalho de exportação | Lento, sem formatos modernos, links instáveis, depende de compartilhamento público | Performance e controle |
| Serviço de imagens (CDN de imagem) | Redimensiona sob demanda | Conta e custo; terceiro a mais | YAGNI para o volume esperado |
| Embeds oficiais (iframe direto / widget do Instagram) | Conteúdo sempre atual | Peso, rastreamento antes do consentimento, CLS | Viola RNF-01 e RN-08 |
| og:image em WebP/AVIF | Arquivo menor | Suporte irregular nos apps de mensagem | Prévia do WhatsApp é crítica |
| Google Fonts por CDN | Sem hospedar arquivos | Envia IP do visitante a terceiro; requisição extra | LGPD e performance |

## Consequências

- **Positivas**: páginas leves, nenhuma requisição a redes sociais sem ação do usuário, controle sobre o que é publicado,
  prévias confiáveis.
- **Negativas / riscos**: repositório cresce com imagens (meta < 300 MB, curadoria); faixa do Instagram e pôsteres do
  TikTok exigem atualização manual; a CDN do Bootstrap é ponto de falha (mitigado por SRI e versão fixa).
- **Ações decorrentes**: tarefas T07, T10, T11, T16, T19 e T28 do `docs/specs/001-site-institucional/tasks.md`; a CSP
  lista só `youtube-nocookie.com`, `openstreetmap.org` e `open.spotify.com` em `frame-src` (VLibras só se P9 aprovar).
