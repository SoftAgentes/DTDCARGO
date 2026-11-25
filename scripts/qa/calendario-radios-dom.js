// Expresión para orca eval; solo fixture local ficticio.
(async () => {
  await document.fonts.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const identity = element => {
    const parts = [];
    for (let e = element; e && e !== document.body; e = e.parentElement) {
      parts.unshift(e.tagName.toLowerCase() + ':' + (Array.from(e.parentElement?.children || []).indexOf(e) + 1));
    }
    return { path: parts.join('/'), tag: element.tagName, site: element.dataset.f9Site || null, title: element.title || null, text: element.textContent, role: element.getAttribute('role') };
  };
  const rect = e => { const r = e.getBoundingClientRect(); return { x:r.x, y:r.y, width:r.width, height:r.height }; };
  const elements = [...document.querySelectorAll('[data-f9-site]')].map(e => {
    const c = getComputedStyle(e);
    return { ...identity(e), rect:rect(e), radii:[c.borderTopLeftRadius,c.borderTopRightRadius,c.borderBottomRightRadius,c.borderBottomLeftRadius], font:c.font, color:c.color, background:c.backgroundColor, padding:c.padding, border:c.border, display:c.display, overflow:c.overflow };
  });
  const layout = [...document.querySelectorAll('main *')].map(e => ({ ...identity(e), rect:rect(e), scrollWidth:e.scrollWidth, scrollHeight:e.scrollHeight }));
  return { theme:document.documentElement.dataset.theme, density:document.documentElement.dataset.density, view:document.querySelector('[aria-label="Vista del calendario"] [aria-selected="true"]')?.textContent.trim(), viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio}, fonts:[...document.fonts].map(f=>({family:f.family,status:f.status})), bodyFont:getComputedStyle(document.body).fontFamily, tokens:{xs:getComputedStyle(document.documentElement).getPropertyValue('--r-xs').trim(),lg:getComputedStyle(document.documentElement).getPropertyValue('--r-lg').trim()}, elements, layout, scroll:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight} };
})()
