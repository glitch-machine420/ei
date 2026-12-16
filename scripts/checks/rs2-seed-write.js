(async()=>{ const w=(ms)=>new Promise(r=>setTimeout(r,ms)); 
 localStorage.setItem('ei-session-v1', JSON.stringify({version:1,savedAt:new Date().toISOString(),state:{
  id:'run-20261216090000',task:'Create a file notes/hello.txt saying hello',mode:'build',phase:'awaiting_write',statusLine:'1 change awaiting your review \u2014 nothing applied yet',planStatus:'approved',
  messages:[{role:'assistant',text:'I can create that file as one small change, then verify it.'}],
  plan:{title:'Create a greeting file',rationale:'A small, safe first change.',steps:[{id:'s1',text:'Write notes/hello.txt with a short greeting'},{id:'s2',text:'Verify the file exists after writing'}]},
  writes:[{id:'w1',status:'proposed',diff:{path:'notes/hello.txt',created:true,hunks:[{oldStart:0,oldLines:0,newStart:1,newLines:2,lines:['+Hello from "e"i.','+This file exists because you approved it.']}]}}],
  planWrites:[],toolResults:[],retrievedIds:[],
  dod:[{id:'plan',label:'Plan approved by owner',status:'pass'},{id:'applied',label:'Change applied from an approved diff',status:'pending'},{id:'verified',label:'Change verified by a machine check',status:'unverified'}]}}));
 location.reload(); return 'seeded+reloading';
 document.activeElement?.blur(); return 'ok'; })()