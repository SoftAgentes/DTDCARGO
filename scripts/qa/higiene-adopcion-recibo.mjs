// Recibo puntual: requiere historia completa; no es gate permanente.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const base={base:'60d2a7a14925731f7df15b242b6d98fda4b8ceb1'};
test('siete sustituciones exactas y ninguna otra edición de producto', () => {
  let changes = 0;
  for (const name of ['AgendaView','CalendarClient','CalendarLegend','EventChip','MonthView','UpcomingHolidaysCard']) {
    const file = `app/studio/(app)/calendario/_components/${name}.tsx`;
    const original = execFileSync('git', ['show', `${base.base}:${file}`], { encoding: 'utf8' });
    const expected = original.replace(/borderRadius: (3|10)(?=,)/g, (_, n) => { changes++; return `borderRadius: "var(--r-${n === '3' ? 'xs' : 'lg'})"`; });
    assert.equal(fs.readFileSync(file, 'utf8').replaceAll('\r\n','\n'), expected.replaceAll('\r\n','\n'));
  }
  assert.equal(changes, 7);
});
