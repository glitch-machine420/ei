(async()=>{ const w=(ms)=>new Promise(r=>setTimeout(r,ms)); 
 document.querySelector('[data-brain-back]')?.click(); await w(700);
 document.querySelector('[data-view="list"]')?.click(); await w(800);
 const sw=document.querySelector('[data-theme-set="obsidian"]'); if(sw) sw.click(); await w(800);
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})); await w(700);
 return document.documentElement.getAttribute('data-theme')||'(default)';
 document.activeElement?.blur(); return 'ok'; })()