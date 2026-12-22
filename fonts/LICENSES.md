# Licenças das fontes

Fontes self-hosted, subset latino, formato woff2, com `font-display: swap`. Ambas sob a
SIL Open Font License 1.1 (OFL-1.1), que permite uso, incorporação e redistribuição,
inclusive em sites comerciais. Os arquivos foram obtidos dos pacotes `@fontsource`
(que redistribuem as fontes do Google Fonts) em 22/12/2026.

| Arquivo | Família | Uso | Origem | Versão | Licença | Tamanho |
|---|---|---|---|---|---|---|
| `plus-jakarta-sans-latin-var.woff2` | Plus Jakarta Sans (variável, pesos 200–800) | Corpo, chamadas em caixa alta e títulos | `@fontsource-variable/plus-jakarta-sans` (arquivo `latin-wght-normal.woff2`), The Plus Jakarta Sans Project Authors (Tokotype) | 5.3.1 | OFL-1.1 | ~27 KB |
| `kaushan-script-latin-400.woff2` | Kaushan Script (peso 400) | Títulos afetivos em script (tamanho mínimo 32 px) | `@fontsource/kaushan-script` (arquivo `latin-400-normal.woff2`), Pablo Impallari e Igino Marini (2011) | 5.3.1 | OFL-1.1 | ~34 KB |

Texto da licença: https://openfontlicense.org/open-font-license-official-text/

## Notas

- Total: ~62 KB. Só o título do hero (Kaushan Script) deve ser pré-carregado (`plan.md` §5).
- Os dois arquivos cobrem o latim com acentos do português. Outros alfabetos caem na fonte do sistema.
- Para trocar uma fonte: substitua o arquivo, atualize este quadro, o `@font-face` em `css/base.css` e rode o teste de tokens.
- A script é provisória até o logo vetorial chegar (PC-01); o nome da marca no logo é imagem, não esta fonte.
- Texto completo da licença e aviso de copyright de cada família: `OFL-plus-jakarta-sans.txt` e `OFL-kaushan-script.txt` (copiados do `LICENSE` dos pacotes @fontsource 5.3.1). Devem acompanhar a redistribuição das fontes.
- A Kaushan Script tem Reserved Font Name; o subset latino em woff2 é só conversão/recorte de glifos sem renomear a família, prática comum de redistribuição web. Não renomeie nem altere os desenhos.
- Os fallbacks "... Fallback" de `css/base.css` usam fontes do sistema (`local()`), não redistribuem arquivo.
