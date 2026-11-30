(async () => {
  await document.fonts.ready;
  const results = [];
  for (const name of ['Cohort', 'Course', 'CourseEditor', 'Enrollment', 'Lesson', 'Module']) {
    document.querySelector('[role=dialog] header button')?.click();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    [...document.querySelectorAll('nav button')].find(button => button.textContent === name).click();
    await new Promise(resolve => setTimeout(resolve, 100));
    const panel = document.querySelector('[role=dialog]');
    if (!panel) throw Error(`No se montó ${name}`);
    const rect = panel.getBoundingClientRect();
    const footer = panel.querySelector('footer');
    const clipped = [...panel.querySelectorAll('input,select,textarea,button,label,footer')].filter(el => {
      const r = el.getBoundingClientRect();
      return r.width && (r.left < rect.left - 1 || r.right > rect.right + 1);
    }).map(el => el.tagName + ':' + (el.textContent || el.getAttribute('placeholder')));
    results.push({ name, viewport: innerWidth, width: rect.width, scrollWidth: panel.scrollWidth,
      clientWidth: panel.clientWidth, clipped, footer: !!footer,
      footerBottom: footer?.getBoundingClientRect().bottom ?? null,
      footerVisible: footer ? footer.getBoundingClientRect().bottom <= innerHeight + 1 : null,
      submitForm: panel.querySelector('button[type=submit]')?.form?.id ?? null,
      font: getComputedStyle(panel).fontFamily,
      loaded: name !== 'CourseEditor' || panel.textContent.includes('Curso ficticio') });
  }
  return results;
})()
