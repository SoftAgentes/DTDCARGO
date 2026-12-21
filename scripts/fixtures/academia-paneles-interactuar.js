(async () => {
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const results = [];
  document.querySelector('[role=dialog] header button')?.click();
  await pause(100);
  for (const name of ['Cohort', 'Course', 'CourseEditor', 'Enrollment', 'Lesson', 'Module']) {
    const trigger = [...document.querySelectorAll('nav button')].find(button => button.textContent === name);
    trigger.focus(); trigger.click(); await pause(100);
    const panel = document.querySelector('[role=dialog]');
    const record = {name, initialFocusInside: panel.contains(document.activeElement)};
    const submit = panel.querySelector('button[type=submit]');
    if (submit) {
      const input = panel.querySelector('input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Práctica ficticia');
      input.dispatchEvent(new Event('input', {bubbles:true}));
      await pause(100);
      record.submitEnabled = !submit.disabled;
      record.htmlAssociation = submit.form === panel.querySelector('form');
      submit.click(); await pause(100);
      record.pendingBlocksButtons = [...panel.querySelectorAll('button')].every(button => button.disabled);
      document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape',bubbles:true}));
      await pause(100);
      record.pendingBlocksEscape = document.querySelector('[role=dialog]') === panel;
      await pause(1600);
      record.fakeErrorVisible = panel.textContent.includes('Respuesta ficticia');
      record.pendingEnded = !panel.querySelector('header button').disabled;
      const cancel = [...panel.querySelectorAll('footer button')].find(button=>button.textContent==='Cancelar');
      record.cancelType = cancel.type;
      cancel.click(); await pause(100);
      record.cancelCloses = !document.querySelector('[role=dialog]');
      record.cancelRestoresFocus = document.activeElement === trigger;
      trigger.focus(); trigger.click(); await pause(100);
    }
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape',bubbles:true}));
    await pause(100);
    record.escapeCloses = !document.querySelector('[role=dialog]');
    record.escapeRestoresFocus = document.activeElement === trigger;
    results.push(record);
  }
  if (results.some(row => Object.entries(row).some(([key,value])=>key!=='name' && key!=='cancelType' && value!==true))) throw Error(JSON.stringify(results));
  return results;
})()
