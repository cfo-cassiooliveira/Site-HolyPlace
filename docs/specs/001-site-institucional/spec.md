# Spec 001 — Site do evento e da Missão Católica Holy Place

- **Status**: Rascunho (aguardando respostas às perguntas do `plan.md` §11 e aprovação do usuário)
- **Data**: 2026-12-22 · **Autor**: architect (equipe de agentes), a partir do briefing do Muse de 22/12/2026
- **Projeto**: Site-HolyPlace (site estático, fora da stack .NET; aplica os artigos pertinentes da Constituição)

## 1. Problema e objetivo

A Missão Católica Holy Place (Batatais-SP, fundada em 05/03/2022) só existe hoje nas redes: Instagram (@holyplacebatatais),
TikTok (@holyplacebatatais), YouTube (@MissaoHolyPlace), Spotify (artista "Holy Place Batatais"), uma página no
Facebook e o Threads (@holyplacebatatais). Quem recebe um link no WhatsApp ou vê um story não tem um lugar único e compartilhável que
diga, em segundos, **o que é o Holy Place, quando é a próxima edição e como participar**. Também não há onde contar a
história da missão, mostrar as edições anteriores, explicar como apoiar nem ser encontrado no Google e nas buscas por IA.

**Objetivo**: um site **de evento**, moderno, acessível e rápido no celular, cujo centro é o evento anual Holy Place, com
público principal **jovem** (15 a 29 anos), espaço secundário para famílias, as páginas institucionais (história, missões,
galeria, apoio) e as **redes sociais oficiais em destaque**. O link precisa "vender" o evento já na prévia do WhatsApp.

**Métricas de sucesso (verificáveis)**
- Em 360×740, sem rolar: nome do evento, data ou estado "em breve" e CTA principal visíveis.
- Lighthouse mobile e desktop ≥ 90 nas 4 categorias em todas as páginas (bloqueante); metas: Accessibility = 100,
  SEO = 100, Performance ≥ 95 na Home. LCP ≤ 2,5 s no perfil mobile (4G lento simulado), CLS ≤ 0,1, INP ≤ 200 ms.
- Link colado no WhatsApp (Android e iPhone), no Instagram (DM) e no Telegram mostra imagem, título e descrição corretos.
- Toda ação principal (inscrição, salvar a data, compartilhar, seguir, falar no WhatsApp, entrar no grupo) a um toque.
- Zero defeito visual na matriz de dispositivos (RNF-02) e na varredura 320→3840 px; axe-core sem violações sérias.
- Com JavaScript desligado (curl), toda página devolve o conteúdo principal, os metadados e o JSON-LD.

## 2. Usuários (personas) e permissões

Site público, sem login, sem área administrativa e sem coleta de dados pessoais.

| Persona | Prioridade | O que busca | Como chega |
|---|---|---|---|
| **Jovem católico (15–29) ou afastado da fé** | **Principal** | Decidir em segundos se o evento "é para ele": data, atrações, clima, gratuito, pode ir sozinho, camping; seguir nas redes | Celular, link do Instagram (bio/story) ou do WhatsApp |
| Família com crianças | Secundária (seção própria, sem dominar a Home) | Espaço Kids, Holyzinho, alimentação, como chegar | Celular, indicação |
| Paróquia que quer receber uma missão | Secundária | O que são as missões e como falar com a equipe | Google, celular ou desktop |
| Apoiador / doador | Secundária | PIX, loja de camisetas, voluntariado | Link da missão |
| Quem pergunta a uma IA ("o que é o Holy Place de Batatais?") | Secundária | Resposta factual citando o site | ChatGPT, Gemini/AI Overviews, Perplexity, Claude, Copilot |
| Pessoa com deficiência (leitor de tela, teclado, baixa visão) | Transversal | Tudo acima, com a mesma autonomia | Qualquer dispositivo |

| Perfil | Permissões |
|---|---|
| Visitante | Ler as páginas, baixar o `.ics`, compartilhar, abrir links externos |
| Mantenedor do conteúdo | Edita por pull request no repositório (quem será: pergunta P5) |

## 3. Histórias de usuário e critérios de aceite

### US-01 — Ver a próxima edição em segundos
**Como** jovem vindo do Instagram, **quero** ver logo de cara quando e onde é o próximo Holy Place, **para** decidir se vou.

```gherkin
Cenário: edição com data definida
  Dado que a 6ª edição tem data e local publicados
  Quando abro a Home num celular de 360×740
  Então vejo, sem rolar, "Vem pro Holy Place", a data por extenso, a cidade e o botão "Quero participar"
  E vejo a contagem regressiva em dias, horas e minutos

Cenário: edição ainda sem data
  Dado que a 6ª edição não tem data definida
  Quando abro a Home
  Então vejo "6º Holy Place: em breve" e o botão "Seguir no Instagram para saber primeiro"
  E não vejo contagem regressiva, inscrição nem "Salvar a data"

Cenário: evento acontecendo
  Dado que agora está entre o início e o fim da edição
  Então vejo "Está rolando agora!" e o link para a transmissão no YouTube

Cenário: edição encerrada
  Dado que a edição terminou e a próxima não foi anunciada
  Então vejo "Obrigado por viver o Holy Place com a gente!", o link "Ver como foi" e o estado "em breve" da próxima

Cenário: sem JavaScript
  Dado que o JavaScript está desligado
  Então vejo a data e o local em texto e o botão de inscrição, sem contagem regressiva
```

### US-02 — Inscrever-se e reservar o camping
```gherkin
Cenário: inscrição aberta
  Dado que a edição tem link oficial de inscrição
  Quando toco em "Quero participar"
  Então o canal oficial abre em nova aba, com rel="noopener"

Cenário: inscrição ainda não aberta
  Dado que a edição tem data e não tem link de inscrição
  Então o botão principal é "Avise-me pelo Instagram" e leio "Inscrições abrem em breve"
```

### US-03 — Salvar a data na agenda
```gherkin
Cenário: baixar o evento
  Dado que a edição tem data definida
  Quando toco em "Salvar a data"
  Então baixo "holy-place-6.ics" com título, início e fim em UTC, local e link do site
  E vejo "Pronto! Abra o arquivo para adicionar à sua agenda."

Cenário: sem data
  Então o botão "Salvar a data" não aparece
```

### US-04 — Chamar os amigos
```gherkin
Cenário: compartilhamento nativo
  Dado que o navegador suporta a Web Share API
  Quando toco em "Chamar os amigos"
  Então abre a folha de compartilhamento do sistema com título, texto e link

Cenário: sem compartilhamento nativo
  Então vejo "Enviar no WhatsApp", "Copiar link" e os atalhos para seguir nas redes oficiais

Cenário: copiar link
  Quando toco em "Copiar link"
  Então vejo "Link copiado! Cola no seu story ou no grupo."

Cenário: área de transferência indisponível
  Então vejo o link selecionado num campo de texto com "Segure para copiar"
```

### US-05 — Prévia caprichada no WhatsApp e nas redes
**Como** membro da equipe que divulga, **quero** que o link mostre uma prévia bonita e certa, **para** convidar mais gente.

```gherkin
Cenário: colar o link da Home no WhatsApp
  Quando colo o link da Home numa conversa do WhatsApp (Android ou iPhone)
  Então a prévia mostra a arte do evento, o título e a descrição curta com chamada
  E a arte mostra "Holy Place · Batatais-SP" e a data da próxima edição ou "em breve", legíveis mesmo em miniatura

Cenário: página interna
  Quando colo o link de "Missões" ou "Apoie"
  Então a prévia mostra a arte, o título e a descrição daquela página, não os da Home

Cenário: arte atualizada
  Dado que a arte da prévia mudou
  Então a nova imagem tem nome de arquivo novo e a prévia renovada aparece após a atualização no Sharing Debugger
```

### US-06 — "Primeira vez no Holy Place?"
```gherkin
Cenário: quem nunca foi ou está afastado
  Quando chego à seção "Primeira vez no Holy Place?"
  Então leio em blocos curtos o que esperar, se é gratuito (conforme confirmado para a edição), que posso ir sozinho e como funciona o camping
  E tenho os botões "Quero participar" e "Tirar dúvida no WhatsApp"
```

### US-07 — Atrações e programação
```gherkin
Cenário: line-up anunciado
  Então vejo cards verticais (formato story) com foto e nome de cada atração

Cenário: line-up não anunciado
  Então vejo "Atrações em breve. Fica de olho no Instagram!" e "Quem já passou por aqui" com atrações de edições anteriores

Cenário: programação por dia
  Quando escolho um dia
  Então vejo os horários daquele dia, por toque ou teclado (setas, Home/End), no padrão de abas do WAI-ARIA

Cenário: programação não publicada
  Então vejo "Programação em breve"
```

### US-08 — Chegar ao local
```gherkin
Cenário: mapa sob demanda
  Quando toco em "Ver no mapa"
  Então o mapa interativo carrega só depois do toque, e antes disso nenhuma requisição vai ao provedor do mapa

Cenário: rota
  Quando toco em "Abrir no Google Maps" ou "Abrir no Waze"
  Então o app/site abre com o endereço do local

Cenário: mapa fora do ar
  Então vejo "Não deu para carregar o mapa agora." e os links de rota continuam funcionando
```

### US-09 — FAQ (camping, Espaço Kids, alimentação, como chegar)
```gherkin
Cenário: abrir uma pergunta
  Quando toco ou aperto Enter numa pergunta
  Então a resposta se expande e o estado expandido/recolhido é anunciado pelo leitor de tela
  E a primeira frase da resposta responde diretamente à pergunta
```

### US-10 — Edições anteriores e prova social
```gherkin
Cenário: histórico
  Então vejo as 5 edições (2022 a 2026) com os números de impacto confirmados pela missão, e número sem confirmação não aparece

Cenário: depoimentos sem conteúdo aprovado
  Então a seção de depoimentos não aparece
```

### US-11 — Seguir o Holy Place nas redes (destaque)
**Como** jovem, **quero** seguir o Holy Place nas redes com um toque de qualquer página, **para** não perder as novidades.

```gherkin
Cenário: seção "Vem com a gente nas redes" na Home
  Quando chego à seção de redes da Home
  Então vejo cards grandes do Instagram, do TikTok e do YouTube, nessa ordem, com o nome do perfil, uma chamada e o botão "Seguir no Instagram", "Seguir no TikTok" ou "Inscrever-se no YouTube"
  E vejo, com menos peso, Spotify, Facebook e Threads (cards menores ou linha de ícones com nome) com "Ouvir no Spotify", "Seguir no Facebook" e "Seguir no Threads"
  E vejo a faixa de posts selecionados do Instagram como imagens leves, cada uma com link para o post
  E vejo vídeos selecionados do TikTok como pôsteres verticais 9:16 (formato story), cada um com link para o vídeo
  E nenhum embed ou script do Instagram, do TikTok, do Spotify ou do Facebook foi carregado
  E nenhum número de seguidores ou ouvintes aparece sem confirmação da missão, e ouvintes mensais do Spotify nunca aparecem

Cenário: redes no cabeçalho e no menu
  Quando estou no desktop
  Então vejo no cabeçalho só os ícones das redes principais (Instagram, TikTok, YouTube)
  Quando abro o menu no celular
  Então vejo as redes principais dentro do menu, com alvos de toque de pelo menos 44 px
  E o rodapé de toda página lista as seis redes oficiais e os contatos

Cenário: link de rede acessível
  Quando um leitor de tela chega ao ícone do Instagram
  Então ouve "Instagram do Holy Place (abre em nova aba)"
  E o link usa a URL https oficial, que abre o app quando instalado

Cenário: WhatsApp flutuante no celular
  Dado que estou no celular e já rolei além do hero
  Então vejo um botão discreto "Falar no WhatsApp" no canto inferior, acima da área segura
  E ele não cobre o CTA principal, o conteúdo final da página nem o menu aberto

Cenário: inscrição no YouTube junto dos vídeos
  Quando vejo a seção de vídeos
  Então tenho o botão "Inscrever-se no canal"

Cenário: rede ainda não confirmada
  Dado que uma rede não está confirmada pela missão
  Então ela não aparece em lugar nenhum do site
```

### US-21 — Ouvir o Holy Place
```gherkin
Cenário: seção de música
  Quando chego a "Ouça o Holy Place" na Home
  Então vejo as capas dos singles publicados ("Tema", 2022, com Wellington Almeida; "Porque Ele Vive", 2024) e o botão "Ouvir no Spotify"
  E nenhuma requisição foi feita ao Spotify

Cenário: tocar pelo player
  Quando ativo "Tocar aqui" num single, por toque, clique ou teclado
  Então o player oficial do Spotify carrega só nesse momento, com título acessível ("Player do Spotify: <nome do single>")

Cenário: player bloqueado
  Então vejo "Não deu para carregar o player aqui." e o link "Ouvir no Spotify"
```

### US-12 — Vídeos sem pesar a página
```gherkin
Cenário: fachada do YouTube
  Quando a página carrega
  Então nenhuma requisição vai ao YouTube
  Quando ativo "Assistir" por toque, clique ou teclado
  Então o player carrega de www.youtube-nocookie.com, recebe o foco e começa a tocar

Cenário: player bloqueado
  Então vejo "Não deu para carregar o vídeo aqui." e o link "Assistir no YouTube"
```

### US-13 — Galeria
```gherkin
Cenário: abrir foto
  Quando ativo uma foto
  Então ela abre ampliada num diálogo com legenda e botões "Anterior", "Próxima" e "Fechar"
  E Esc fecha, as setas navegam, o foco fica preso no diálogo e volta para a foto de origem ao fechar

Cenário: foto não carrega
  Então o espaço mantém o tamanho (sem pular o layout) e o texto alternativo fica visível
```

### US-14 — Missões, agenda e grupos
```gherkin
Cenário: agenda
  Então vejo as próximas missões em ordem de data, e as que já passaram não aparecem

Cenário: agenda vazia
  Então vejo "Nenhuma missão marcada agora. Segue a gente no Instagram para saber das próximas."

Cenário: Grupo de Sábado
  Quando toco em "Quero participar do Grupo de Sábado"
  Então abre o canal oficial definido pela missão
```

### US-15 — Apoiar a missão
```gherkin
Cenário: copiar a chave PIX
  Dado que a chave PIX oficial foi publicada
  Quando toco em "Copiar chave PIX"
  Então vejo "Chave PIX copiada. Deus abençoe sua oferta!"

Cenário: PIX não confirmado
  Então nenhuma chave é exibida e vejo "Em breve, os canais oficiais de doação" e "Falar no WhatsApp"
```

### US-16 — História e credibilidade
```gherkin
Cenário: nossa história
  Quando abro "Quem somos"
  Então leio, já no primeiro parágrafo, o que é a missão, onde atua e desde quando
  E encontro a origem em 2022, o casal fundador (Amanda e Lucas), a linha do tempo das 5 edições e a ligação com a Igreja local (arquidiocese, Dom Moacir)
```

### US-17 — Encontrar o Holy Place por busca e por IA
```gherkin
Cenário: robô sem JavaScript
  Quando um robô faz uma requisição simples (curl) a qualquer página
  Então recebe 200, o conteúdo principal em HTML, title, description, canonical, Open Graph e JSON-LD

Cenário: resposta citável
  Quando uma IA lê a Home ou "Quem somos"
  Então encontra no começo das seções respostas diretas: o que é, quando, onde, quanto custa, quem pode ir
  E os mesmos fatos (datas, números, contato, redes) são idênticos em todas as páginas

Cenário: dados estruturados
  Então cada página passa no validator.schema.org e no Rich Results Test sem erros
  E não existe JSON-LD Event da 6ª edição enquanto a data não estiver confirmada
  E o sameAs da organização lista exatamente as redes oficiais do site
```

### US-18 — Acessibilidade de ponta a ponta
```gherkin
Cenário: só teclado
  Dado que navego só pelo teclado
  Então alcanço todo controle na ordem visual, com foco visível, usando "Pular para o conteúdo", sem armadilha de foco

Cenário: leitor de tela
  Dado que uso NVDA, VoiceOver ou TalkBack
  Então ouço landmarks, títulos em hierarquia, nomes de botões e o estado da próxima edição, e a contagem regressiva não é anunciada a cada segundo

Cenário: zoom e reflow
  Quando amplio o texto a 200% ou uso 320 px de largura
  Então nada é cortado nem exige rolagem horizontal

Cenário: movimento reduzido
  Dado que o sistema pede movimento reduzido
  Então as animações não essenciais e o vídeo de fundo ficam desligados
```

### US-19 — Privacidade e uso de imagem
```gherkin
Cenário: pedir remoção de foto
  Quando abro "Privacidade e uso de imagem"
  Então sei que o site não usa cookies nem rastreadores, que fotos são publicadas e como pedir remoção pelo e-mail oficial
```

### US-20 — Página inexistente
```gherkin
Cenário: link quebrado
  Então recebo status 404 com "Ops, essa página não existe." e os links "Ir para o início" e "Próximo Holy Place"
```

## 3b. Experiência do usuário

### Jornada principal (jovem vindo do Instagram)
1. Toca no link da bio, do story ou do WhatsApp (a prévia já mostrou a arte do evento).
2. A Home abre em tela cheia: "Vem pro Holy Place" + data/estado + cidade + "Quero participar" (1–3 s).
3. Rola: "Primeira vez?" → "Quem vem" → programação → local e FAQ → edições anteriores e prova social → redes.
4. Age com um toque: inscreve-se, salva a data, chama os amigos, segue no Instagram/YouTube ou fala no WhatsApp.

### Estrutura de navegação

| Página | URL | Conteúdo |
|---|---|---|
| Home (evento) | `/` | Hero e próxima edição, "Primeira vez?", line-up, programação, local e mapa, FAQ, famílias e Espaço Kids, edições anteriores com números, prova social (depoimentos, vídeos curtos), "Ouça o Holy Place" (singles no Spotify), "Vem com a gente nas redes" (cards por rede + faixa do Instagram), CTA final |
| Quem somos | `/about/` | O que é, origem (2022), casal fundador (Amanda e Lucas), linha do tempo, Igreja local, presença em TV/podcasts |
| Missões | `/missions/` | Missões em cidades/paróquias, agenda, Grupo de Sábado, adoração "Clamando pelo Impossível", bazares, ações solidárias, Parada de Natal |
| Galeria | `/gallery/` | Álbuns (edições e missões) e vídeos (transmissões, Programa Via Sacra) com "Inscrever-se no canal" |
| Apoie | `/support/` | PIX, loja, voluntariado |
| Privacidade | `/privacy/` | Sem cookies/rastreadores, uso de imagem, remoção |
| 404 | `/404.html` | Erro com caminhos de volta |

Redes oficiais (principais: Instagram, TikTok, YouTube; secundárias: Spotify, Facebook, Threads) e contato (WhatsApp, e-mail)
aparecem: principais no cabeçalho (desktop) e no menu (mobile); todas na
seção de redes da Home e no rodapé completo de todas as páginas; YouTube também junto dos vídeos e Spotify na seção de
música; atalhos no bloco de compartilhar do evento; WhatsApp no botão flutuante (mobile). Sem página de contato própria. Páginas internas com breadcrumb visível.
Navegação fixa que se compacta ao rolar; menu mobile operável com uma mão (posição definida no protótipo, T03).

### Telas e estados (site estático: "carregando" só nos componentes sob demanda)

| Componente | Carregando | Vazio | Erro (+ recuperação) | Sucesso |
|---|---|---|---|---|
| Hero / próxima edição | Conteúdo no HTML; sem JS mostra data em texto | "em breve" (sem data) | N/A | Contagem / "Está rolando agora!" / "Obrigado…" |
| Line-up | Fundo de cor com `aspect-ratio` reservado | "Atrações em breve…" + atrações anteriores | Foto falha: nome visível | Cards story |
| Programação | — | "Programação em breve" | — | Abas por dia |
| Mapa (fachada) | "Carregando mapa…" (anunciado) | Sem local: "Local em breve" | "Não deu para carregar o mapa agora." + rotas | Mapa |
| Vídeo (fachada) | "Carregando vídeo…" | Sem vídeos: seção oculta | "Não deu para carregar o vídeo aqui." + "Assistir no YouTube" | Player com foco |
| Galeria / lightbox | Espaço reservado | Álbum vazio não é publicado | `alt` visível, layout estável | Foto ampliada |
| Música (fachada do Spotify) | "Carregando player…" | Sem singles: seção oculta | "Não deu para carregar o player aqui." + "Ouvir no Spotify" | Player tocando |
| Redes (cards + faixa) | Fundo reservado nas prévias | Sem posts selecionados: só os cards das redes | Prévia falha: link do post continua | Cards e faixa |
| Agenda | — | "Nenhuma missão marcada agora…" | — | Lista por data |
| Compartilhar / copiar | — | — | Campo com link selecionado | "Link copiado!…" |
| Salvar a data | — | Botão oculto | "Não deu para salvar agora. Anota aí: <data>" | "Pronto! Abra o arquivo…" |
| Depoimentos | — | Seção oculta | — | Cards curtos |
| Apoie / PIX | — | "Em breve, os canais oficiais de doação" | Chave visível para cópia manual | "Chave PIX copiada…" |

### Microtextos (PT-BR, tom do Instagram, curtos; todos sujeitos à aprovação do Lucas)

| Elemento | Texto |
|---|---|
| Título do hero | "Vem pro Holy Place" (script) |
| Subtítulo | "Um Santo lugar!" (trocado pelo responsável em 26/12/2026) |
| CTA (inscrição aberta) | "Quero participar" |
| CTA (sem data/inscrição) | "Seguir no Instagram para saber primeiro" · "Avise-me pelo Instagram" |
| Selo sem data | "6º Holy Place: em breve" |
| Ações | "Salvar a data" · "Chamar os amigos" · "Enviar no WhatsApp" · "Copiar link" |
| Primeira vez | "Primeira vez no Holy Place?" · "Pode vir sozinho: aqui ninguém fica de fora." (confirmar) |
| Line-up | "Quem vem" · "Quem já passou por aqui" |
| Famílias | "Vai com a família? Tem Espaço Kids com o Holyzinho." |
| Redes | "Vem com a gente nas redes" · "Seguir no Instagram" · "Seguir no TikTok" · "Inscrever-se no YouTube" · "Ouvir no Spotify" · "Seguir no Facebook" · "Seguir no Threads" · "Inscrever-se no canal" |
| Música | "Ouça o Holy Place" · "Tocar aqui" · "Ouvir no Spotify" · "Tema" chamado de música-tema só após confirmação (PC-18) |
| Nome acessível dos links | "Instagram do Holy Place (abre em nova aba)" · "TikTok do Holy Place (abre em nova aba)" · "Canal do Holy Place no YouTube (abre em nova aba)" · "Holy Place no Spotify (abre em nova aba)" · "Facebook do Holy Place (abre em nova aba)" · "Threads do Holy Place (abre em nova aba)" · "Falar com o Holy Place no WhatsApp (abre em nova aba)" |
| Contato | "Falar no WhatsApp" · "Tirar dúvida no WhatsApp" · "Mandar um e-mail" |
| Assinatura | "Hey, Holy!" · "Juntos, somos mais fortes" |
| 404 | "Ops, essa página não existe." · "Ir para o início" |
| Acessibilidade | "Pular para o conteúdo" · "Abrir menu" / "Fechar menu" |

### Direção visual (detalhe no `plan.md` §5)
Moderno, energia de festival com reverência (adoração, missa), sem parecer infantil, template genérico ou "site de paróquia
antigo": tipografia grande e expressiva (script nos títulos afetivos, sans bold em caixa alta nas chamadas), seções escuras
(azul-marinho) alternadas com claras (off-white), gradientes sutis do azul-marinho ao laranja, fotos grandes de gente jovem
louvando com recortes e sobreposições, cards verticais formato story/reels, estética de rede social na seção de redes,
micro-interações e animações de entrada no scroll (CSS + IntersectionObserver, sem biblioteca pesada).
**O protótipo da Home (T03) é aprovado pelo usuário antes das demais telas (portão G1).**

### Usabilidade e acessibilidade
- Mobile-first; matriz ampliada (RNF-02). Teclado completo, "Pular para o conteúdo", foco visível com contraste ≥ 3:1.
- Componentes no padrão WAI-ARIA APG: abas (programação), diálogo (lightbox, menu mobile), disclosure (FAQ com
  `<details>`); carrossel, se houver, com pausa e botões.
- Nada só por hover; alvos ≥ 44×44 px (piso legal 24 px, WCAG 2.5.8); nada pisca mais de 3×/s.
- Ícones de rede em SVG inline com `aria-hidden="true"`; o nome acessível fica no link.
- Script manuscrita só em títulos grandes (≥ 32 px) e curtos; nunca em botão, corpo ou informação essencial.

### SEO e busca por IA
Conteúdo essencial no HTML estático; respostas diretas no começo das seções; FAQ em linguagem natural; title/description
únicos; canonical; breadcrumbs; Open Graph por página; JSON-LD (`plan.md` §7); `robots.txt` com política para robôs de IA;
`sitemap.xml`; 404 real.

### Métricas de UX
Sem rastreadores no site (RN-08): a missão acompanha inscrições no canal oficial, seguidores e alcance no Instagram,
Search Console e Bing Webmaster Tools.

## 4. Regras de negócio

| ID | Regra |
|---|---|
| RN-01 | O estado da próxima edição vem da fonte única de dados (`data/site.json`): `soon` (sem data), `scheduled` (data futura), `happening` (entre início e fim), `finished` (após o fim, até a próxima ser anunciada). |
| RN-02 | Contagem regressiva, "Salvar a data" e JSON-LD `Event` da próxima edição só existem com início e fim confirmados. Edições passadas podem ter `Event`. |
| RN-03 | Inscrição só aparece com link oficial publicado. |
| RN-04 | Nenhum dado da missão é inventado: item sem confirmação é marcado como conteúdo provisório (`data-pending="PC-xx"`), visível como tal na prévia de desenvolvimento. |
| RN-05 | Publicar (merge na `master`) exige zero `data-pending`, zero host `.invalid`, checklist de entrega completo e o ok explícito do Cassio e do Lucas. |
| RN-06 | Foto com criança identificável só com autorização documentada dos responsáveis (ECA art. 17; LGPD art. 14); nenhum nome ou legenda que identifique menores. |
| RN-07 | Depoimento só com autorização do autor; primeiro nome e cidade no máximo; menor de 18 só com autorização do responsável. |
| RN-08 | Sem cookies, analytics, pixels, embeds ou widgets de terceiros antes de uma ação do usuário (vídeo e mapa só após o toque). |
| RN-09 | Datas exibidas em `pt-BR` (fuso America/Sao_Paulo); datas do `.ics` em UTC. |
| RN-10 | Números de impacto e de seguidores só com fonte confirmada; seguidores arredondados ("+9 mil") e atualizados manualmente. Ouvintes mensais do Spotify nunca são exibidos. |
| RN-11 | Agenda: missões passadas somem com JS; sem JS, a lista publicada aparece inteira. |
| RN-12 | NAP (nome, cidade/endereço, telefone, e-mail) idêntico em todas as páginas, no rodapé e no JSON-LD. |
| RN-13 | Ao mudar uma arte de prévia (og:image), o arquivo ganha nome novo (versão no nome). |
| RN-14 | Redes e contatos vêm de uma fonte única (`data/site.json`); só redes **oficiais confirmadas** entram (hoje, em dois pesos ajustáveis: principais Instagram, TikTok, YouTube; secundárias Spotify, Facebook, Threads; contato: WhatsApp e e-mail). Perfis pessoais só com aprovação (PC-16). URLs limpas: proibidos parâmetros de rastreamento (`__cft__`, `__tn__`, `fbclid`, `utm_*`, `igsh`, `is_from_webapp`, `sender_device`, `si` e afins, e prefixo de idioma `intl-xx/`). O `sameAs` do JSON-LD usa exatamente essa lista. |

## 5. Requisitos não funcionais

**RNF-01 Performance** — LCP ≤ 2,5 s, CLS ≤ 0,1, INP ≤ 200 ms. Orçamento da Home (primeira carga no celular, sem vídeo):
≤ 600 KB transferidos; imagem do hero ≤ 180 KB no celular (AVIF/WebP); JS próprio ≤ 30 KB; no máximo 2 famílias de
fonte em `woff2` com `font-display: swap`. Vídeo de fundo só se existir corte leve (≤ 2 MB, sem áudio, `muted`,
`playsinline`, pôster como LCP), desligado com `prefers-reduced-motion` e `Save-Data`; nunca autoplay com som.

**RNF-02 Responsividade (amplia o `frontend.md` §3; o projeto restringe mais, nunca relaxa)** — matriz obrigatória de
verificação com screenshots guardados como evidência:

| Classe | Viewports (L×A) | Motor |
|---|---|---|
| Android | 360×800, 412×915 | Chromium |
| iPhone | 375×667 (SE), 390×844, 430×932 (Pro Max) | WebKit |
| Celular paisagem | 844×390 | Chromium e WebKit |
| iPad | 768×1024, 1024×768, 820×1180 (Air), 1024×1366 (Pro 12,9") | WebKit |
| Tablet Android | 800×1280 | Chromium |
| Desktop | 1366×768, 1440×900, 1920×1080 | Chromium |
| Ultra | 2560×1440, 3440×1440 (21:9), 3840×2160 (4K) | Chromium |
| Mínimo (reflow WCAG) | 320×640 | Chromium |
| Primeira dobra do jovem | 360×740: CTA e estado da edição visíveis sem rolar | Chromium |

Varredura de redimensionamento de **320 a 3840 px** (passos ≤ 100 px até 1920, ≤ 320 px depois e ±1 px em cada
breakpoint) sem scroll horizontal, sobreposição, texto cortado ou elemento fora da tela. Regras: mobile-first; `clamp()`
em tipografia e espaçamento; conteúdo com `max-width` centralizado em telas ultra, com hero e fundos em largura total e
imagem adequada (`<picture>`/`srcset` com variantes até 2560 e 3840 px, sem imagem gigante no celular); grids que
reorganizam colunas sem esticar cards; `viewport-fit=cover` + `env(safe-area-inset-*)`; `svh`/`dvh` no hero; nada
dependente de hover; alvos ≥ 44 px; campos (se houver) com fonte ≥ 16 px; menu mobile com uma mão; nenhum
`position: fixed` (incluindo o WhatsApp flutuante) cobrindo conteúdo, com teclado virtual aberto ou em paisagem com
390 px de altura. **Checagem manual obrigatória** num iPhone real (Safari) e num Android real (Chrome) antes da publicação.

**RNF-03 Acessibilidade** — WCAG 2.2 AA como piso; referência legal: Lei Brasileira de Inclusão (Lei 13.146/2015, art. 63).
Critérios verificáveis: axe-core sem violações sérias/críticas em todas as páginas e em toda a matriz; html-validate sem
erros; Lighthouse Accessibility = 100 (meta; < 100 só com justificativa aceita); contraste dos pares de tokens validado por
teste automatizado (o laranja da marca não é texto sobre branco: há variantes de texto e de fundo); texto a 200% e reflow
em 320 px sem perda; alvos ≥ 24 px (2.5.8) com meta de 44 px; `alt` descritivo em foto com conteúdo e `alt=""` em
decorativa; vídeos com legenda (as do YouTube revisadas ou fornecidas pela missão, PC-13); contagem regressiva sem anúncio
a cada segundo; `prefers-reduced-motion` respeitado. **Checagem manual** com NVDA (desktop), VoiceOver (iPhone) e TalkBack
(Android) no checklist de entrega.

> **Decisão do usuário (22/12/2026)**: o botão "Pausar animações" do rodapé foi removido e as animações ficam sempre ligadas, dentro da WCAG 2.2.2 sem botão: o letreiro pausa com mouse, foco, toque/clique e Enter/Espaço; o zoom das fotos é um movimento único de 5 s; demais animações decorativas terminam em até 5 s; `prefers-reduced-motion` continua desligando o movimento.

**RNF-04 SEO clássico** — conteúdo essencial no HTML estático (nada essencial gerado por JS); URLs limpas com barra final
coerente com o canonical (sem cadeia de redirects); `<title>` e description únicos; canonical absoluto; `sitemap.xml` com
`lastmod`; `robots.txt`; 404 útil com status 404; breadcrumbs visíveis + `BreadcrumbList`; links internos descritivos;
imagens com nome de arquivo descritivo e `width`/`height`; Core Web Vitals do RNF-01; Lighthouse SEO = 100 (meta).
SEO local: NAP idêntico (RN-12), `sameAs` com as redes oficiais (RN-14), Batatais-SP em title/description da Home e no
JSON-LD.

**RNF-05 Busca por IA (GEO/AEO)** — JSON-LD validado (validator.schema.org e Rich Results Test) conforme `plan.md` §7;
respostas diretas e factuais no começo das seções; FAQ em linguagem natural espelhada em `FAQPage`; fatos e números
consistentes em todo o site; `robots.txt` com política explícita para robôs de IA (busca/citação liberados; treinamento
conforme pergunta P8); `llms.txt` opcional (proposta, não padrão adotado pelos buscadores; não substitui HTML e JSON-LD).
Critério: com JS desligado, `curl` em cada página devolve conteúdo principal, metadados e JSON-LD.

**RNF-06 Prévia de compartilhamento (WhatsApp e redes)** — por página: `og:title`, `og:description` (1–2 linhas com
chamada), `og:url` canônica, `og:type`, `og:site_name`, `og:locale=pt_BR`, `og:image` absoluta em HTTPS,
`og:image:secure_url`, `og:image:type`, `og:image:width`, `og:image:height`, `og:image:alt` e
`twitter:card=summary_large_image`, tudo no HTML estático. Imagem 1200×630 em JPG, ≤ 200 KB (teto absoluto 300 KB), zona
segura central legível em recorte quadrado/miniatura, identidade azul-marinho/laranja. Página e imagem respondem 200 sem
redirect, com `Content-Type` correto, e os robôs de prévia (WhatsApp, facebookexternalhit) não são bloqueados. Favicon
completo (SVG/ICO/PNG), `apple-touch-icon` 180×180 e `site.webmanifest` com ícones 192/512 e `theme-color`.

**RNF-07 Segurança** — CSP restritiva sem `unsafe-inline`; SRI e versão fixa em todo recurso de CDN; sem segredos;
`rel="noopener"` em todo `target="_blank"`; gitleaks e Trivy no CI.

**RNF-08 LGPD** — sem coleta de dados pessoais (sem formulários, cookies, analytics, embeds de redes); contato só por
canais públicos; fotos e depoimentos conforme RN-06/RN-07; EXIF/GPS removidos das imagens; canal de remoção na página de
privacidade.

**RNF-09 Manutenção** — conteúdo editado por PR, sem etapa de build no deploy; dados compartilhados (organização, NAP,
redes, próxima edição) numa fonte única aplicada ao HTML por script de sincronização, com teste que falha se o HTML
divergir (ADR-0001).

**RNF-10 Disponibilidade** — hospedagem estática com HTTPS obrigatório (ADR-0001).

## 6. Fora de escopo

- Formulário de inscrição próprio, pagamento, loja com carrinho (só link externo).
- Login, área administrativa, CMS (reavaliar com ADR se o conteúdo passar a ser editado por não desenvolvedores; P5).
- Feed automático do Instagram/TikTok/YouTube (evolução futura: exige token da API da Meta/Google guardado fora do site, revisão
  de app e avaliação de LGPD; no MVP a faixa é curada à mão).
- Analytics, newsletter, push; outro idioma.
- Configuração de Google Business Profile, Search Console e Bing Webmaster Tools: feita pelo usuário/Lucas, com guia na T25.

## 7. Premissas e pendências de conteúdo

### Premissas (decididas e registradas)
- Multipágina estática (Home do evento + 5 páginas), sem framework e sem build no deploy (ADR-0001).
- URLs e nomes de arquivo em inglês (Art. I): `/about/`, `/missions/`, `/gallery/`, `/support/`, `/privacy/`.
- Hospedagem GitHub Pages com deploy por GitHub Actions (ADR-0001; depende de P1).
- Imagens otimizadas no repositório; Google Drive só como fonte dos originais (ADR-0002).
- Redes no MVP: Instagram (https://www.instagram.com/holyplacebatatais), TikTok (https://www.tiktok.com/@holyplacebatatais),
  YouTube (https://www.youtube.com/@MissaoHolyPlace), Spotify (https://open.spotify.com/artist/6eKScdM7He66XTL9hub9oT),
  Facebook (https://www.facebook.com/profile.php?id=100083137080781) e Threads (https://www.threads.com/@holyplacebatatais);
  TikTok, Spotify, Facebook e Threads confirmados pelo usuário em 22/12/2026. Principais (cards grandes, cabeçalho e menu):
  Instagram, TikTok, YouTube; secundárias (cards menores, rodapé): Spotify, Facebook, Threads. Pesos e ordem (público jovem primeiro; ordem ajustável em `data/site.json`); contato: WhatsApp e e-mail públicos.
- Sem analytics no lançamento; Search Console e Bing Webmaster Tools para SEO.
- Desenvolvimento na branch `DEV-001`; nada vai para a `master` antes do ok do Cassio e do Lucas (RN-05).

### Texto oficial "Sobre a missão" (fornecido pelo usuário em 22/12/2026)

Base da página `/about/`, do resumo da Home e da descrição do JSON-LD (Organization). Corrige o briefing: a missão tem
**fundação do casal** Amanda e Lucas, não só do Lucas. Reproduzir sem alterar o sentido; o site pode dividir o texto em
blocos e destacar as citações bíblicas.

> Holy Place surgiu por inspiração divina no dia 05 de marco de 2022. É uma manifestação de unidade em nossa igreja e
> também um evento celebrativo dedicado ao resgate dos filhos de Deus que, ao longo do tempo, se dispersaram do caminho
> do Reino. Acreditamos que temos um pastor que deixa as 99 ovelhas e vai em busca daquela que se perdeu (Lucas 15:4).
> Além disso, buscamos evangelizar através da pregação da Palavra e da música, reavivando nosso chamado, fé e intimidade
> com o Pai.
>
> O nome da missão e evento foi escolhido, porque temos a certeza que a presença de Deus (Mt.18-20, onde dois ou mais
> estiverem reunidos em meu nome, ali eu estou no meio deles) torna SANTO todo e qualquer LUGAR!
>
> A missão tem como fundador o casal: Amanda Louise Canavez Menegolo e Lucas Boldrin Menegolo, membros ativos da Igreja
> Católica da Cidade de Batatais-SP.

Ajustes de forma propostos, que só entram com o ok do usuário/Lucas (PC-19): "março" com acento; citações no padrão
católico brasileiro, "Lc 15,4" e "Mt 18,20" (o texto traz "Mt.18-20", mas a frase citada é o versículo 20);
"como fundadores o casal" (concordância).

### Conteúdo do site antigo (confirmado pelo usuário em 26/12/2026)

- **Capela** (em `/missions/#capela`): sede da missão, na Capela da Santa Casa de Misericórdia e Asilo dos Pobres de
  Batatais, confiada pelo Padre Pedro, pároco do Santuário Bom Jesus da Cana Verde, com os administradores do hospital.
  Visita e atendimento espiritual de segunda a sexta, 13h às 17h; Santíssimo exposto às quintas; vigília na última
  sexta-feira do mês, das 23h59 até cerca de 6h ou 7h. **Não publicar** a frase sobre vínculo com paróquias.
- **Doce caseiro** (em `/support/#doce-caseiro`): ideia da Neusa, mãe da Amanda; vendas nas ruas duas vezes ao mês.
- Autorizado citar a Neusa e o Padre Pedro.
- **Rodapé**: links da Arquidiocese de Ribeirão Preto e do Vaticano em "Nossa Igreja", acima de "Contato", fora do `sameAs` (não são perfis da missão).

### Na mídia (fontes enviadas pelo usuário)

| Data | Veículo | Programa | Link | Uso no site |
|---|---|---|---|---|
| 08/01/2026 | Rede Vida | "Acredite" (apresentação do professor Felipe, filho do Dunga), ao vivo, ~60 min, com Lucas Menegolo como convidado | https://www.youtube.com/watch?v=eq4Hb35CUyk | Bloco "Na mídia" em `/about/` (fachada leve do YouTube), prova de credibilidade para busca por IA (`subjectOf`/`VideoObject`) |

A descrição do vídeo apresenta a missão com a frase **"Somos Igreja aonde a fé encontra a juventude e transforma
vidas"**. Candidata a slogan do site, desde que confirmada como frase da missão e não do programa (PC-20).

**O que a entrevista acrescenta** (transcrição local em 22/12/2026 com `workspace-mcps/transcribe`; fala do Lucas e do
apresentador; decisões do Cassio em 22/12/2026 marcadas abaixo):

- **Origem**: chamado sentido na ceia de Natal de 2021 e na virada para 2022; a inspiração se firma em março de 2022
  (coerente com o texto oficial, 05/03/2022). O apresentador diz "começou em 2021": vale o texto oficial.
- **Nome**: Holy Place = "lugar sagrado, santo lugar". **Patrono**: São José, **confirmado: deve ser citado** no site
  (Quem somos e JSON-LD da organização).
- **Igreja**: Arquidiocese de Ribeirão Preto; o arcebispo Dom Moacir deu apoio e bênção desde o início.
- **Evento**: 1ª edição em outubro de 2022, em Batatais, ao ar livre e debaixo de tendas (a tenda do encontro do
  Antigo Testamento). Hoje o evento principal é **sempre em novembro, na Solenidade de Cristo Rei**, data fixada com o
  arcebispo. A 6ª edição será em **2027**; data e local serão informados pelo Cassio (PC-22). Até lá, "em breve".
  Tripé: pregação da Palavra, oração pelas pessoas e música.
- **Missão "da porta para fora"** (desde 2023, "Igreja em saída"): ações de rua no Setembro Amarelo (valorização da
  vida, ouvir e rezar pelas pessoas); 10 dias em Arroio do Meio (RS) nas enchentes; Sexta-feira Santa nas ruas de
  Ribeirão Preto com a encenação de Jesus; caminhada de fé com as paróquias ao longo do ano. Conteúdo para Missões (T18).
- **Ministério de música**: banda de várias paróquias (Ribeirão Preto, Batatais, Sertãozinho, Serrana), com raiz no rock;
  música própria ("Tema" do evento) e novas composições previstas para 2026. **Decisão: missionários não aparecem no
  site** (nem nome nem foto); músicos da banda também não são nomeados sem autorização de cada um (PC-24).
- **Receber a missão**: paróquias e comunidades pedem pregação, oração, retiros e a banda por direct no Instagram
  (CTA de "Leve o Holy Place até você" em Missões).
- **Parceiros**: **decisão: não citar a Yamaha** (nem outro parceiro sem pedido explícito).

**O que o briefing completo do Muse acrescenta** (`briefing-site-holyplace-2026-12-22`, recebido em 22/12/2026; o
texto oficial do Cassio prevalece: Amanda e Lucas são o casal fundador):

- **Frases da bio**: "5 anos levando almas a Cristo" e convite "Prepare o coração" (tom do Instagram).
- **Missões citadas**: EJC de Cajuru, evangelização em supermercado, Hallel de Franca e DNJ; "Noite Clamando pelo
  Impossível" no Teatro Municipal de Batatais; ação solidária "arroz no arado". Conteúdo para Missões (T18).
- **Na mídia**: Rede Vida ("Escolhas da Vida" e "Acredite"), TV Canção Nova ("Programa Acredite", com o Dunga),
  podcasts MH Podcast e "Entre Amigos com Deus"; "Programa Via Sacra" no YouTube, estreia em 24/04/2026. Links de
  cada participação continuam pendentes (PC-20); sem link, entram só como texto.
- **Logo de referência** (foto de perfil, ~150 px): confirma o desenho do provisório (Bom Pastor com capuz, cajado,
  cordeiro e auréola com cruz; "MISSÃO CATÓLICA" pequeno; "Holy Place" em script laranja; selo "5 anos" em azul).
  Resolução insuficiente para o site; o arquivo vetorial continua pendente (PC-01).
- **Fora do site**: aniversário e perfis pessoais (dados pessoais); link encurtado `bit.ly` (o site usa os links
  diretos das redes).

**Datas das fotos das edições** (EXIF dos originais no Drive, conferido em 22/12/2026; o usuário pediu atenção para não
trocar fotos de edições):

| Edição | Pasta do Drive | Data nas fotos | Fotos do protótipo |
|---|---|---|---|
| 1ª | `1º HOLY PLACE 2022` | 15/10/2022 | editions-100, 101, 104, 108, 110 |
| 2ª | `2 º HOLY PLACE 2023` | 18–19/11/2023 | editions-113, 114, 116, 117 |
| 3ª | `* 3º HOLY PLACE - Sábado/Domingo` | 16–17/11/2024 | editions-057, 058, 059, 075 |
| 4ª | nenhuma pasta | — | sem foto até chegar material de 2025 (PC-07) |
| 5ª | `HOLYPLACE - 2026` | 20–22/11/2026 | hero-*, event-2026-* |

- `Natal Encantado` (subpasta da 1ª edição) é de 09/12/2022: ação de Natal, não edição (editions-084 e 085 ficam fora
  das edições).
- `HOLY PLACE E ABR OPERARIA` não tem EXIF; a marca d'água é a do estilo de 2022–2023. Usar sem ano (editions-209,
  hero-203 e 208).
- `TARDE DA MISERICÓRDIA 2023` é de 16/04/2023: não ilustra "Clamando pelo Impossível" como se fosse dessa ação.
- **Regra de Cristo Rei (PC-22)**: as datas não batem antes de 2026 (2023: evento 18–19/11, Cristo Rei 26/11; 2024:
  16–17/11, Cristo Rei 24/11). A 5ª edição (20–22/11/2026) coincide com Cristo Rei (22/11). O site não afirma a regra.

### Pendências de conteúdo (dependem do Lucas; bloqueiam a publicação, não o desenvolvimento)

| ID | Pendência |
|---|---|
| PC-01 | Desde 26/12/2026 a marca usa o Bom Pastor do logo oficial em traço branco (`images/brand/`), escolhido pelo usuário; Lucas aprova as partes recriadas na extração. Ainda falta: logo vetorial (SVG), versões com e sem "5 anos", cores exatas da marca |
| PC-02 | Data, local, programação e atrações da 6ª edição; se continua gratuita; regras do camping |
| PC-03 | Link oficial de inscrição/camping |
| PC-04 | ~~Chave PIX oficial~~ **resolvido em 22/12/2026**: CNPJ 50.853.557/0001-43, favorecido HOLY PLACE (Sicoob); pendentes: link da loja, preços e fotos dos produtos, forma de voluntariado |
| PC-05 | Domínio e conta de hospedagem |
| PC-06 | Textos oficiais aprovados (missões, "Primeira vez?", FAQ), gírias permitidas/proibidas. **História/"Sobre" recebida em 22/12/2026** (seção acima), faltando só PC-19 |
| PC-07 | Datas/locais das edições 2ª a 4ª e números de impacto confirmados |
| PC-08 | Seleção de fotos dos Drives, com triagem de crianças (RN-06) e autorização de uso |
| PC-09 | Depoimentos e vídeos curtos de jovens com autorização (RN-07) |
| PC-10 | ~~WhatsApp oficial~~ **confirmado em 26/12/2026** (+55 16 99438-8663), assim como o e-mail holyplacebatatais@gmail.com; pendente: Grupo de Sábado (dia, horário, local) |
| PC-11 | Agenda de missões futuras; posts para a faixa do Instagram |
| PC-12 | Corte do aftermovie do 5º Holy Place (se existir) para o hero |
| PC-13 | Legendas dos vídeos (as automáticas do YouTube revisadas ou arquivos próprios) |
| PC-14 | Autorização para `Person` dos fundadores (Amanda Louise Canavez Menegolo e Lucas Boldrin Menegolo) no JSON-LD e para citar nomes de atrações e do arcebispo |
| PC-15 | Endereço oficial da missão para o NAP (ou só "Batatais-SP") |
| PC-16 | Canal/comunidade oficial de WhatsApp e perfis pessoais (Lucas, Amanda, Dom Moacir): só com confirmação |
| PC-18 | Confirmar se "Tema" (2022) é a música-tema do evento e a permissão de usar as capas dos singles no site |
| PC-17 | Nome de usuário da página do Facebook (ex.: facebook.com/holyplacebatatais) no lugar do endereço numérico; trocar na fonte única quando existir |
| PC-19 | Aprovar os ajustes de forma do texto "Sobre a missão" (acento, citações "Lc 15,4"/"Mt 18,20", concordância) e uma foto do casal fundador |
| PC-20 | Confirmar se "Somos Igreja onde a fé encontra a juventude e transforma vidas" é slogan oficial da missão (a descrição da Rede Vida traz "aonde"; o padrão culto é "onde") e listar outras participações na mídia (Canção Nova, podcasts) com links |
| PC-21 | ~~Confirmar São José como patrono~~ **Resolvido em 22/12/2026: citar São José como padroeiro** |
| PC-22 | Data e local da 6ª edição (**2027**): o Cassio vai informar; confirmar também a regra "sempre em novembro, na Solenidade de Cristo Rei" antes de publicá-la |
| PC-23 | ~~Citar a Yamaha como parceira~~ **Resolvido em 22/12/2026: não citar a Yamaha** |
| PC-24 | **Resolvido**: uso das fotos autorizado (informado pelo responsável em 26/12/2026). Missionários não aparecem no site (22/12/2026); nome de integrante da banda continua só com autorização de cada um |

Perguntas que mudam o resultado: `plan.md` §11.
