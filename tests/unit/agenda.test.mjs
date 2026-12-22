// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_LABELS, initAgenda, parseStart, partitionItems, resolveEnd } from '../../js/modules/agenda.js';

const at = (iso) => Date.parse(iso);

function buildList(entries, { withEmpty = false } = {}) {
  const rows = entries.map(([name, date, end]) =>
    `<li data-agenda-item${date ? ` data-date="${date}"` : ''}${end ? ` data-end="${end}"` : ''}>${name}</li>`).join('');
  document.body.innerHTML = `<section><ul id="agenda" data-module="agenda">${rows}</ul>${
    withEmpty ? '<p data-agenda-empty hidden>Sem missões por ora.</p>' : ''}</section>`;
  return document.getElementById('agenda');
}

const names = (list) => [...list.children].map((li) => li.textContent);

describe('parseStart e resolveEnd', () => {
  it('data simples vale meia-noite em -03:00; ISO com offset é respeitado', () => {
    expect(parseStart('2027-03-12')).toBe(at('2027-03-12T00:00:00-03:00'));
    expect(parseStart('2027-03-12T19:00:00-03:00')).toBe(at('2027-03-12T22:00:00Z'));
  });

  it('rejeita ausente, vazio, sem offset e data impossível', () => {
    expect(parseStart(undefined)).toBeNull();
    expect(parseStart('')).toBeNull();
    expect(parseStart('2027-03-12T19:00:00')).toBeNull();
    expect(parseStart('2027-13-45')).toBeNull();
  });

  it('sem data-end, o fim é o último instante do dia em São Paulo', () => {
    // 01:00 UTC de 13/03 ainda é 12/03 em São Paulo.
    const start = at('2027-03-13T01:00:00Z');
    expect(resolveEnd(start, undefined)).toBe(at('2027-03-12T23:59:59.999-03:00'));
  });

  it('data-end válido prevalece; inválido cai no fim do dia', () => {
    const start = at('2027-03-12T10:00:00-03:00');
    expect(resolveEnd(start, '2027-03-14')).toBe(at('2027-03-14T00:00:00-03:00'));
    expect(resolveEnd(start, 'lixo')).toBe(at('2027-03-12T23:59:59.999-03:00'));
  });
});

describe('initAgenda', () => {
  let nowMs;
  const now = () => nowMs;

  beforeEach(() => { nowMs = at('2027-03-10T12:00:00-03:00'); });

  it('oculta as passadas e ordena as futuras por data', () => {
    const list = buildList([
      ['Julho', '2027-07-04'],
      ['Passada', '2027-03-09'],
      ['Abril', '2027-04-17'],
      ['Maio (hora cedo)', '2027-05-01T08:00:00-03:00'],
    ]);
    const result = initAgenda(list, { now });
    expect(names(list)).toEqual(['Abril', 'Maio (hora cedo)', 'Julho']);
    expect(result.upcomingCount).toBe(3);
    expect(list.hidden).toBe(false);
  });

  it('missão de hoje continua visível até o fim do dia e some à meia-noite', () => {
    const list = buildList([['Hoje', '2027-03-10']]);
    nowMs = at('2027-03-10T23:59:59-03:00');
    initAgenda(list, { now });
    expect(names(list)).toEqual(['Hoje']);

    const next = buildList([['Hoje', '2027-03-10']]);
    nowMs = at('2027-03-11T00:00:00-03:00');
    initAgenda(next, { now });
    expect(names(next)).toEqual([]);
  });

  it('missão de vários dias fica até o data-end', () => {
    const list = buildList([['Semana', '2027-03-08', '2027-03-14T23:59:59-03:00']]);
    initAgenda(list, { now });
    expect(names(list)).toEqual(['Semana']);
  });

  it('usa o fuso de São Paulo, não o do aparelho', () => {
    // 02:00 UTC de 11/03 ainda é 10/03 em São Paulo: a missão de 10/03 não passou.
    const list = buildList([['Hoje', '2027-03-10']]);
    nowMs = at('2027-03-11T02:00:00Z');
    initAgenda(list, { now });
    expect(names(list)).toEqual(['Hoje']);
  });

  it('sem missões futuras mostra o microtexto da spec e esconde a lista', () => {
    const list = buildList([['Passada', '2027-01-01']]);
    const result = initAgenda(list, { now });
    const message = document.querySelector('[data-agenda-empty]');
    expect(result.upcomingCount).toBe(0);
    expect(list.hidden).toBe(true);
    expect(message.textContent).toBe('Nenhuma missão marcada agora. Segue a gente no Instagram para saber das próximas.');
    expect(message.hidden).toBe(false);
  });

  it('lista vazia desde o início também mostra o estado vazio', () => {
    const list = buildList([]);
    initAgenda(list, { now });
    expect(document.querySelector('[data-agenda-empty]')).not.toBeNull();
  });

  it('reaproveita a mensagem do HTML (sem sobrescrever) e a esconde quando há missões', () => {
    const empty = buildList([['Passada', '2027-01-01']], { withEmpty: true });
    initAgenda(empty, { now });
    const message = document.querySelector('[data-agenda-empty]');
    expect(message.textContent).toBe('Sem missões por ora.');
    expect(message.hidden).toBe(false);

    const filled = buildList([['Futura', '2027-06-01']], { withEmpty: true });
    initAgenda(filled, { now });
    expect(document.querySelector('[data-agenda-empty]').hidden).toBe(true);
  });

  it('textos substituíveis', () => {
    const list = buildList([]);
    initAgenda(list, { now, labels: { empty: 'Nada por aqui.' } });
    expect(document.querySelector('[data-agenda-empty]').textContent).toBe('Nada por aqui.');
    expect(DEFAULT_LABELS.empty).toContain('Nenhuma missão marcada agora');
  });

  it('item sem data válida não é escondido: vai para o fim da lista', () => {
    const list = buildList([['Sem data', null], ['Futura', '2027-06-01'], ['Lixo', 'amanhã']]);
    initAgenda(list, { now });
    expect(names(list)).toEqual(['Futura', 'Sem data', 'Lixo']);
  });

  it('usa o relógio do aparelho quando não há injeção e ignora filhos que não são itens', () => {
    const list = buildList([['Antiga', '2000-01-01'], ['Distante', '2999-01-01']]);
    list.insertAdjacentHTML('beforeend', '<li>Fixo</li>');
    initAgenda(list);
    expect(names(list)).toEqual(['Fixo', 'Distante']);
  });
});

describe('partitionItems', () => {
  it('separa futuras, passadas e sem data', () => {
    const make = (date) => {
      const li = document.createElement('li');
      if (date) li.dataset.date = date;
      return li;
    };
    const items = [make('2027-01-01'), make('2027-09-01'), make(undefined)];
    const { upcoming, past, undated } = partitionItems(items, at('2027-03-10T12:00:00-03:00'));
    expect([upcoming.length, past.length, undated.length]).toEqual([1, 1, 1]);
  });
});
