import { expect, test } from 'vitest';
import { salvarPdf } from './pdf';

test('avisa quando o navegador não deixa abrir a folha', () => {
  window.open = () => null;
  expect(() => salvarPdf('2026-12', [], [])).toThrow('não deixou abrir');
});
