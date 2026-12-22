{
const URL_='https://cmcdyjqcuwapblnvbhgg.supabase.co',KEY='sb_publishable_JgeCY7uuQaFShJ_fmTxJmQ_LZ414BM4';
const $=i=>document.getElementById(i),box=$('scroll'),log=$('log'),msg=$('msg');
const load=k=>{try{return localStorage.getItem(k)||''}catch{return''}},save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const rnd=n=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
let key=load('chat-key');if(!key){key=rnd(24);save('chat-key',key)}
const tab=rnd(9),sb=supabase.createClient(URL_,KEY,{auth:{persistSession:false,autoRefreshToken:false},realtime:{worker:true}});
let nick=load('chat-name'),lobby,lobbyUp=false,homeBusy=false,homeAt=0,homeTimer,waiting=new Set();
let R=null,ch=null,live=false,here=[],quick=new Map(),pend=[],els=new Map(),readBy=new Map(),limit=100,first=true,reading=false,again=false,seenAt='',readTimer,typing=false,typeTimer,told=0,typers=new Map(),gen=0,savedId='',castAt='';

const rpc=(f,a)=>sb.rpc(f,{p_key:key,...a}).then(r=>r,e=>({error:{message:String(e)}}));
const list=a=>a.length<3?a.join(' and '):a[0]+' and '+(a.length-1)+' others';
const verb=a=>a.length>1?' are ':' is ';
let toastTimer;const toast=t=>{$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,5000)};
const pretty=c=>c.length===8?c.slice(0,4)+'-'+c.slice(4):c;
const tidy=s=>{s=s.trim();if(s.includes('#'))s=s.split('#').pop();if(/^[A-Za-z0-9_-]{22,64}$/.test(s))return s;s=s.replace(/[\s-]/g,'').toUpperCase();return/^[A-Z0-9]{8}$/.test(s)?s:''};
const link=()=>location.origin+location.pathname+'#'+R.code;
const show=v=>['start','home','chat'].forEach(i=>$(i).hidden=i!==v);
const shout=(event,room)=>{if(lobbyUp)lobby.send({type:'broadcast',event,payload:{room}})};

/* Which screen to show: the address after # is a chat code */
async function route(){
  leaveRoom();const c=tidy(location.hash.slice(1));
  if(!nick){show('start');$('sh').textContent=c?'You’re invited to chat':'Live chat';$('sp').textContent=c?'Type your name to join. No account needed.':'Type your name to start. No account needed.';$('sgo').textContent=c?'Join chat':'Continue';$('sname').focus();return}
  if(!lobby)openLobby();
  if(!c){show('home');$('who').textContent=nick;$('title').placeholder=(nick+'’s chat').slice(0,40);home();return}
  const g=gen;show('chat');$('ct').textContent='Live chat';status();screen('Opening the chat','This takes a moment.');paint();
  const{data,error}=await rpc('lc_enter',{p_name:nick,p_code:c});if(g!==gen)return;
  if(error){const m=error.message;
    if(/no chat|removed|chat full/.test(m)){go('');toast(/removed/.test(m)?'The host removed you from that chat.':/full/.test(m)?'That chat is full.':'No chat has that code. Check it and try again.');return}
    screen('Can’t reach the chat','Check your internet connection. This page keeps trying.');setTimeout(()=>{if(g===gen)route()},4000);return}
  enter(data)}
function go(c){const h=c?'#'+c:location.pathname+location.search;if(location.hash.slice(1)!==c)history.pushState(null,'',h);route()}
addEventListener('popstate',route);

/* Home */
function openLobby(){
  lobby=sb.channel('lobby');
  lobby.on('broadcast',{event:'list'},()=>soon()).on('broadcast',{event:'room'},({payload:p})=>{soon();if(R&&p?.room===R.id)refresh()})
    .subscribe(s=>{lobbyUp=s==='SUBSCRIBED';if(lobbyUp)soon()})}
function soon(){if($('home').hidden||homeTimer)return;homeTimer=setTimeout(()=>{homeTimer=0;home()},Math.max(150,1500-(Date.now()-homeAt)))}
async function home(){
  if(homeBusy||$('home').hidden)return;homeBusy=true;homeAt=Date.now();await seenDone;
  const{data,error}=await rpc('lc_home',{});homeBusy=false;
  if(error){for(const i of['nomine','noopen'])if(!$(i).hidden)$(i).textContent='Can’t load the chats. Check your connection.';return}
  for(const r of data.mine)if(waiting.delete(r.id))toast('You’re in! Open “'+r.title+'” to start chatting.');
  $('mine').replaceChildren(...data.mine.map(r=>{
    const n=[r.requests?r.requests+(r.requests>1?' people want':' person wants')+' to join':'',r.unread?r.unread+' new':''].filter(Boolean).join(', ');
    const s=el('small');if(n)s.append(el('span',{className:'n',textContent:n}));
    else s.textContent=r.last?(r.last.mine?'You':r.last.name)+': '+r.last.body:'No messages yet';
    return el('li',{},el('div',{},el('b',{textContent:r.title}),s),el('button',{className:'red',textContent:'Open',ariaLabel:'Open '+r.title,onclick:()=>go(r.code)}))}));
  $('nomine').hidden=!!data.mine.length;$('nomine').textContent='Chats you create or join show up here.';
  $('open').replaceChildren(...data.open.map(r=>{
    if(r.status==='asked')waiting.add(r.id);else if(r.status==='declined')waiting.delete(r.id);
    const b=el('button',{textContent:r.status==='asked'?'Waiting…':r.status==='declined'?'Not accepted':'Ask to join',disabled:!!r.status,ariaLabel:(r.status?'':'Ask to join ')+(r.status?({asked:'Waiting for the host of ',declined:'Not accepted to '})[r.status]:'')+r.title,
      onclick:async()=>{b.disabled=true;b.textContent='Asking…';const{error}=await rpc('lc_ask',{p_name:nick,p_room:r.id});
        if(error){toast('That didn’t go through. Try again.');home();return}waiting.add(r.id);b.textContent='Waiting…';shout('room',r.id);toast('The host has been asked. You’ll get in when they accept.')}});
    return el('li',{},el('div',{},el('b',{textContent:r.title}),el('small',{textContent:(r.host_name?'Hosted by '+r.host_name+', ':'')+r.people+(r.people===1?' person':' people')})),b)}));
  $('noopen').hidden=!!data.open.length;$('noopen').textContent='No open chats right now. Start one above.'}

/* Photos and videos */
/* Public visitor key, needed to call the clean-up function */
const ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNtY2R5anFjdXdhcGJsbnZiaGdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5MTQ1MzIsImV4cCI6MjExMzQ5MDUzMn0.06semBGJlMSpFj3KF85DieVYE26fYbUWVuQF9s96zfM';
const FILES=URL_+'/storage/v1/object/public/chat/',MAX=50*1024*1024;let tray=[];
const okFile=f=>f&&/^[0-9a-f]{64}\.(jpg|png|webp|gif|mp4|webm|mov)$/.test(f.path)&&['photo','video'].includes(f.kind)&&f.w>0&&f.h>0?{path:f.path,kind:f.kind,w:+f.w,h:+f.h}:null;
const srcOf=f=>f.local||FILES+f.path;
const tidyUp=()=>fetch(URL_+'/functions/v1/chat-cleanup',{method:'POST',headers:{apikey:ANON,authorization:'Bearer '+ANON}}).catch(()=>{});
const until=(e,ok,ms)=>new Promise((y,n)=>{e['on'+ok]=()=>y(e);e.onerror=()=>n(new Error('open'));setTimeout(()=>n(new Error('open')),ms)});
/* Photos are shrunk to 2048px, which makes them send fast and drops hidden details such as location */
async function prepare(file){
  if(/^video\//.test(file.type)||/\.(mp4|mov|webm|m4v)$/i.test(file.name)){
    if(file.size>MAX)throw new Error('big');
    const type=file.type==='video/webm'?'video/webm':file.type==='video/quicktime'||/\.mov$/i.test(file.name)?'video/quicktime':'video/mp4',local=URL.createObjectURL(file);
    const v=el('video',{preload:'metadata',muted:true,playsInline:true});let w=640,h=360;
    try{const p=until(v,'loadedmetadata',8000);v.src=local;await p;if(v.videoWidth){w=v.videoWidth;h=v.videoHeight}}catch{}
    return{blob:file,type,ext:{'video/webm':'webm','video/quicktime':'mov','video/mp4':'mp4'}[type],kind:'video',w,h,local}}
  const local=URL.createObjectURL(file),im=new Image();
  try{const p=until(im,'load',20000);im.src=local;await p}catch{URL.revokeObjectURL(local);throw new Error('open')}
  let w=im.naturalWidth,h=im.naturalHeight;
  if(file.type==='image/gif'){if(file.size>MAX)throw new Error('big');return{blob:file,type:'image/gif',ext:'gif',kind:'photo',w,h,local}}
  const k=Math.min(1,2048/Math.max(w,h));w=Math.max(1,Math.round(w*k));h=Math.max(1,Math.round(h*k));
  const c=el('canvas',{width:w,height:h}),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(im,0,0,w,h);
  const blob=await new Promise(y=>c.toBlob(y,'image/jpeg',.85));if(!blob)throw new Error('open');
  URL.revokeObjectURL(local);return{blob,type:'image/jpeg',ext:'jpg',kind:'photo',w,h,local:URL.createObjectURL(blob)}}
async function addFiles(fs){
  const g=gen;fs=[...fs];if(!R||!fs.length)return;
  if(tray.length+fs.length>10){toast('You can send up to 10 at a time.');fs=fs.slice(0,Math.max(0,10-tray.length))}
  $('add').disabled=true;
  for(const f of fs){try{const x=await prepare(f);if(g!==gen){URL.revokeObjectURL(x.local);break}tray.push(x);drawTray()}
    catch(e){toast(e.message==='big'?'That file is over 50 MB. Try a shorter video.':'That file can’t be opened here. Try a JPG photo or an MP4 video.')}}
  $('add').disabled=false;if(matchMedia('(hover:hover)').matches)msg.focus()}
function drawTray(){
  $('tray').hidden=!tray.length;$('tray').replaceChildren(...tray.map(x=>{
    const b=el('button',{type:'button',ariaLabel:'Remove this '+x.kind,onclick:()=>{tray=tray.filter(t=>t!==x);URL.revokeObjectURL(x.local);drawTray()}});
    b.innerHTML='<svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" aria-hidden="true"><path d="m2 2 10 10M12 2 2 12"/></svg>';
    return el('li',{},x.kind==='video'?el('video',{src:x.local+'#t=0.1',muted:true,playsInline:true,preload:'metadata'}):el('img',{src:x.local,alt:'Photo to send'}),b)}));size()}
function sendFile(x,body){
  const m={id:crypto.randomUUID(),author:R.me,sending:true,name:nick,body,created_at:new Date().toISOString(),at:Date.now(),file:{kind:x.kind,w:x.w,h:x.h,local:x.local},x,pct:0};
  pend.push(m);paint();toEnd();return upload(m,R,gen)}
async function upload(m,room,g){
  const x=m.x,bad=why=>{m.sending=false;m.failed=true;if(g!==gen)return;paint();if(why)toast(why)};
  m.sending=true;m.failed=false;m.pct=0;if(g===gen)paint();
  if(!m.up){
    const{data,error}=await rpc('lc_file',{p_room:room.id,p_kind:x.kind,p_ext:x.ext,p_w:x.w,p_h:x.h});if(m.off)return;
    if(error)return bad(/storage full/.test(error.message)?'The chat’s storage is full. Delete some old photos or videos first.':/too fast/.test(error.message)?'That’s a lot of files. Wait a while and try again.':'Not sent. Check your connection and try again.');
    const ok=await new Promise(y=>{const q=m.xhr=new XMLHttpRequest();q.open('POST',URL_+'/storage/v1/object/chat/'+data.path);q.setRequestHeader('apikey',KEY);q.setRequestHeader('authorization','Bearer '+KEY);q.setRequestHeader('content-type',x.type);q.setRequestHeader('cache-control','max-age=3600');
      q.upload.onprogress=e=>{if(e.lengthComputable){m.pct=Math.round(e.loaded/e.total*100);if(g===gen)progress(m)}};q.onload=()=>y(q.status<300);q.onerror=q.onabort=()=>y(false);q.send(x.blob)});
    if(m.off)return;if(!ok)return bad('Not sent. Check your connection and try again.');m.up=data}
  const put=()=>rpc('lc_send',{p_room:room.id,p_name:m.name,p_body:m.body,p_id:m.id,p_file:m.up.id});
  let r=await put();if(r.error&&!r.error.code){await new Promise(y=>setTimeout(y,700));r=await put()}
  if(r.error)return bad(/too fast/.test(r.error.message)?'Too many messages at once. Wait a few seconds and try again.':'Not sent. Check your connection and try again.');
  m.sending=false;m.created_at=r.data;m.at=Date.now();m.file={...m.file,path:m.up.path};if(g!==gen)return;
  cast('msg',{id:m.id,author:m.author,name:m.name,body:m.body,file:{path:m.up.path,kind:x.kind,w:x.w,h:x.h}});paint();later(1500)}
function progress(m){const e=els.get(m.id);if(!e)return;const i=e.querySelector('.bar i');if(i)i.style.width=m.pct+'%';e.querySelector('.st').lastChild.textContent=m.pct<100?'Sending '+m.pct+'%':'Finishing…'}
function dropPending(m){m.off=true;m.xhr?.abort();pend=pend.filter(p=>p!==m);paint()}
function picture(d){
  const f=d.file,s=Math.min(280/f.w,340/f.h),w=Math.max(120,Math.round(f.w*s)),src=srcOf(f);let p;
  if(f.kind==='video'){const v=el('video',{controls:true,playsInline:true,preload:'metadata',src:src+'#t=0.1'});p=el('div',{className:'pic'},v);w<220&&(p.style.minWidth='220px');
    v.onerror=()=>{p.style.aspectRatio='';p.replaceChildren(el('p',{},'This video can’t play in your browser. ',el('a',{href:src,target:'_blank',rel:'noopener',textContent:'Open it'})))}}
  else{const im=el('img',{src,alt:'Photo from '+d.name});p=el('button',{type:'button',className:'pic',ariaLabel:'Open photo from '+d.name,onclick:()=>{$('vimg').src=im.src;$('vimg').alt=im.alt;$('vopen').hidden=!f.path;$('vopen').href=f.path?FILES+f.path:'';$('view').showModal()}},im);
    im.onerror=()=>{p.style.aspectRatio='';p.replaceChildren(el('p',{textContent:'This photo can’t be loaded.'}))}}
  p.style.width=w+'px';p.style.aspectRatio=f.w+'/'+f.h;return p}

/* Chat */
let seenDone=Promise.resolve();
function leaveRoom(){gen++;if(R&&seenAt&&savedId!==seenAt&&rows().filter(m=>m.author!==R.me).at(-1)?.id===seenAt)seenDone=rpc('lc_seen',{p_room:R.id,p_at:new Date().toISOString()});if(R&&typing)setTyping(false);if(ch)sb.removeChannel(ch);ch=null;live=false;R=null;here=[];quick.clear();pend=[];readBy.clear();typers.forEach(clearTimeout);typers.clear();
  log.replaceChildren();els.clear();limit=100;first=true;seenAt=castAt='';typing=false;clearTimeout(readTimer);tray.forEach(x=>URL.revokeObjectURL(x.local));tray=[];drawTray();$('view').close();$('jump').hidden=true;$('more').hidden=true;$('asks').replaceChildren();info(false);$('typing').hidden=true}
function enter(d){R=d;if(location.hash.slice(1)!==R.code)history.replaceState(null,'','#'+R.code);
  msg.value=load('draft-'+R.id);size();screen('No messages yet','Tap Invite to send your link or code to a friend.');connect();apply(d);if(matchMedia('(hover:hover)').matches)msg.focus()}
function apply(d){
  const moved=R.chan!==d.chan;R=d;if(location.hash.slice(1)!==R.code)history.replaceState(null,'','#'+R.code);if(moved)connect();
  const got=new Set(d.messages.map(m=>m.id));pend=pend.filter(p=>!got.has(p.id));
  for(const[k,q]of quick)if(got.has(k)||Date.now()-q.at>8000)quick.delete(k);
  $('more').hidden=d.messages.length<limit||limit>=1000;$('ct').textContent=R.title;
  $('asks').replaceChildren(...d.requests.map(q=>{const f=ok=>async()=>{li.querySelectorAll('button').forEach(b=>b.disabled=true);
      const{error}=await rpc('lc_decide',{p_room:R.id,p_author:q.author,p_ok:ok});if(error)toast('That didn’t go through. Try again.');shout('room',R?.id);ping();refresh()};
    const li=el('li',{},el('span',{textContent:q.name+' wants to join'}),el('button',{className:'red',textContent:'Accept',onclick:f(true)}),el('button',{className:'line',textContent:'Decline',onclick:f(false)}));return li}));
  $('code').textContent=pretty(R.code);$('code').className=R.code.length>8?'long':'';$('lrow').hidden=!R.host;$('clisted').checked=R.listed;
  if(!$('leave').dataset.sure)$('leave').textContent=R.host?'Delete this chat':'Leave this chat';
  $('people').replaceChildren(...d.members.map(m=>{const li=el('li',{},el('span',{textContent:m.name+(m.author===R.me?' (you)':'')+(m.host?', host':'')}));
    if(R.host&&m.author!==R.me){let sure;const b=el('button',{className:'line',textContent:'Remove',onclick:async()=>{if(!sure){sure=1;b.textContent='Remove and change code?';return}
      b.disabled=true;const{error}=await rpc('lc_remove',{p_room:R.id,p_author:m.author});if(error)toast('That didn’t go through. Try again.');else toast(m.name+' was removed. The old link and code no longer work.');ping();refresh()}});li.append(b)}return li}));
  paint();markSeen();status()}
async function refresh(){
  if(!R)return;if(reading){again=true;return}reading=true;const g=gen;
  const{data,error}=await rpc('lc_open',{p_room:R.id,p_limit:limit});reading=false;
  if(g===gen){if(!error)apply(data);else if(/not in chat/.test(error.message)){go('');toast('You’re no longer in that chat.')}}
  if(again){again=false;refresh()}}
const later=ms=>{clearTimeout(readTimer);readTimer=setTimeout(refresh,ms)};
const cast=(event,payload)=>{if(live)ch.send({type:'broadcast',event,payload})};
const ping=()=>cast('new',{});
function connect(){
  if(ch)sb.removeChannel(ch);live=false;
  const c=ch=sb.channel('r:'+R.chan,{config:{presence:{key:tab}}}),mineToo=f=>x=>{if(c===ch)f(x.payload||{})};
  c.on('broadcast',{event:'msg'},mineToo(m=>{
      const file=okFile(m.file);if(typeof m.id!=='string'||typeof m.body!=='string'||(!m.body&&!file)||m.author===R.me)return;
      stopType(m.author);const away=!bottom();
      quick.set(m.id.slice(0,40),{id:m.id.slice(0,40),author:String(m.author).slice(0,40),name:String(m.name||'Guest').slice(0,40),body:m.body.slice(0,4000),file,created_at:new Date().toISOString(),at:Date.now()});
      paint();if(away)$('jump').hidden=false;markSeen();later(500)}))
   .on('broadcast',{event:'undo'},mineToo(p=>{quick.delete(p.id);later(0)}))
   .on('broadcast',{event:'new'},mineToo(()=>refresh()))
   .on('broadcast',{event:'seen'},mineToo(p=>{if(p.a===R.me||typeof p.id!=='string')return;const all=rows(),i=all.findIndex(m=>m.id===p.id);
      for(let j=0;j<=i;j++)if(all[j].author===R.me){const s=readBy.get(all[j].id)||new Set();s.add(String(p.a));readBy.set(all[j].id,s)}paint()}))
   .on('broadcast',{event:'typing'},mineToo(p=>{const a=String(p.a).slice(0,40);if(a===R.me)return;stopType(a);
      if(p.on===true)typers.set(a,setTimeout(()=>{stopType(a);status()},5000));status()}))
   .on('presence',{event:'sync'},()=>{if(c!==ch)return;const m=new Map();for(const v of Object.values(c.presenceState())){const p=v.at(-1);if(p.a!==R.me)m.set(p.a,String(p.name||'Guest').slice(0,40))}here=[...m.values()];status()})
   .subscribe(s=>{if(c!==ch)return;live=s==='SUBSCRIBED';if(live){c.track({a:R.me,name:nick});castAt='';markSeen();if(!first)refresh()}else here=[];status()})}
const stopType=a=>{clearTimeout(typers.get(a));typers.delete(a)};
function status(){
  const h=$('here');if(!R){h.className='';h.textContent='Connecting…';return}
  const ty=[...typers.keys()].map(a=>R.members.find(m=>m.author===a)?.name||'Someone');
  h.className=live&&(here.length||ty.length)?'on':'';
  h.textContent=!live?'Connecting…':ty.length?list(ty)+verb(ty)+'typing…':here.length?list(here)+verb(here)+'here now':'No one else is here right now';
  const stick=bottom(),was=$('typing').hidden;$('typing').hidden=!ty.length;$('typing').querySelector('span').textContent=ty.length?list(ty)+verb(ty)+'typing…':'';if(ty.length&&was&&stick)toEnd()}
function setTyping(v){clearTimeout(typeTimer);if(v)typeTimer=setTimeout(()=>setTyping(false),3000);
  if(R&&(v!==typing||(v&&Date.now()-told>2000))){told=Date.now();cast('typing',{a:R.me,on:v})}typing=v}

const bottom=()=>box.scrollHeight-box.scrollTop-box.clientHeight<120;
const toEnd=()=>{box.scrollTop=box.scrollHeight;$('jump').hidden=true};
const rows=()=>R?[...R.messages,...[...quick.values()].filter(q=>!R.messages.some(m=>m.id===q.id)),...pend].sort((a,b)=>(a.at||0)-(b.at||0)):[];
function markSeen(){
  if(!R||document.hidden||!bottom())return;
  const all=rows(),o=all.filter(m=>m.author!==R.me).at(-1);if(!o)return;
  if(live&&castAt!==o.id){castAt=o.id;cast('seen',{a:R.me,id:o.id});let last=all.at(-1);if(last.author===R.me&&!last.sending)cast('seen',{a:R.me,id:last.id})}
  seenAt=o.id;const s=R.messages.filter(m=>m.author!==R.me).at(-1);
  if(s&&R.saved!==s.id){const me=R.members.find(m=>m.author===R.me);if(!me?.read_at||new Date(me.read_at)<new Date(s.created_at)){saveSeen(s)}}}
function saveSeen(s){if(savedId===s.id)return;savedId=s.id;rpc('lc_seen',{p_room:R.id,p_at:s.created_at}).then(({error})=>{if(error)savedId='';else ping2()})}
const ping2=()=>{if(!live)later(3000)};
function readers(m){const s=new Set(readBy.get(m.id)||[]),t=new Date(m.created_at);
  if(!m.sending)for(const p of R.members)if(p.author!==R.me&&p.read_at&&new Date(p.read_at)>=t)s.add(p.author);return[...s]}
function linkify(e,text){e.textContent='';text.split(/(https:\/\/[^\s<>"]+)/).forEach((s,i)=>e.append(i%2?el('a',{href:s,textContent:s,target:'_blank',rel:'noopener noreferrer'}):s))}
function make(id){
  const li=el('li');li.innerHTML='<div class="name"></div><div class="b"></div><div class="meta"><span class="tm"></span><span class="st"><svg viewBox="0 0 19 12" aria-hidden="true"><path d="M1.5 6.5 5 10l7-8.5"/><path class="t2" d="m8.5 9 1 1 7.500-8.500"/></svg><span></span></span></div>';
  const b=li.del=el('button',{type:'button',textContent:'Delete',ariaLabel:'Delete this message',onclick:async()=>{b.disabled=true;const{error}=await rpc('lc_unsend',{p_room:R.id,p_id:id});b.disabled=false;
    if(error)return toast('That message could not be deleted. Try again.');if(li.dataset.file)tidyUp();if(!R)return;R.messages=R.messages.filter(r=>r.id!==id);paint();ping()}});
  li.stop=el('button',{type:'button',onclick:()=>{const m=pend.find(p=>p.id===id);if(m)dropPending(m)}});li.redo=el('button',{type:'button',textContent:'Try again',onclick:()=>{const m=pend.find(p=>p.id===id);if(m)upload(m,R,gen)}});
  li.querySelector('.b').onclick=()=>{const on=li.classList.contains('pick');log.querySelectorAll('.pick').forEach(x=>x.classList.remove('pick'));if(!on)li.classList.add('pick')};
  return li}
function paint(){
  const stick=first||bottom(),want=[],all=rows();let prev=null,day='';
  all.forEach((d,i)=>{
    const dt=new Date(d.created_at),t=+dt,dk=dt.toDateString(),mine=d.author===R.me;
    if(dk!==day){day=dk;prev=null;let e=els.get('day'+dk);if(!e)els.set('day'+dk,e=el('li',{className:'day'}));
      e.textContent=dk===new Date().toDateString()?'Today':dt.toLocaleDateString([],{weekday:'long',month:'long',day:'numeric'});want.push(e)}
    let e=els.get(d.id);if(!e)els.set(d.id,e=make(d.id));
    const start=!prev||prev.a!==d.author||t-prev.t>300000,n=all[i+1],last=!n||n.author!==d.author||new Date(n.created_at)-t>300000;
    const rd=mine?readers(d):[];
    e.className=(mine?'mine ':'')+(start?'first ':'')+(rd.length?'read ':'')+(e.classList.contains('pick')?'pick':'');
    const w=e.querySelector('.name'),b=e.querySelector('.b'),m=e.querySelector('.meta');
    const f=d.file;if(f&&!e.pic){e.pic=picture(d);b.before(e.pic);e.dataset.file=1}
    if(e.pic){e.className+=' med';let bar=e.pic.querySelector('.bar');if(d.sending&&!bar){bar=el('div',{className:'bar'},el('i'));e.pic.append(bar)}else if(!d.sending)bar?.remove()}
    b.hidden=!d.body;w.hidden=!start||mine;w.textContent=d.name;
    if(e.tx!==d.body){linkify(b,d.body);e.tx=d.body}
    m.hidden=!last&&!mine;e.querySelector('.tm').textContent=dt.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
    const st=e.querySelector('.st');st.hidden=!mine;if(mine){st.firstChild.style.display=d.sending||d.failed?'none':'';
      st.lastChild.textContent=d.failed?'Not sent':d.sending?(d.x?(d.pct<100?'Sending '+d.pct+'%':'Finishing…'):'Sending…'):!rd.length?'Sent':R.members.length<3?'Read':'Read by '+(rd.length>1?rd.length:R.members.find(p=>p.author===rd[0])?.name||1)}
    if(mine&&!d.sending&&!d.failed){if(!m.contains(e.del))m.prepend(e.del)}else e.del.remove();
    if(d.failed){if(!m.contains(e.redo))m.prepend(e.redo)}else e.redo.remove();
    if(d.x&&(d.sending||d.failed)){e.stop.textContent=d.failed?'Remove':'Cancel';if(!m.contains(e.stop))m.prepend(e.stop)}else e.stop.remove();
    prev={a:d.author,t};want.push(e)});
  const keep=new Set(want);for(const[k,e]of els)if(!keep.has(e)){e.remove();els.delete(k)}
  want.forEach((e,i)=>{if(log.children[i]!==e)log.insertBefore(e,log.children[i]||null)});
  $('empty').hidden=!!all.length;if(stick)toEnd();if(all.length)first=false}
function screen(h,p){$('eh').textContent=h;$('ep').textContent=p}
function size(){msg.style.height='auto';msg.style.height=Math.min(msg.scrollHeight+3,140)+'px';$('send').disabled=!R||(!msg.value.trim()&&!tray.length)}
async function send(){
  const body=msg.value.trim();if(!R||(!body&&!tray.length))return;const room=R,g=gen;
  msg.value='';save('draft-'+R.id,'');size();setTyping(false);msg.focus();
  if(tray.length){const t=tray;tray=[];drawTray();for(let i=0;i<t.length&&g===gen;i++)await sendFile(t[i],i?'':body);return}
  const m={id:crypto.randomUUID(),author:R.me,sending:true,name:nick,body,created_at:new Date().toISOString(),at:Date.now()};
  pend.push(m);cast('msg',{id:m.id,author:m.author,name:nick,body});paint();toEnd();
  const put=()=>rpc('lc_send',{p_room:room.id,p_name:nick,p_body:body,p_id:m.id});
  let{data,error}=await put();if(error&&!error.code){await new Promise(r=>setTimeout(r,700));({data,error}=await put())}
  if(g!==gen)return;
  if(error){pend=pend.filter(p=>p!==m);cast('undo',{id:m.id});paint();msg.value=body+(msg.value?'\n'+msg.value:'');save('draft-'+R.id,msg.value);size();
    toast(/too fast/.test(error.message)?'Too many messages at once. Wait a few seconds and send again.':'Message not sent. Check your connection and try again.');return}
  m.sending=false;m.created_at=data;if(!live)later(0);else later(1500);paint()}
function info(v){$('info').hidden=!v;$('binfo').setAttribute('aria-expanded',v);$('binfo').textContent=v?'Close':'Invite';delete $('leave').dataset.sure;if(R)$('leave').textContent=R.host?'Delete this chat':'Leave this chat'}

$('form').onsubmit=e=>{e.preventDefault();send()};
$('send').onpointerdown=e=>e.preventDefault();
msg.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}};
msg.oninput=()=>{size();if(R)save('draft-'+R.id,msg.value);setTyping(!!msg.value.trim())};
box.onscroll=()=>{if(bottom()){$('jump').hidden=true;markSeen()}};$('jump').onclick=toEnd;
$('more').onclick=async()=>{const h=box.scrollHeight,y=box.scrollTop;limit=Math.min(1000,limit+200);await refresh();box.scrollTop=y+box.scrollHeight-h};
$('add').onclick=()=>$('file').click();$('file').onchange=e=>{addFiles(e.target.files);e.target.value=''};
msg.onpaste=e=>{const f=[...e.clipboardData.files];if(f.length){e.preventDefault();addFiles(f)}};
const over=v=>$('chat').classList.toggle('drop',v);
$('chat').ondragover=e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();over(true)}};$('chat').ondragleave=e=>{if(!$('chat').contains(e.relatedTarget))over(false)};
$('chat').ondrop=e=>{over(false);if(e.dataTransfer.files.length){e.preventDefault();addFiles(e.dataTransfer.files)}};
$('vclose').onclick=()=>$('view').close();$('view').onclick=e=>{if(e.target===$('vimg'))$('view').close()};
$('back').onclick=()=>go('');$('binfo').onclick=()=>info($('info').hidden);
const copy=(b,f)=>async()=>{const t=b.textContent;try{await navigator.clipboard.writeText(f());b.textContent='Copied';setTimeout(()=>b.textContent=t,2000)}catch{toast('Copying was blocked. The link is '+link())}};
$('copy').onclick=copy($('copy'),link);$('copyc').onclick=copy($('copyc'),()=>pretty(R.code));
$('clisted').onchange=async e=>{const v=e.target.checked,{error}=await rpc('lc_settings',{p_room:R.id,p_title:R.title,p_listed:v});
  if(error){e.target.checked=!v;toast('That didn’t save. Try again.');return}R.listed=v;shout('list');toast(v?'This chat now shows in open chats.':'This chat is now hidden from open chats.')};
$('leave').onclick=async e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent=R.host?'Delete it for everyone?':'Leave for sure?';return}
  b.disabled=true;const{error}=await rpc('lc_leave',{p_room:R.id});b.disabled=false;if(error)return toast('That didn’t go through. Try again.');tidyUp();ping();shout('list');setTimeout(()=>go(''),150)};
$('sform').onsubmit=e=>{e.preventDefault();const v=$('sname').value.trim();if(!v)return $('sname').focus();nick=v;save('chat-name',v);route()};
$('who').onclick=()=>{$('sname').value=nick;$('sh').textContent='Change your name';$('sp').textContent='New messages will show this name.';$('sgo').textContent='Save name';show('start');$('sname').focus()};
$('fnew').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button'),listed=$('listed').checked;b.disabled=true;
  const{data,error}=await rpc('lc_create',{p_name:nick,p_title:$('title').value.trim()||$('title').placeholder,p_listed:listed});b.disabled=false;
  if(error)return toast(/too many/.test(error.message)?'You already have 20 chats. Delete one first.':'The chat wasn’t created. Try again.');
  $('title').value='';if(listed)shout('list');history.pushState(null,'','#'+data.code);leaveRoom();show('chat');enter(data);info(true)};
$('fjoin').onsubmit=e=>{e.preventDefault();const c=tidy($('jcode').value);if(!c){toast('A chat code has 8 letters and numbers, like ABCD-2345.');return $('jcode').focus()}$('jcode').value='';go(c)};
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(R)refresh();else home()});
setInterval(()=>{if(document.hidden)return;if(R)refresh();else home()},20000);
$('sname').value=nick;route();
}
