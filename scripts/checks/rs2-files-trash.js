(async()=>{ const w=(ms)=>new Promise(r=>setTimeout(r,ms)); 
 document.querySelector('[data-action="toggle-trash"]')?.click(); await w(1500);
 document.activeElement?.blur(); return 'ok'; })()