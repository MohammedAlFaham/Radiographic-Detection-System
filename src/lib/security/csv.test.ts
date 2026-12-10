import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, toCsv } from './csv.ts';

test('CSV helper neutralizes formula prefixes, including after spaces and controls', () => {
  for (const value of ['=1+1', ' +SUM(A1:A2)', '\t=cmd|', '\r-1+2', '\uFEFF@SUM(A1)']) {
    assert.ok(csvCell(value).startsWith('"\''), value);
  }
});

test('CSV helper quotes ordinary values and escapes embedded quotes', () => {
  assert.equal(csvCell('NeuroForge'), '"NeuroForge"');
  assert.equal(csvCell('Doe, Jane'), '"Doe, Jane"');
  assert.equal(csvCell('A "quoted" note'), '"A ""quoted"" note"');
  assert.equal(csvCell(null), '""');
  assert.equal(toCsv(['name'], [['Patient-free note']]), '"name"\r\n"Patient-free note"');
});
