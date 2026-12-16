(async()=>{ const w=(ms)=>new Promise(r=>setTimeout(r,ms)); 
 document.querySelector('[data-lib-settings-toggle]')?.click(); await w(800);
 document.querySelector('[data-lib-composer-open]')?.click(); await w(1200);
 document.activeElement?.blur(); return 'ok'; })()