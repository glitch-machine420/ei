(async()=>{const wait=(ms)=>new Promise(r=>setTimeout(r,ms));const until=async(fn,ms=12000)=>{const end=Date.now()+ms;while(Date.now()<end){const v=fn();if(v)return v;await wait(150);}return null;};
await until(()=>document.querySelector('[data-testid="share-sheet"]'));
history.back();
await wait(800);
return JSON.stringify({snackAfterBack:Boolean(document.querySelector('[data-testid="share-snack"]')), sheetGone:!document.querySelector('[data-testid="share-sheet"]')});})()
