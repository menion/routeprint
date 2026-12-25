import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { translate } from '../src/i18n';
import { DATA_VERSION } from '../src/versions';

type AirportRow = [string, string, string, string, number, string];

function data<T>(file: string): T {
  return JSON.parse(
    readFileSync(new URL(`../public/data/${DATA_VERSION}/${file}`, import.meta.url), 'utf8'),
  ) as T;
}

describe('airport data', () => {
  const coords = data<Record<string, [number, number]>>('coords.json');
  const airports = data<AirportRow[]>('airports.json');

  it('has the same airports in both files, with a code, name and country', () => {
    expect(airports.map(([code]) => code)).toEqual(Object.keys(coords));
    airports.forEach(([code, name, , country]) => {
      expect(code).toMatch(/^[A-Z]{3}$/);
      expect(name).not.toBe('');
      expect(country).toMatch(/^[A-Z]{2}$/);
    });
  });

  it('has coordinates in range, Prague where it belongs', () => {
    Object.values(coords).forEach(([lat, lon]) => {
      expect(Math.abs(lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(lon)).toBeLessThanOrEqual(180);
    });
    expect(coords['PRG']![0]).toBeCloseTo(50.1, 1);
    expect(coords['PRG']![1]).toBeCloseTo(14.26, 1);
  });
});

describe('translate', () => {
  it('fills values and falls back to English for an unknown locale', () => {
    expect(translate('xx', 'footer.versions', { methodology: '1', data: '2' }))
      .toBe('Methodology 1 · data version 2 · No offsets · No tracking');
  });
});
