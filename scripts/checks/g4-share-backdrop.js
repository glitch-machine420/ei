(async()=>{const wait=(ms)=>new Promise(r=>setTimeout(r,ms));const until=async(fn,ms=12000)=>{const end=Date.now()+ms;while(Date.now()<end){const v=fn();if(v)return v;await wait(150);}return null;};
await until(()=>document.querySelector('[data-testid="share-sheet"]'));
const wrap=document.querySelector('.ei-sheet-wrap');
wrap?.dispatchEvent(new MouseEvent('click',{bubbles:true}));
await wait(700);
return JSON.stringify({snackAfterBackdrop:Boolean(document.querySelector('[data-testid="share-snack"]')), sheetGone:!document.querySelector('[data-testid="share-sheet"]')});})()
