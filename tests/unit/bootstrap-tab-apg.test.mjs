// @vitest-environment jsdom
// Contrato: o Tab do Bootstrap 5.3.9 cumpre o padrão de abas do WAI-ARIA APG, por isso não existe js/modules/tabs.js.
// Se uma atualização do Bootstrap quebrar qualquer item abaixo, o módulo próprio passa a ser necessário.
import { beforeEach, describe, expect, it } from 'vitest';
import { Tab } from 'bootstrap';

const waitShown = (el) => new Promise((resolve) => el.addEventListener('shown.bs.tab', resolve, { once: true }));
const key = (target, name) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

let tabs;

beforeEach(() => {
  document.body.innerHTML = `
    <div role="tablist" aria-label="Programação por dia" id="list">
      <button type="button" class="active" role="tab" id="t1" data-bs-toggle="tab" data-bs-target="#p1" aria-controls="p1" aria-selected="true">Sexta</button>
      <button type="button" role="tab" id="t2" data-bs-toggle="tab" data-bs-target="#p2" aria-controls="p2" aria-selected="false" tabindex="-1">Sábado</button>
      <button type="button" role="tab" id="t3" data-bs-toggle="tab" data-bs-target="#p3" aria-controls="p3" aria-selected="false" tabindex="-1">Domingo</button>
    </div>
    <div class="tab-content">
      <div class="tab-pane active show" id="p1" role="tabpanel" aria-labelledby="t1" tabindex="0">Sexta</div>
      <div class="tab-pane" id="p2" role="tabpanel" aria-labelledby="t2" tabindex="0">Sábado</div>
      <div class="tab-pane" id="p3" role="tabpanel" aria-labelledby="t3" tabindex="0">Domingo</div>
    </div>`;
  tabs = ['t1', 't2', 't3'].map((id) => document.getElementById(id));
  tabs.forEach((el) => Tab.getOrCreateInstance(el));
});

async function press(from, name, to) {
  from.focus();
  const shown = waitShown(to);
  key(from, name);
  await shown;
}

describe('Tab do Bootstrap 5.3.9 segue o APG', () => {
  it('seta direita/esquerda move foco e seleção, com volta nas pontas', async () => {
    await press(tabs[0], 'ArrowRight', tabs[1]);
    expect(document.activeElement).toBe(tabs[1]);
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(tabs[0].getAttribute('aria-selected')).toBe('false');
    await press(tabs[1], 'ArrowLeft', tabs[0]);
    await press(tabs[0], 'ArrowLeft', tabs[2]);
    expect(document.activeElement).toBe(tabs[2]);
  });

  it('Home e End vão à primeira e à última aba', async () => {
    await press(tabs[0], 'End', tabs[2]);
    expect(document.activeElement).toBe(tabs[2]);
    await press(tabs[2], 'Home', tabs[0]);
    expect(document.activeElement).toBe(tabs[0]);
  });

  it('roving tabindex: só a aba selecionada fica na ordem de tabulação', async () => {
    await press(tabs[0], 'ArrowRight', tabs[1]);
    expect(tabs.map((t) => t.getAttribute('tabindex'))).toEqual(['-1', null, '-1']);
  });

  it('o painel da aba ativa aparece e os outros somem', async () => {
    await press(tabs[0], 'ArrowRight', tabs[1]);
    expect(document.getElementById('p2').classList.contains('active')).toBe(true);
    expect(document.getElementById('p1').classList.contains('active')).toBe(false);
  });
});
