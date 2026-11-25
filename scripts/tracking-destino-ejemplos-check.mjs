import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const luminancia = rgb => rgb.map(v => {
  v /= 255;
  return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
}).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);

export async function comprobar({page, url, out, root}) {
  const files = [
    'app/studio/(app)/tracking/[id]/_components/ChangeDestinationModal.tsx',
    'app/studio/(app)/tracking/[id]/_components/ShipmentExamples.module.css',
    'scripts/tracking-acciones-ejemplos-fixture.mjs',
    'scripts/tracking-destino-ejemplos-check.mjs',
    'scripts/fixtures/tracking-acciones-ejemplos.tsx',
  ];
  const hashes = Object.fromEntries(files.map(file => [file,
    createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')]));
  const cases = [], payloads = [];
  for (const theme of ['light', 'dark']) for (const width of [320, 390]) {
    await page.setViewportSize({width, height:960});
    await page.goto(url + '/?caso=destino');
    await page.addStyleTag({content: `
      @font-face{font-family:Nunito;src:url('/@fs/${root.replaceAll('\\', '/')}/lib/font-files/nunito-sans-latin-wght.woff2')}
      @font-face{font-family:Sora;src:url('/@fs/${root.replaceAll('\\', '/')}/lib/font-files/sora-latin-wght.woff2')}
      :root{--font-archivo:Nunito;--font-archivo-black:Sora}body{margin:0}
    `});
    await page.evaluate(t => document.documentElement.dataset.theme = t, theme);
    await page.locator('#cd-gps').waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const [id, text, example] of [
      ['cd-new-dest', 'Valencia', 'Ej.: Valencia'],
      ['cd-gps', '10.4806, -66.9036', 'Coordenadas o enlace de Maps'],
    ]) {
      const field = page.locator('#' + id);
      assert.equal(await field.inputValue(), '');
      assert.equal(await field.getAttribute('placeholder'), example);
      const measure = await field.evaluate(e => {
        const style = getComputedStyle(e), hint = getComputedStyle(e, '::placeholder');
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.font = `${hint.fontStyle} ${hint.fontWeight} ${hint.fontSize} ${hint.fontFamily}`;
        const textWidth = ctx.measureText(e.placeholder).width + Math.max(0, e.placeholder.length - 1) * (parseFloat(hint.letterSpacing) || 0);
        return {textWidth, usefulWidth: e.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
          hintStyle: hint.fontStyle, valueStyle: style.fontStyle, color: hint.color,
          background: style.backgroundColor, font:ctx.font, rect:e.getBoundingClientRect().toJSON()};
      });
      assert.equal(measure.hintStyle, 'italic');
      assert.equal(measure.valueStyle, 'normal');
      assert.ok(measure.textWidth <= measure.usefulWidth, JSON.stringify({theme, width, id, measure}));
      assert.ok(measure.rect.left >= 0 && measure.rect.right <= width);
      const fg = measure.color.match(/\d+/g).map(Number), bg = measure.background.match(/\d+/g).map(Number);
      const contrast = (Math.max(luminancia(fg), luminancia(bg)) + .05) / (Math.min(luminancia(fg), luminancia(bg)) + .05);
      assert.ok(contrast >= 4.5);
      await field.focus();
      await page.keyboard.type(text);
      assert.equal(await field.inputValue(), text);
      assert.equal(await field.evaluate(e => getComputedStyle(e).fontStyle), 'normal');
      await page.screenshot({path:path.join(out, `${theme}-${width}-${id}-escrito.png`)});
      await field.fill('');
      assert.equal(await field.inputValue(), '');
      assert.equal(await field.evaluate(e => e.matches(':placeholder-shown')), true);
      await page.screenshot({path:path.join(out, `${theme}-${width}-${id}-vaciado.png`)});
      cases.push({theme, width, id, contrast, ...measure});
    }
    // Los envíos son llamadas al doble en memoria; no se contacta Maps ni servicios.
    for (const gps of ['10.4806, -66.9036', 'https://maps.app.goo.gl/fixture']) {
      await page.locator('#cd-new-dest').fill('Valencia');
      await page.locator('#cd-gps').fill(gps);
      await page.locator('#cd-fee').fill('0');
      await page.locator('#cd-reason').fill('Motivo ficticio de prueba');
      await page.getByRole('button', {name:'Continuar →', exact:true}).click();
      await page.getByRole('button', {name:'Confirmar cambio', exact:true}).click();
      await page.locator('#cd-gps').waitFor();
      const call = await page.evaluate(() => window.calls.filter(c => c.name === 'changeDestination').at(-1));
      assert.deepEqual(call.args, ['fixture', {newDestination:'Valencia', newGps:gps, fee:0, reason:'Motivo ficticio de prueba'}]);
      payloads.push({theme, width, call});
    }
  }
  return {base:execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim(), hashes, cases, payloads};
}
