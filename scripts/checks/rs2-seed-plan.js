(async()=>{ const w=(ms)=>new Promise(r=>setTimeout(r,ms)); 
 localStorage.setItem('ei-session-v1', JSON.stringify({version:1,savedAt:new Date().toISOString(),state:{
  id:'run-20261216090000',task:'Create a file notes/hello.txt saying hello',mode:'build',phase:'awaiting_plan',statusLine:'plan ready \u2014 waiting for your approval',planStatus:'none',
  messages:[{role:'assistant',text:'I can create that file as one small change, then verify it. Detail: see [lib-0001] for the saved page.'}],
  plan:{title:'Create a greeting file',rationale:'A small, safe first change that shows the plan, the write gate and the done checklist.',steps:[{id:'s1',text:'Write notes/hello.txt with a short greeting'},{id:'s2',text:'Verify the file exists after writing'}]},
  writes:[],planWrites:[],toolResults:[],retrievedIds:[],
  dod:[{id:'plan',label:'Plan approved by owner',status:'pending'},{id:'applied',label:'Change applied from an approved diff',status:'pending'},{id:'verified',label:'Change verified by a machine check',status:'unverified'}]}}));
 location.reload(); return 'seeded+reloading';
 document.activeElement?.blur(); return 'ok'; })()