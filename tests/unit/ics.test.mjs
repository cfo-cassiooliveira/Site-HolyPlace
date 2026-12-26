import { describe, it, expect, vi } from 'vitest';
import {
  buildIcs, canSaveDate, escapeIcsText, foldLine, getIcsFilename, saveDate, ICS_MESSAGES, SAVE_STATUS,
} from '../../js/modules/ics.js';

const edition = {
  number: 6,
  title: '6º Holy Place',
  startDate: '2027-05-07T19:00:00-03:00',
  endDate: '2027-05-09T22:00:00-03:00',
  location: 'Praça Central, Batatais - SP',
  url: 'https://holyplace.example/',
};
const NOW = Date.UTC(2026, 11, 22, 12, 0, 0);
const octets = (s) => new TextEncoder().encode(s).length;

describe('escapeIcsText', () => {
  it('escapa barra, ponto e vírgula, vírgula e quebras de linha', () => {
    expect(escapeIcsText('a\\b;c,d\ne\r\nf')).toBe('a\\\\b\\;c\\,d\\ne\\nf');
  });
});

describe('foldLine', () => {
  it('mantém linhas curtas intactas', () => {
    expect(foldLine('SUMMARY:oi')).toBe('SUMMARY:oi');
  });
  it('dobra linhas longas em até 75 octetos, com CRLF + espaço', () => {
    const folded = foldLine(`DESCRIPTION:${'a'.repeat(200)}`);
    const lines = folded.split('\r\n');
    expect(lines.length).toBeGreaterThan(2);
    lines.forEach((l) => expect(octets(l)).toBeLessThanOrEqual(75));
    expect(lines.slice(1).every((l) => l.startsWith(' '))).toBe(true);
    expect(folded.replace(/\r\n /g, '')).toBe(`DESCRIPTION:${'a'.repeat(200)}`);
  });
  it('não parte caracteres multibyte ao meio', () => {
    const text = `SUMMARY:${'ç'.repeat(80)}😀${'ã'.repeat(40)}`;
    const folded = foldLine(text);
    folded.split('\r\n').forEach((l) => expect(octets(l)).toBeLessThanOrEqual(75));
    expect(folded.replace(/\r\n /g, '')).toBe(text);
  });
});

describe('buildIcs', () => {
  const ics = buildIcs(edition, NOW);
  const lines = ics.split('\r\n');

  it('usa CRLF em todas as linhas e termina com CRLF', () => {
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });
  it('tem a estrutura VCALENDAR/VEVENT', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines).toContain('BEGIN:VEVENT');
    expect(lines).toContain('END:VEVENT');
    expect(lines[lines.length - 2]).toBe('END:VCALENDAR');
  });
  it('grava início e fim em UTC e DTSTAMP do instante injetado', () => {
    expect(lines).toContain('DTSTART:20270507T220000Z');
    expect(lines).toContain('DTEND:20270510T010000Z');
    expect(lines).toContain('DTSTAMP:20261222T120000Z');
  });
  it('gera UID estável entre chamadas', () => {
    const other = buildIcs(edition, NOW + 99999);
    expect(lines).toContain('UID:holy-place-6@holyplace.example');
    expect(other).toContain('UID:holy-place-6@holyplace.example');
  });
  it('escapa o local (vírgula) e inclui o link do site', () => {
    expect(ics).toContain('LOCATION:Praça Central\\, Batatais - SP');
    expect(lines).toContain('URL:https://holyplace.example/');
    expect(ics).toContain('DESCRIPTION:https://holyplace.example/');
  });
  it('dobra a descrição longa', () => {
    const long = buildIcs({ ...edition, description: 'x'.repeat(300) }, NOW);
    long.split('\r\n').forEach((l) => expect(octets(l)).toBeLessThanOrEqual(75));
  });
  it('omite campos opcionais ausentes', () => {
    const min = buildIcs({ ...edition, location: undefined, url: undefined }, NOW);
    expect(min).not.toContain('LOCATION');
    expect(min).not.toContain('URL:');
    expect(min).toContain('UID:holy-place-6@holy-place');
  });
  it('mantém UID estável com URL inválida', () => {
    expect(buildIcs({ ...edition, url: 'não é url' }, NOW)).toContain('UID:holy-place-6@holy-place');
  });
  it('devolve null sem data, sem offset, sem fim ou fim antes do início', () => {
    expect(buildIcs({ ...edition, startDate: undefined })).toBeNull();
    expect(buildIcs({ ...edition, startDate: '2027-05-07T19:00:00' })).toBeNull();
    expect(buildIcs({ ...edition, endDate: undefined })).toBeNull();
    expect(buildIcs({ ...edition, endDate: '2027-05-07T18:00:00-03:00' })).toBeNull();
  });
});

describe('canSaveDate / getIcsFilename', () => {
  it('reflete a existência de data', () => {
    expect(canSaveDate(edition)).toBe(true);
    expect(canSaveDate({ number: 6 })).toBe(false);
    expect(canSaveDate(null)).toBe(false);
  });
  it('nomeia o arquivo holy-place-<n>.ics', () => {
    expect(getIcsFilename(edition)).toBe('holy-place-6.ics');
    expect(getIcsFilename({ number: '../7' })).toBe('holy-place-7.ics');
    expect(getIcsFilename({})).toBe('holy-place.ics');
  });
});

describe('saveDate', () => {
  function setup() {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const win = {
      URL: { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() },
      Blob,
      setTimeout: (fn) => fn(),
    };
    return { click, win };
  }

  it('baixa o arquivo e devolve a mensagem de sucesso', () => {
    const { click, win } = setup();
    const names = [];
    click.mockImplementation(function () { names.push(this.download); });
    const result = saveDate(edition, { window: win, document, now: NOW });
    expect(result).toEqual({ status: SAVE_STATUS.SAVED, message: ICS_MESSAGES.saved });
    expect(names).toEqual(['holy-place-6.ics']);
    expect(win.URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
    expect(document.querySelector('a[download]')).toBeNull();
    click.mockRestore();
  });
  it('sem data não baixa nada e sinaliza indisponível', () => {
    const { click, win } = setup();
    const result = saveDate({ number: 6 }, { window: win, document });
    expect(result).toEqual({ status: SAVE_STATUS.UNAVAILABLE, message: null });
    expect(click).not.toHaveBeenCalled();
    click.mockRestore();
  });
  it('em falha devolve a mensagem com a data por extenso', () => {
    const { click, win } = setup();
    win.URL.createObjectURL = vi.fn(() => { throw new Error('blocked'); });
    const result = saveDate(edition, { window: win, document, dateText: '7 a 9 de maio' });
    expect(result.status).toBe(SAVE_STATUS.FAILED);
    expect(result.message).toBe('Não deu para salvar agora. Anota aí: 7 a 9 de maio');
    click.mockRestore();
  });
});
