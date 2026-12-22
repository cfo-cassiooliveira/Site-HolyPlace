// Fachada de embed: YouTube, mapa (OpenStreetMap) e player do Spotify.
// Nenhum iframe nem requisição a terceiros existe antes da ativação (toque, clique, Enter ou Espaço).
// A URL do iframe é montada só a partir de IDs/parâmetros validados por regex, nunca de uma URL
// livre vinda do HTML. Domínios = `frame-src` da CSP (plan.md §9): www.youtube-nocookie.com,
// www.openstreetmap.org e open.spotify.com.
//
// Fontes oficiais conferidas em 22/12/2026:
// - Spotify: https://developer.spotify.com/documentation/embeds/tutorials/creating-an-embed
//   (src `https://open.spotify.com/embed/<tipo>/<id>`, `allow` e alturas 152/352 px).
// - YouTube: https://developers.google.com/youtube/player_parameters (`/embed/<id>`, `autoplay`, `rel`)
//   e modo de privacidade avançada (domínio www.youtube-nocookie.com, sem cookies antes do play).
// - OpenStreetMap: https://wiki.openstreetmap.org/wiki/Export#Embeddable_HTML
//   (`/export/embed.html?bbox=<oeste,sul,leste,norte>&layer=mapnik&marker=<lat,lon>`).
//
// Contrato de marcação (atributos `data-*` no contêiner):
//   <div data-embed="youtube|osm|spotify" data-embed-title="..." data-embed-href="https://..."
//        data-embed-id="..."        (youtube: 11 caracteres; spotify: 22 caracteres)
//        data-embed-kind="track"    (spotify: track|album|playlist|episode|show|artist)
//        data-embed-height="152"    (spotify: 152 ou 352)
//        data-embed-bbox="oeste,sul,leste,norte" data-embed-marker="lat,lon"   (osm)>
//     <button type="button" data-embed-trigger>pôster + rótulo</button>
//   </div>
// O contêiner recebe `data-embed-state` = idle | loading | ready | error (gancho para o CSS).

/** Textos visíveis (PT-BR), em um só lugar; podem ser substituídos pelo chamador. */
export const DEFAULT_MESSAGES = Object.freeze({
  fallbackTitle: 'Conteúdo incorporado',
  loadError: 'Não foi possível carregar o conteúdo agora.',
  openIn: (providerName) => `Abrir no ${providerName}`,
  providerNames: Object.freeze({ youtube: 'YouTube', osm: 'OpenStreetMap', spotify: 'Spotify' }),
});

/** Tempo máximo de espera pelo carregamento do iframe. */
export const LOAD_TIMEOUT_MS = 10_000;

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;
const SPOTIFY_KINDS = new Set(['track', 'album', 'playlist', 'episode', 'show', 'artist']);
const SPOTIFY_HEIGHTS = new Set(['152', '352']);
const COORD = '-?\\d{1,3}(?:\\.\\d{1,10})?';
const OSM_BBOX = new RegExp(`^${COORD},${COORD},${COORD},${COORD}$`);
const OSM_MARKER = new RegExp(`^${COORD},${COORD}$`);
const ACTIVATION_KEYS = new Set(['Enter', ' ']);

// O YouTube e o OSM exigem o referrer de origem (cross-origin) para funcionar; nada além disso é enviado.
const REFERRER_POLICY = 'strict-origin-when-cross-origin';

function requirePattern(value, pattern, name) {
  if (typeof value !== 'string' || !pattern.test(value)) {
    throw new Error(`Invalid embed ${name}`);
  }
  return value;
}

function assertCoordinates(bbox, marker) {
  const [west, south, east, north] = bbox.split(',').map(Number);
  const lonOk = [west, east].every((lon) => lon >= -180 && lon <= 180);
  const latOk = [south, north].every((lat) => lat >= -90 && lat <= 90);
  if (!lonOk || !latOk || west >= east || south >= north) throw new Error('Invalid embed bbox');
  if (marker) {
    const [lat, lon] = marker.split(',').map(Number);
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) throw new Error('Invalid embed marker');
  }
}

/** Allowlist de provedores: cada um valida seus parâmetros e devolve só a URL e as permissões mínimas. */
const PROVIDERS = Object.freeze({
  youtube: {
    build({ id }) {
      requirePattern(id, YOUTUBE_ID, 'youtube id');
      return {
        src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
        allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
        allowFullscreen: true,
        height: null,
      };
    },
  },
  osm: {
    build({ bbox, marker }) {
      requirePattern(bbox, OSM_BBOX, 'bbox');
      if (marker) requirePattern(marker, OSM_MARKER, 'marker');
      assertCoordinates(bbox, marker);
      const markerParam = marker ? `&marker=${marker}` : '';
      return {
        src: `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik${markerParam}`,
        allow: '',
        allowFullscreen: false,
        height: null,
      };
    },
  },
  spotify: {
    build({ kind, id, height }) {
      if (!SPOTIFY_KINDS.has(kind)) throw new Error('Invalid embed spotify kind');
      requirePattern(id, SPOTIFY_ID, 'spotify id');
      return {
        src: `https://open.spotify.com/embed/${kind}/${id}`,
        allow: 'encrypted-media; fullscreen; picture-in-picture',
        allowFullscreen: true,
        // Altura recomendada pela documentação: 152 (compacto) ou 352 (completo).
        height: SPOTIFY_HEIGHTS.has(height) ? height : '152',
      };
    },
  },
});

/**
 * Monta a configuração do iframe de um provedor da allowlist.
 * @param {string} provider youtube | osm | spotify
 * @param {Record<string, string | undefined>} params id, kind, height, bbox, marker
 * @returns {{ src: string, allow: string, allowFullscreen: boolean, height: string | null }}
 * @throws {Error} provedor fora da allowlist ou parâmetro inválido
 */
export function buildEmbed(provider, params = {}) {
  if (!Object.hasOwn(PROVIDERS, provider)) {
    throw new Error(`Unsupported embed provider: ${String(provider)}`);
  }
  return PROVIDERS[provider].build(params);
}

function readParams(el) {
  const { embedId, embedKind, embedHeight, embedBbox, embedMarker } = el.dataset;
  return { id: embedId, kind: embedKind, height: embedHeight, bbox: embedBbox, marker: embedMarker };
}

/** Só aceita link externo https (nunca javascript:, data: etc.). */
function safeExternalHref(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function showError(el, provider, messages) {
  el.dataset.embedState = 'error';
  el.removeAttribute('aria-busy');
  el.querySelector('iframe')?.remove();
  el.querySelector('[data-embed-trigger]')?.remove();
  el.querySelector('[data-embed-error]')?.remove();

  const box = el.ownerDocument.createElement('div');
  box.setAttribute('data-embed-error', '');
  box.setAttribute('role', 'alert');
  const text = el.ownerDocument.createElement('p');
  text.textContent = messages.loadError;
  box.append(text);

  const href = safeExternalHref(el.dataset.embedHref);
  if (href) {
    const link = el.ownerDocument.createElement('a');
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const name = messages.providerNames[provider] ?? provider;
    link.textContent = messages.openIn(name);
    box.append(link);
  }
  el.append(box);
}

/**
 * Troca a fachada pelo iframe do provedor e move o foco para ele.
 * Idempotente: ativar de novo (ex.: keydown seguido de click) não cria um segundo iframe.
 * @param {HTMLElement} el contêiner com `data-embed`
 * @param {{ messages?: typeof DEFAULT_MESSAGES, timeoutMs?: number }} [options]
 * @returns {HTMLIFrameElement | null} o iframe criado, ou null se já estava ativado
 * @throws {Error} provedor fora da allowlist ou parâmetros inválidos (a fachada permanece intacta)
 */
export function activateEmbed(el, { messages = DEFAULT_MESSAGES, timeoutMs = LOAD_TIMEOUT_MS } = {}) {
  if (el.dataset.embedState && el.dataset.embedState !== 'idle') return null;

  const provider = el.dataset.embed;
  const config = buildEmbed(provider, readParams(el));

  const doc = el.ownerDocument;
  const iframe = doc.createElement('iframe');
  iframe.src = config.src;
  iframe.title = el.dataset.embedTitle || messages.fallbackTitle;
  iframe.setAttribute('loading', 'lazy');
  iframe.setAttribute('referrerpolicy', REFERRER_POLICY);
  if (config.allow) iframe.setAttribute('allow', config.allow);
  if (config.allowFullscreen) iframe.setAttribute('allowfullscreen', '');
  iframe.setAttribute('width', '100%');
  if (config.height) iframe.setAttribute('height', config.height);
  iframe.className = 'embed-facade__frame';

  el.dataset.embedState = 'loading';
  el.setAttribute('aria-busy', 'true');

  let timer = null;
  const settle = () => clearTimeout(timer);
  iframe.addEventListener('load', () => {
    settle();
    el.dataset.embedState = 'ready';
    el.removeAttribute('aria-busy');
  });
  iframe.addEventListener('error', () => {
    settle();
    showError(el, provider, messages);
  });
  timer = setTimeout(() => showError(el, provider, messages), timeoutMs);

  el.querySelector('[data-embed-trigger]')?.remove();
  el.append(iframe);
  iframe.focus();
  return iframe;
}

/**
 * Liga as fachadas de uma árvore. Não cria nenhum iframe até a ativação.
 * @param {ParentNode} [root]
 * @param {{ messages?: typeof DEFAULT_MESSAGES, timeoutMs?: number }} [options]
 * @returns {number} quantidade de fachadas ligadas
 */
export function initEmbedFacades(root = document, options = {}) {
  const facades = root.querySelectorAll('[data-embed]');
  const messages = options.messages ?? DEFAULT_MESSAGES;

  facades.forEach((el) => {
    if (el.dataset.embedState) return;
    el.dataset.embedState = 'idle';
    const trigger = el.querySelector('[data-embed-trigger]');
    if (!trigger) return;

    const activate = () => {
      try {
        activateEmbed(el, options);
      } catch {
        // Provedor fora da allowlist ou ID inválido: nada é carregado e a pessoa recebe o link.
        showError(el, el.dataset.embed, messages);
      }
    };

    trigger.addEventListener('click', activate, { once: true });
    trigger.addEventListener('keydown', (event) => {
      if (!ACTIVATION_KEYS.has(event.key)) return;
      // Evita o clique sintético do botão nativo logo depois (Enter/Espaço).
      event.preventDefault();
      activate();
    });
  });
  return facades.length;
}
