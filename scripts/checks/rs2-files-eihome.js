(async()=>{ const w=(ms)=>new Promise(r=>setTimeout(r,ms)); 
 location.hash='#/files'; await w(3000);
 const row=[...document.querySelectorAll('[data-dir]')].find(e=>e.dataset.dir==='ei-home'); if(row) row.click(); await w(2000);
 document.activeElement?.blur(); return 'ok'; })()