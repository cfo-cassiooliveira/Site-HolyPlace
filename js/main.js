// Carregador: liga cada elemento `data-module="a b"` ao módulo correspondente, sob demanda.
// O nome é validado por regex e só entra se estiver no registro: nome inválido ou desconhecido é ignorado.

const NAME_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;

/**
 * Registro nome → arquivo em js/modules e função que liga o módulo ao elemento.
 * Vários nomes podem apontar para o mesmo arquivo (ex.: reveal e count).
 */
export const REGISTRY = Object.freeze({
  nav: { file: 'nav', init: (mod, el) => mod.initNav(el) },
  reveal: { file: 'reveal', init: (mod, el) => mod.initReveal(el) },
  count: { file: 'reveal', init: (mod, el) => mod.initCounters(el) },
  parallax: { file: 'parallax', init: (mod, el) => mod.initParallax(el) },
  'motion-toggle': { file: 'motion-toggle', init: (mod, el) => mod.initMotionToggle(el) },
  marquee: { file: 'marquee', init: (mod, el) => mod.initMarquee(el) },
  whatsapp: { file: 'whatsapp-float', init: (mod, el) => mod.initWhatsappFloat(el) },
  lightbox: { file: 'lightbox', init: (mod, el) => mod.initLightbox(el) },
  'gallery-filter': { file: 'gallery-filter', init: (mod, el) => mod.initGalleryFilter(el) },
  agenda: { file: 'agenda', init: (mod, el) => mod.initAgenda(el) },
  embed: { file: 'embed-facade', init: (mod, el) => mod.initEmbedFacades(el) },
  countdown: { file: 'actions', init: (mod, el) => mod.initCountdown(el) },
  share: { file: 'actions', init: (mod, el) => mod.initShare(el) },
  ics: { file: 'actions', init: (mod, el) => mod.initSaveDate(el) },
  pix: { file: 'pix-copy', init: (mod, el) => mod.initPixCopy(el) },
});

/** Lista de nomes válidos de um atributo `data-module` (separados por espaço). */
export function parseModuleNames(value) {
  return String(value ?? '')
    .split(/\s+/)
    .filter((name) => NAME_PATTERN.test(name) && Object.hasOwn(REGISTRY, name));
}

/**
 * Importa o módulo e liga ao elemento. Falha de um módulo nunca derruba a página nem os outros.
 * @param {string} name nome do registro
 * @param {Element} el
 * @param {(file: string) => Promise<object>} importer injetável nos testes
 */
export async function loadModule(name, el, importer = (file) => import(`./modules/${file}.js`)) {
  const entry = REGISTRY[name];
  try {
    const mod = await importer(entry.file);
    await entry.init(mod, el);
    return true;
  } catch (error) {
    console.warn(`Module "${name}" was not started:`, error);
    return false;
  }
}

/** Varre o documento e liga todos os módulos declarados. */
export async function bootModules(root = document, importer) {
  const jobs = [];
  let revealJobs = 0;
  let revealStarted = 0;
  for (const el of root.querySelectorAll('[data-module]')) {
    for (const name of parseModuleNames(el.dataset.module)) {
      const job = loadModule(name, el, importer);
      if (name === 'reveal') {
        revealJobs += 1;
        job.then((ok) => {
          if (ok) revealStarted += 1;
        });
      }
      jobs.push(job);
    }
  }
  const results = await Promise.all(jobs);
  const html = root.documentElement;
  if (revealJobs > 0 && revealStarted === 0) {
    // Sem o módulo de revelação ninguém tira o opacity 0 dos [data-reveal]: devolve o conteúdo à tela.
    html?.classList.remove('js-motion');
  } else {
    // Avisa o CSS (e o script de segurança do motion-boot) que o movimento está sob controle do JS.
    html?.setAttribute('data-motion-ready', '');
  }
  return results.filter(Boolean).length;
}

if (typeof document !== 'undefined') {
  bootModules();
}
