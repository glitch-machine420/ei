(async()=>{ const w=(ms)=>new Promise(r=>setTimeout(r,ms)); 
 document.querySelector('[data-view="list"]')?.click(); await w(800);
 document.querySelector('[data-open]')?.click(); await w(2000);
 document.activeElement?.blur(); return 'ok'; })()