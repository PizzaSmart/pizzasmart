/* T4-06 · CP-15: revisión responsive automática (Chromium emulado a 375, 768 y 1280 px).
 * Uso: con el frontend en modo demo (VITE_MODO_DEMO=true npm run dev -- --port 5199) y playwright instalado:
 *   node docs/sprint4/revision_responsive.cjs http://localhost:5199 [carpeta-de-capturas]
 * Por cada pantalla informa: desborde horizontal (px), controles táctiles < 32 px y textos < 11 px visibles.
 * No sustituye la prueba en un celular real. */
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5199';
const OUT = process.argv[3] || null;
const VISTAS = [['móvil 375', 375, 740], ['tableta 768', 768, 1024], ['escritorio 1280', 1280, 800]];

async function medir(p) {
  return p.evaluate(() => {
    const de = document.documentElement;
    const visible = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.left < de.clientWidth; };
    const peq = [...document.querySelectorAll('button,a[href],input,select')].filter((e) => visible(e) && (e.getBoundingClientRect().height < 32)).length;
    const txt = [...document.querySelectorAll('body *')].filter((e) => visible(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 11).length;
    return { desborde: Math.max(0, de.scrollWidth - de.clientWidth), pequenos: peq, textoMenor11: txt };
  });
}
async function entrar(p, rol) {
  await p.goto(BASE + '/');
  await p.getByRole('button', { name: /Ingresar|Iniciar sesión/i }).first().click();
  await p.getByRole('button', { name: new RegExp(rol, 'i') }).first().click();
  await p.getByRole('button', { name: /^Iniciar sesión/ }).last().click();
  await p.waitForTimeout(800);
}
(async () => {
  const b = await chromium.launch();
  const filas = [];
  for (const [vista, w, h] of VISTAS) {
    for (const [rol, rutas] of [
      [null, ['/', '/menu', '/pizza/4']],
      ['Cliente', ['/mis-pedidos']],
      ['Empleado', ['/panel/pedidos']],
      ['Administrador', ['/panel/pedidos', '/panel/productos', '/panel/ventas']],
    ]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      const errores = [];
      p.on('pageerror', (e) => errores.push(e.message));
      if (rol) await entrar(p, rol);
      for (const ruta of rutas) {
        await p.goto(BASE + ruta); await p.waitForTimeout(700);
        const m = await medir(p);
        filas.push({ vista, rol: rol || 'visitante', ruta, ...m, errores: errores.length });
        if (OUT) await p.screenshot({ path: `${OUT}/${vista.split(' ')[0]}_${(rol || 'visitante')}_${ruta.replace(/\W+/g, '_')}.png` });
      }
      await ctx.close();
    }
  }
  await b.close();
  console.log('vista | rol | ruta | desborde px | controles <32px | textos <11px | errores JS');
  for (const f of filas) console.log(`${f.vista} | ${f.rol} | ${f.ruta} | ${f.desborde} | ${f.pequenos} | ${f.textoMenor11} | ${f.errores}`);
  process.exit(filas.some((f) => f.desborde > 0 || f.errores > 0) ? 1 : 0);
})();
