(async()=>{ const w=(ms)=>new Promise(r=>setTimeout(r,ms)); 
 document.querySelector('[data-view="list"]')?.click(); await w(800);
 document.querySelector('[data-view="brain"]')?.click(); await w(1500);
 document.activeElement?.blur(); return 'ok'; })()