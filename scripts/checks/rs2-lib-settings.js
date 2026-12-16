(async()=>{ const w=(ms)=>new Promise(r=>setTimeout(r,ms)); 
 document.querySelector('[data-lib-open-close]')?.click(); await w(600);
 document.querySelector('[data-lib-settings-toggle]')?.click(); await w(1500);
 document.activeElement?.blur(); return 'ok'; })()