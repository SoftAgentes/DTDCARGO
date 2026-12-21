(async () => {
 const pause = ms => new Promise(r=>setTimeout(r,ms));
 const out=[];
 for(const name of ['Cohort','Course','CourseEditor','Enrollment','Lesson','Module']) {
  const trigger=[...document.querySelectorAll('nav button')].find(b=>b.textContent===name);
  for(const exit of ['Cancelar','Escape','exterior']) {
   trigger.focus(); trigger.click(); await pause(100);
   const panel=document.querySelector('[role=dialog]');
   const initial=document.activeElement;
   const row={name,exit,initialTag:initial.tagName,initialIsInput:initial===panel.querySelector('input'),initialIsPanel:initial===panel};
   const outside=document.createElement('button'); outside.textContent='Portal ficticio'; document.body.append(outside);
   if(exit==='exterior') { outside.focus(); await pause(100); row.exteriorRespected=document.activeElement===outside; }
   if(exit==='Cancelar' && panel.querySelector('footer')) [...panel.querySelectorAll('footer button')].find(b=>b.textContent==='Cancelar').click();
   else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
   await pause(100); row.closed=!document.querySelector('[role=dialog]'); row.restored=document.activeElement===trigger; outside.remove(); out.push(row);
  }
 }
 return out;
})()
