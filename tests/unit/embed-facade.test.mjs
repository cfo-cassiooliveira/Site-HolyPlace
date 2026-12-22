import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_MESSAGES,
  LOAD_TIMEOUT_MS,
  activateEmbed,
  buildEmbed,
  initEmbedFacades,
} from '../../js/modules/embed-facade.js';

const YT_ID = 'dQw4w9WgXcQ';
const TRACK_ID = '56AXKRPIga18sxUqvpxvcb';
const ALBUM_ID = '4kuhpkPL6AO5LgsSrXT9Fl';
const BBOX = '-47.6,-20.95,-47.5,-20.85';

function facade(attrs, extra = '') {
  const attributes = Object.entries(attrs)
    .map(([k, v]) => `data-${k}="${v}"`)
    .join(' ');
  document.body.innerHTML = `<div id="f" ${attributes}>
    <button type="button" data-embed-trigger>Tocar</button>${extra}</div>`;
  return document.getElementById('f');
}

describe('buildEmbed (allowlist e validação)', () => {
  it('monta a URL do YouTube em youtube-nocookie.com', () => {
    const cfg = buildEmbed('youtube', { id: YT_ID });
    expect(cfg.src).toBe(`https://www.youtube-nocookie.com/embed/${YT_ID}?autoplay=1&rel=0`);
    expect(cfg.allowFullscreen).toBe(true);
  });

  it('monta a URL do Spotify por tipo e ID, com altura padrão compacta', () => {
    const cfg = buildEmbed('spotify', { kind: 'track', id: TRACK_ID });
    expect(cfg.src).toBe(`https://open.spotify.com/embed/track/${TRACK_ID}`);
    expect(cfg.height).toBe('152');
    expect(buildEmbed('spotify', { kind: 'album', id: ALBUM_ID, height: '352' }).height).toBe('352');
    expect(buildEmbed('spotify', { kind: 'album', id: ALBUM_ID, height: '999' }).height).toBe('152');
  });

  it('monta a URL do OpenStreetMap com e sem marcador', () => {
    const plain = buildEmbed('osm', { bbox: BBOX });
    expect(plain.src).toBe(`https://www.openstreetmap.org/export/embed.html?bbox=${BBOX}&layer=mapnik`);
    expect(plain.allow).toBe('');
    const marked = buildEmbed('osm', { bbox: BBOX, marker: '-20.9,-47.55' });
    expect(marked.src).toContain('&marker=-20.9,-47.55');
  });

  it.each(['vimeo', 'tiktok', '__proto__', 'constructor', undefined])(
    'rejeita o provedor fora da allowlist: %s',
    (provider) => {
      expect(() => buildEmbed(provider, { id: YT_ID })).toThrow(/Unsupported embed provider/);
    },
  );

  it.each([
    ['youtube', { id: 'curto' }],
    ['youtube', { id: 'https://evil.example/x' }],
    ['youtube', { id: `${YT_ID}"onload="x` }],
    ['youtube', {}],
    ['spotify', { kind: 'track', id: 'abc' }],
    ['spotify', { kind: 'user', id: TRACK_ID }],
    ['spotify', { kind: 'track/../x', id: TRACK_ID }],
    ['osm', { bbox: '1,2,3' }],
    ['osm', { bbox: 'a,b,c,d' }],
    ['osm', { bbox: '-47.5,-20.95,-47.6,-20.85' }],
    ['osm', { bbox: '-200,-20.95,-47.5,-20.85' }],
    ['osm', { bbox: '-47.6,-95,-47.5,-20.85' }],
    ['osm', { bbox: BBOX, marker: '95,10' }],
    ['osm', { bbox: BBOX, marker: '10,200' }],
    ['osm', { bbox: BBOX, marker: 'x,y' }],
    ['osm', { bbox: `${BBOX}&x=1` }],
  ])('rejeita parâmetro inválido de %s: %j', (provider, params) => {
    expect(() => buildEmbed(provider, params)).toThrow(/Invalid embed/);
  });
});

describe('ativação', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('não cria nenhum iframe antes da ativação', () => {
    facade({ embed: 'youtube', 'embed-id': YT_ID, 'embed-title': 'Vídeo' });
    expect(initEmbedFacades()).toBe(1);
    expect(document.querySelector('iframe')).toBeNull();
    expect(document.getElementById('f').dataset.embedState).toBe('idle');
  });

  it('ativa por clique: troca o botão pelo iframe com title, atributos mínimos e foco', () => {
    const el = facade({
      embed: 'spotify',
      'embed-kind': 'track',
      'embed-id': TRACK_ID,
      'embed-title': 'Player do Spotify: Tema',
    });
    initEmbedFacades();
    el.querySelector('[data-embed-trigger]').click();

    const iframe = el.querySelector('iframe');
    expect(iframe.src).toBe(`https://open.spotify.com/embed/track/${TRACK_ID}`);
    expect(iframe.title).toBe('Player do Spotify: Tema');
    expect(iframe.getAttribute('loading')).toBe('lazy');
    expect(iframe.getAttribute('referrerpolicy')).toBe('strict-origin-when-cross-origin');
    expect(iframe.getAttribute('allow')).toBe('encrypted-media; fullscreen; picture-in-picture');
    expect(iframe.getAttribute('height')).toBe('152');
    expect(document.activeElement).toBe(iframe);
    expect(el.querySelector('[data-embed-trigger]')).toBeNull();
    expect(el.dataset.embedState).toBe('loading');
  });

  it.each([['Enter'], [' ']])('ativa pela tecla %j sem criar iframe duplicado', (key) => {
    const el = facade({ embed: 'youtube', 'embed-id': YT_ID, 'embed-title': 'Vídeo' });
    initEmbedFacades();
    const trigger = el.querySelector('[data-embed-trigger]');
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    trigger.dispatchEvent(event);
    trigger.click(); // clique sintético que o navegador dispararia depois

    expect(event.defaultPrevented).toBe(true);
    expect(el.querySelectorAll('iframe')).toHaveLength(1);
    expect(el.querySelector('iframe').src).toContain('youtube-nocookie.com/embed/');
  });

  it('ignora outras teclas', () => {
    const el = facade({ embed: 'youtube', 'embed-id': YT_ID });
    initEmbedFacades();
    el.querySelector('[data-embed-trigger]').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'a', bubbles: true }),
    );
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('usa o título genérico quando o dado não traz título', () => {
    const el = facade({ embed: 'youtube', 'embed-id': YT_ID });
    activateEmbed(el);
    expect(el.querySelector('iframe').title).toBe(DEFAULT_MESSAGES.fallbackTitle);
  });

  it('marca como pronto quando o iframe termina de carregar e cancela o timeout', () => {
    const el = facade({ embed: 'osm', 'embed-bbox': BBOX, 'embed-title': 'Mapa' });
    const iframe = activateEmbed(el);
    iframe.dispatchEvent(new Event('load'));
    expect(el.dataset.embedState).toBe('ready');
    expect(el.hasAttribute('aria-busy')).toBe(false);
    vi.advanceTimersByTime(LOAD_TIMEOUT_MS * 2);
    expect(el.querySelector('[data-embed-error]')).toBeNull();
    expect(el.querySelector('iframe')).not.toBeNull();
  });

  it('ativar de novo devolve null e não cria outro iframe', () => {
    const el = facade({ embed: 'youtube', 'embed-id': YT_ID });
    expect(activateEmbed(el)).not.toBeNull();
    expect(activateEmbed(el)).toBeNull();
    expect(el.querySelectorAll('iframe')).toHaveLength(1);
  });

  it('activateEmbed lança erro para provedor fora da allowlist e mantém a fachada', () => {
    const el = facade({ embed: 'vimeo', 'embed-id': YT_ID });
    expect(() => activateEmbed(el)).toThrow(/Unsupported embed provider/);
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.querySelector('[data-embed-trigger]')).not.toBeNull();
  });
});

describe('erro e timeout', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('timeout mostra a mensagem e o link para abrir fora', () => {
    const el = facade({
      embed: 'spotify',
      'embed-kind': 'track',
      'embed-id': TRACK_ID,
      'embed-href': `https://open.spotify.com/track/${TRACK_ID}`,
    });
    initEmbedFacades();
    el.querySelector('[data-embed-trigger]').click();
    vi.advanceTimersByTime(LOAD_TIMEOUT_MS);

    const box = el.querySelector('[data-embed-error]');
    expect(box.getAttribute('role')).toBe('alert');
    expect(box.querySelector('p').textContent).toBe(DEFAULT_MESSAGES.loadError);
    const link = box.querySelector('a');
    expect(link.href).toBe(`https://open.spotify.com/track/${TRACK_ID}`);
    expect(link.textContent).toBe('Abrir no Spotify');
    expect(link.rel).toContain('noopener');
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.dataset.embedState).toBe('error');
  });

  it('evento de erro do iframe também mostra a mensagem, com textos substituíveis', () => {
    const el = facade({
      embed: 'youtube',
      'embed-id': YT_ID,
      'embed-href': `https://www.youtube.com/watch?v=${YT_ID}`,
    });
    const messages = {
      ...DEFAULT_MESSAGES,
      loadError: 'Falhou.',
      openIn: (name) => `Ver em ${name}`,
    };
    activateEmbed(el, { messages }).dispatchEvent(new Event('error'));
    expect(el.querySelector('[data-embed-error] p').textContent).toBe('Falhou.');
    expect(el.querySelector('a').textContent).toBe('Ver em YouTube');
  });

  it.each(['javascript:alert(1)', 'http://example.com', 'data:text/html,x', 'não é url', ''])(
    'não gera link para href inseguro: %j',
    (href) => {
      const el = facade({ embed: 'osm', 'embed-bbox': BBOX, 'embed-href': href });
      activateEmbed(el, { timeoutMs: 50 });
      vi.advanceTimersByTime(50);
      expect(el.querySelector('[data-embed-error]')).not.toBeNull();
      expect(el.querySelector('a')).toBeNull();
    },
  );

  it('provedor inválido no HTML vira erro com link, sem carregar terceiros', () => {
    const el = facade({ embed: 'vimeo', 'embed-id': YT_ID, 'embed-href': 'https://vimeo.com/1' });
    initEmbedFacades();
    el.querySelector('[data-embed-trigger]').click();
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.querySelector('[data-embed-error] a').href).toBe('https://vimeo.com/1');
    expect(el.querySelector('a').textContent).toBe('Abrir no vimeo');
  });

  it('ID inválido no HTML vira erro sem criar iframe', () => {
    const el = facade({ embed: 'youtube', 'embed-id': 'https://evil.example' });
    initEmbedFacades();
    el.querySelector('[data-embed-trigger]').click();
    expect(document.querySelector('iframe')).toBeNull();
    expect(el.dataset.embedState).toBe('error');
  });
});

describe('initEmbedFacades', () => {
  it('é idempotente e ignora fachada sem botão', () => {
    document.body.innerHTML = `<div data-embed="youtube" data-embed-id="${YT_ID}"></div>
      <div id="ok" data-embed="youtube" data-embed-id="${YT_ID}"><button data-embed-trigger>x</button></div>`;
    initEmbedFacades();
    initEmbedFacades();
    document.querySelector('#ok [data-embed-trigger]').click();
    expect(document.querySelectorAll('iframe')).toHaveLength(1);
  });
});
