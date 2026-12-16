(async()=>{ const w=(ms)=>new Promise(r=>setTimeout(r,ms)); 
 const ta=document.querySelector('#ei-task'); ta.value='Create a file notes/hello.txt saying hello'; ta.dispatchEvent(new Event('input',{bubbles:true})); await w(300);
 document.querySelector('[data-action="run"]')?.click(); await w(3500);
 document.activeElement?.blur(); return 'ok'; })()