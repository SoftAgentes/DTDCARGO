import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { test } from 'node:test';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const source = readFileSync(resolve(root, 'app/studio/_components/EstadoNoDisponible.tsx'), 'utf8');
// Contrato de fuente: no demuestra selección de límites, status ni DOM de Next.
function contrato(text) {
 assert.match(text, /href="\/studio"/);
 assert.doesNotMatch(text, /router\.back|history\.|useParams|useSearchParams|error\.(message|stack|digest)|dangerouslySetInnerHTML/);
 assert.doesNotMatch(text, /href="(?:\/entrar|\/|\/studio\/(?:clientes|embarques|admin))"/);
 assert.match(text, /Contenido no disponible/);
 assert.match(text, /aria-labelledby="studio-no-disponible-titulo"/);
}
test('pieza local ofrece salida interna fija sin recibir detalles del recurso', () => contrato(source));
test('el oráculo detecta mutante de salida pública, sin cambiar el oráculo', () => {
 assert.throws(() => contrato(source.replace('href="/studio"', 'href="/entrar"')));
});
