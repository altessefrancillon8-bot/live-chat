if(self!==top){document.body.textContent='Open this chat in its own tab.';throw new Error('framed')}
{
const URL_='https://cmcdyjqcuwapblnvbhgg.supabase.co',KEY='sb_publishable_JgeCY7uuQaFShJ_fmTxJmQ_LZ414BM4';
const $=i=>document.getElementById(i),box=$('scroll'),log=$('log'),msg=$('msg');
const load=k=>{try{return localStorage.getItem(k)||''}catch{return''}},save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const rnd=n=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
/* Moving from the old address: it hands over the name and random ID once. Only accepted when the visit really comes from the old site */
const OLD='https://altessefrancillon8-bot.github.io';
if(location.hash.startsWith('#m.')){let code='';
  try{const m=JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3).replace(/-/g,'+').replace(/_/g,'/')))));code=/^[A-Za-z0-9_-]{0,64}$/.test(m.c)?m.c:'';
    if(document.referrer.startsWith(OLD+'/')&&location.origin!==OLD&&/^[A-Za-z0-9_-]{32}$/.test(m.k)&&!load('chat-moved')){save('chat-key',m.k);if(m.n)save('chat-name',String(m.n).slice(0,40));if(m.r)save('chat-rules',String(m.r).slice(0,20));save('chat-moved','1')}}catch{}
  history.replaceState(null,'',code?'#'+code:location.pathname)}
let key=load('chat-key');if(!key){key=rnd(24);save('chat-key',key)}
const tab=rnd(9),sb=supabase.createClient(URL_,KEY,{auth:{persistSession:false,autoRefreshToken:false},realtime:{worker:true}});
let nick=load('chat-name'),lobby,lobbyUp=false,homeBusy=false,homeAt=0,homeTimer,waiting=new Set();
let R=null,ch=null,live=false,here=[],quick=new Map(),pend=[],els=new Map(),readBy=new Map(),limit=100,first=true,reading=false,again=false,seenAt='',readTimer,typing=false,typeTimer,told=0,typers=new Map(),recs=new Set(),gen=0,savedId='',castAt='';

const rpc=(f,a)=>sb.rpc(f,{p_key:key,...a}).then(r=>r,e=>({error:{message:String(e)}}));
const list=a=>a.length<3?a.join(' and '):a[0]+' and '+(a.length-1)+' others';
const verb=a=>a.length>1?' are ':' is ';
let toastTimer;const toast=t=>{$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,5000)};
const tidy=s=>{s=s.trim();if(s.includes('#'))s=s.split('#').pop();if(/^[A-Za-z0-9_-]{22,64}$/.test(s))return s;s=s.replace(/[\s-]/g,'').toUpperCase();return/^[A-Z0-9]{4,20}$/.test(s)?s:''};
const link=()=>location.origin+location.pathname+'#'+R.code;
const show=v=>['start','home','chat'].forEach(i=>$(i).hidden=i!==v);
const shout=(event,room)=>{if(lobbyUp)lobby.send({type:'broadcast',event,payload:{room}})};

/* Which screen to show: the address after # is a chat code */
/* Everyone accepts the rules once; raise the date when the rules change and everyone is asked again */
const RULES='2026-12-22';let agreed=load('chat-rules')===RULES;
async function route(){
  leaveRoom();const c=tidy(location.hash.slice(1));
  if(!nick||!agreed){show('start');$('terms').hidden=agreed;$('sh').textContent=c?'You’re invited to chat':'Live chat';$('sp').textContent=c?'Type your name to join. No account needed.':'Type your name to start. No account needed.';if(nick)$('sp').textContent='Please read and accept the rules to keep chatting.';$('sgo').textContent=c?'Join chat':'Continue';if(matchMedia('(hover:hover)').matches)$('sname').focus();return}
  if(!lobby)openLobby();
  if(!c){show('home');$('who').textContent=nick;$('title').placeholder=(nick+'’s chat').slice(0,40);home();return}
  const g=gen;show('chat');$('ct').textContent='Live chat';status();screen('Opening the chat','This takes a moment.');paint();
  let{data,error}=await rpc('lc_enter',{p_name:nick,p_code:c});if(g!==gen)return;if(data?.error)error={message:data.error};
  if(error){const m=error.message;
    if(/no chat|removed|chat full|too fast/.test(m)){go('');toast(/removed/.test(m)?'The host removed you from that chat.':/full/.test(m)?'That chat is full.':/too fast/.test(m)?'Too many wrong codes were tried just now. Wait a minute and try again.':'No chat has that code. Check it and try again.');return}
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
  heardAt=Date.now();calls.watch(data.mine);
  Device.sweep(data.mine.map(r=>r.id)).catch(()=>{});
  for(const r of data.mine)if(waiting.delete(r.id))toast('You’re in! Open “'+r.title+'” to start chatting.');
  $('mine').replaceChildren(...data.mine.map(r=>{
    const n=[r.requests?r.requests+(r.requests>1?' people want':' person wants')+' to join':'',r.unread?r.unread+' new':''].filter(Boolean).join(', ');
    const s=el('small');if(n)s.append(el('span',{className:'n',textContent:n}));
    else s.textContent=r.last?(r.last.mine?'You':r.last.name)+': '+r.last.body:'No messages yet';
    return el('li',{},el('div',{},el('b',{textContent:r.title}),s),el('button',{className:'red',textContent:'Open',ariaLabel:'Open '+r.title,onclick:()=>go(r.code)}))}));
  $('oldlink').hidden=location.origin===OLD||!!load('chat-moved');$('nomine').hidden=!!data.mine.length;$('nomine').textContent='Chats you create or join show up here.';
  $('open').replaceChildren(...data.open.map(r=>{
    if(r.status==='asked')waiting.add(r.id);else if(r.status==='declined')waiting.delete(r.id);
    const b=el('button',{textContent:r.status==='asked'?'Waiting…':r.status==='declined'?'Not accepted':'Ask to join',disabled:!!r.status,ariaLabel:(r.status?'':'Ask to join ')+(r.status?({asked:'Waiting for the host of ',declined:'Not accepted to '})[r.status]:'')+r.title,
      onclick:async()=>{b.disabled=true;b.textContent='Asking…';const{error}=await rpc('lc_ask',{p_name:nick,p_room:r.id});
        if(error){toast('That didn’t go through. Try again.');home();return}waiting.add(r.id);b.textContent='Waiting…';shout('room',r.id);toast('The host has been asked. You’ll get in when they accept.')}});
    return el('li',{},el('div',{},el('b',{textContent:r.title}),el('small',{textContent:(r.host_name?'Hosted by '+r.host_name+', ':'')+r.people+(r.people===1?' person':' people')})),b)}));
  $('noopen').hidden=!!data.open.length;$('noopen').textContent='No open chats right now. Start one above.'}

/* Photos, videos and voice: sent straight to the people here, never saved. They live only in this open page */
const MAX=2e9,KINDS={photo:/^image\/(jpeg|gif)$/,video:/^video\/(mp4|webm|quicktime)$/,voice:/^audio\/(mp4|webm|ogg)$/},EXT={'image/jpeg':'jpg','image/gif':'gif','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','audio/mp4':'m4a','audio/webm':'webm','audio/ogg':'ogg'};
let tray=[],files=[],net=null,inbox=null;const kept=new Map(),people_=new Map();
const okFile=f=>f&&KINDS[f.kind]?.test(f.type)&&f.size>0&&f.size<=MAX&&f.w>0&&f.h>0&&f.w<2e4&&f.h<2e4&&(f.kind!=='voice'||(f.secs>0&&f.secs<=600&&/^[0-9]{1,60}$/.test(f.wave)))?{kind:f.kind,type:f.type,size:+f.size,w:+f.w,h:+f.h,secs:+f.secs,wave:f.wave,thumb:/^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,8000}$/.test(f.thumb)?f.thumb:''}:null;
const until=(e,ok,ms)=>new Promise((y,n)=>{e['on'+ok]=()=>y(e);e.onerror=()=>n(new Error('open'));setTimeout(()=>n(new Error('open')),ms)});
const tiny=(e,w,h)=>{try{const k=40/Math.max(w,h),c=el('canvas',{width:Math.max(1,Math.round(w*k)),height:Math.max(1,Math.round(h*k))});c.getContext('2d').drawImage(e,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.6)}catch{return''}};
/* Photos are shrunk to 2048px, which makes them send fast and drops hidden details such as location */
async function prepare(file){
  if(/^video\//.test(file.type)||/\.(mp4|mov|webm|m4v)$/i.test(file.name)){
    if(file.size>MAX)throw new Error('big');if(!file.size)throw new Error('open');
    const type=file.type==='video/webm'?'video/webm':file.type==='video/quicktime'||/\.mov$/i.test(file.name)?'video/quicktime':'video/mp4',local=URL.createObjectURL(file);
    const v=el('video',{preload:'auto',muted:true,playsInline:true});let w=640,h=360,thumb='';
    try{const p=until(v,'loadedmetadata',5000);v.src=local;await p;if(v.videoWidth){w=v.videoWidth;h=v.videoHeight;const q=until(v,'seeked',1500);v.currentTime=.1;await q;thumb=tiny(v,w,h)}}catch{}
    v.onerror=null;v.removeAttribute('src');v.load();return{blob:file,type,kind:'video',w,h,thumb,local}}
  const local=URL.createObjectURL(file),im=new Image();
  try{const p=until(im,'load',20000);im.src=local;await p}catch{URL.revokeObjectURL(local);throw new Error('open')}
  let w=im.naturalWidth,h=im.naturalHeight;const thumb=tiny(im,w,h);
  if(file.type==='image/gif')return{blob:file,type:'image/gif',kind:'photo',w,h,thumb,local};
  const k=Math.min(1,2048/Math.max(w,h));w=Math.max(1,Math.round(w*k));h=Math.max(1,Math.round(h*k));
  const c=el('canvas',{width:w,height:h}),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(im,0,0,w,h);
  const blob=await new Promise(y=>c.toBlob(y,'image/jpeg',.85));if(!blob)throw new Error('open');
  URL.revokeObjectURL(local);return{blob,type:'image/jpeg',kind:'photo',w,h,thumb,local:URL.createObjectURL(blob)}}
async function addFiles(fs){
  const g=gen;fs=[...fs];if(!R||!fs.length)return;
  if(tray.length+fs.length>10){toast('You can send up to 10 at a time.');fs=fs.slice(0,Math.max(0,10-tray.length))}
  $('add').disabled=true;
  for(const f of fs){try{const x=await prepare(f);if(g!==gen){URL.revokeObjectURL(x.local);break}tray.push(x);drawTray()}
    catch(e){toast(e.message==='big'?'That video is over 2 GB. Try a shorter one.':'That file can’t be opened here. Try a JPG photo or an MP4 video.')}}
  $('add').disabled=false;if(matchMedia('(hover:hover)').matches)msg.focus()}
function drawTray(){
  $('tray').hidden=!tray.length;$('tray').replaceChildren(...tray.map(x=>{
    const b=el('button',{type:'button',ariaLabel:'Remove this '+x.kind,onclick:()=>{tray=tray.filter(t=>t!==x);URL.revokeObjectURL(x.local);drawTray()}});
    b.innerHTML='<svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" aria-hidden="true"><path d="m2 2 10 10M12 2 2 12"/></svg>';
    return el('li',{},x.kind==='video'?el('video',{src:x.local+'#t=0.1',muted:true,playsInline:true,preload:'metadata'}):el('img',{src:x.local,alt:'Photo to send'}),b)}));size()}
/* Keeping files on this device, when the host chose that */
const until_=()=>R.keep?new Date(Date.now()+R.keep*6e4).toISOString():null;
async function keepFile(m,blob){
  if(m.media!=='same'||m.saved)return;m.saved=true;navigator.storage?.persist?.().catch(()=>{});
  const{local,...file}=m.file;
  try{await Device.save({id:m.id,room:m.room,author:m.author,name:m.name,body:m.body,reply:m.reply,after:m.after,created_at:m.created_at,expires_at:m.expires_at,file,own:!!m.x,got:[...(m.got||[])],read:[...(readBy.get(m.id)||[])]},blob);if(m.dead)Device.drop(m.id).catch(()=>{})}
  catch{m.saved=false;toast('This device has no room to keep that. It will be gone when you refresh, so tap Save if you want it.')}}
async function restore(){
  const g=gen,room=R.id;let l=[];try{l=await Device.load(room)}catch{}if(g!==gen)return;
  for(const m of l){if(files.some(f=>f.id===m.id))continue;const{blob,own,got,read,...d}=m;d.file.local=URL.createObjectURL(blob);d.media='same';d.saved=true;
    if(own)Object.assign(d,{x:{blob,kind:d.file.kind},jobs:new Map(),prog:new Map(),got:new Set(got),sending:false});
    if(read.length)readBy.set(d.id,new Set(read));files.push(d)}
  files.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));if(l.length){paint();markSeen()}}
const tellGone=async()=>{const g=gen;try{const l=await Device.graves(R.id);if(g===gen&&l.length)cast('gone',{a:R.me,ids:l.slice(-200).map(x=>x.id)})}catch{}};
const others=()=>[...people_].filter(([,p])=>p.a!==R?.me).map(([t])=>t);
async function someone(){for(let i=0;i<50&&R&&!(live&&others().length);i++)await new Promise(y=>setTimeout(y,100));
  if(R&&live&&others().length)return true;toast('No one else is here right now. Photos, videos and voice go straight to people, so your friend needs to have the chat open.');return false}
function sendFile(x,body,ref=null){
  const m={id:crypto.randomUUID(),author:R.me,name:nick,body,reply:ref,created_at:new Date().toISOString(),after:rows().at(-1)?.id||'',room:R.id,media:R.media,expires_at:R.media==='same'?until_():null,x,jobs:new Map(),prog:new Map(),got:new Set(),
    file:{kind:x.kind,type:x.type,size:x.blob.size,w:x.w,h:x.h,secs:x.secs,wave:x.wave,thumb:x.thumb||'',local:x.local}};
  files.push(m);offer(m);toEnd()}
function offer(m){m.sending=true;m.failed=false;m.pct=0;m.last=Date.now();const{local,...file}=m.file;cast('file',{id:m.id,a:m.author,name:m.name,body:m.body,reply:m.reply,after:m.after,file,from:tab});paint()}
/* Someone here asked for a file of mine, from a given point */
async function give({id,from,off}){
  const m=files.find(f=>f.id===id&&f.x),n=net;if(!m||!n||typeof from!=='string'||!(off>=0&&off<=m.x.blob.size))return;
  const old=m.jobs.get(from);if(old){old.off=true;old.stop?.()}
  const job={relay:old?.fails>1||false,fails:old?.fails||0};m.jobs.set(from,job);m.last=Date.now();if(!m.got.size)m.sending=true;m.failed=false;paint();
  const res=await n.send(from,id,m.x.blob,off,job,v=>{m.last=Date.now();m.prog.set(from,v);progress(m)});if(job.off||n!==net)return;
  if(res==='ok'){m.jobs.delete(from);m.prog.delete(from);m.got.add(people_.get(from)?.a||from);m.saved?Device.note(m.id,{got:[...m.got]}).catch(()=>{}):keepFile(m,m.x.blob);if(!m.jobs.size)m.sending=false;m.last=Date.now()}
  else if(res==='blocked'){m.jobs.delete(from);m.prog.delete(from);cast('no',{id,to:from,from:tab});if(!m.jobs.size){m.sending=false;m.failed=!m.got.size}toast('This is too big to reach '+(people_.get(from)?.name||'one person')+', because their network or yours blocks direct sending. Try another Wi-Fi, or a video under 100 MB.')}
  else job.fails++;
  paint()}
function progress(m){const v=m.x?(m.prog.size?Math.min(...m.prog.values()):0):m.have,p=Math.max(0,Math.min(99,Math.floor(v/m.file.size*100)));if(p===m.pct)return;m.pct=p;const e=els.get(m.id);if(!e)return;
  const i=e.querySelector('.bar i');if(i)i.style.width=p+'%';if(m.x)e.querySelector('.st').lastChild.textContent='Sending '+p+'%';else e.querySelector('.tm').textContent='Receiving '+p+'%'}
function stopJobs(m){m.jobs?.forEach(j=>{j.off=true;j.stop?.()});m.jobs?.clear();m.prog?.clear()}
function dropFile(m){m.dead=true;if(m.saved)Device.drop(m.id).catch(()=>{});stopJobs(m);m.chan?.close();m.parts=null;files=files.filter(f=>f!==m);if(m.file.local){const u=m.file.local;setTimeout(()=>URL.revokeObjectURL(u),1000)}paint()}
/* Receiving */
function offered(p){
  const file=okFile(p.file),id=String(p.id).slice(0,40);if(!file||p.a===R.me||typeof p.from!=='string')return;
  let m=files.find(f=>f.id===id);if(m){if(m.author!==p.a||m.file.local)return;m.from=p.from;m.lost=false}
  else{const away=!bottom();m={id,author:String(p.a).slice(0,40),name:String(p.name||'Guest').slice(0,40),body:String(p.body||'').slice(0,4000),reply:okRef(p.reply),after:String(p.after||'').slice(0,40),created_at:new Date().toISOString(),file,room:R.id,media:R.media,expires_at:R.media==='same'?until_():null,from:p.from,have:0,parts:[],pct:0,asks:0};files.push(m);stopType(m.author);status();if(away)$('jump').hidden=false}
  ask(m);paint()}
function ask(m){m.last=Date.now();m.asks++;cast('get',{id:m.id,to:m.from,from:tab,off:m.have})}
function take(m,buf){
  if(!m.parts||m.have+buf.byteLength>m.file.size)return false;m.parts.push(buf);m.have+=buf.byteLength;m.loose=(m.loose||0)+buf.byteLength;m.last=Date.now();m.asks=0;
  if(m.loose>3.2e7){m.parts=[new Blob(m.parts)];m.loose=0}
  if(m.have===m.file.size){const whole=new Blob(m.parts,{type:m.file.type});m.file.local=URL.createObjectURL(whole);m.parts=null;keepFile(m,whole);castAt='';paint();markSeen()}else progress(m);return true}
function incoming(from,c){
  const[,id,off]=c.label.split(':'),m=files.find(f=>f.id===id&&f.from===from&&!f.x);c.binaryType='arraybuffer';
  if(!m||!m.parts||+off!==m.have){c.close();return}
  const old=m.chan;m.chan=c;old?.close();
  c.onmessage=e=>{if(m.chan!==c)return;take(m,e.data);if(m.file.local){m.chan=null;c.send('ok');setTimeout(()=>c.close(),1500)}};
  c.onclose=()=>{if(m.chan===c){m.chan=null;if(m.parts)setTimeout(()=>{if(R&&m.parts&&!m.chan&&files.includes(m))ask(m)},400)}}}
function relayed({id,off,d}){
  const m=files.find(f=>f.id===id&&!f.x);if(!m)return;
  if(m.parts&&off===m.have&&typeof d==='string'){try{const s=atob(d),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);take(m,b.buffer)}catch{}}
  inbox?.send({type:'broadcast',event:'ack',payload:{id,n:m.file.local?m.file.size:m.have}})}
setInterval(()=>{if(!R)return;const now=Date.now();let ch_=false;
  for(const m of files){
    if(m.x&&m.sending&&now-m.last>12000){stopJobs(m);m.sending=false;m.failed=!m.got.size;ch_=true;if(m.failed)toast('That didn’t reach anyone. Ask your friend to refresh the page, then tap Try again.')}
    if(m.parts&&!m.lost&&now-m.last>4000){if(m.asks>6||(live&&!people_.has(m.from)&&now-m.last>9000)){m.lost=true;ch_=true}else if(live&&people_.has(m.from))ask(m)}}
  for(const m of files.filter(m=>!alive(m)))dropFile(m);
  if(R.messages.some(m=>!alive(m))){R.messages=R.messages.filter(alive);ch_=true}
  if(ch_)paint()},1500);
addEventListener('beforeunload',e=>{if(files.some(m=>m.sending))e.preventDefault()});
const saveName=d=>'live-chat-'+new Date(d.created_at).toISOString().slice(0,19).replace(/[:T]/g,'-')+'.'+EXT[d.file.type];
function waitingPic(d){
  const f=d.file;if(f.kind==='voice')return el('div',{className:'vo'},el('p',{textContent:'Voice message, '+clock(f.secs)}));
  const p=sized(el('div',{className:'pic wait'},...(f.thumb?[el('img',{src:f.thumb,alt:''})]:[]),el('p',{textContent:d.lost?'This didn’t finish. Ask '+d.name+' to send it again.':f.kind==='video'?'Video coming in':'Photo coming in'}),el('div',{className:'bar'},el('i'))),f);return p}
function sized(p,f){const s=Math.min(280/f.w,340/f.h);p.style.width=Math.max(120,Math.round(f.w*s))+'px';p.style.aspectRatio=f.w+'/'+f.h;if(f.kind==='video'&&f.w*s<220)p.style.minWidth='220px';return p}
function picture(d){
  const f=d.file,src=f.local;let p;
  if(f.kind==='video'){const v=el('video',{controls:true,playsInline:true,preload:'metadata',src:src+'#t=0.1'});p=el('div',{className:'pic'},v);
    v.onerror=()=>{p.style.aspectRatio='';p.replaceChildren(el('p',{textContent:'This video can’t play in your browser. Tap Save to keep it and play it in another app.'}))}}
  else{const im=el('img',{src,alt:'Photo from '+d.name});p=el('button',{type:'button',className:'pic',ariaLabel:'Open photo from '+d.name,onclick:()=>{$('vimg').src=im.src;$('vimg').alt=im.alt;$('vopen').href=src;$('vopen').download=saveName(d);$('view').showModal()}},im);
    im.onerror=()=>{p.style.aspectRatio='';p.replaceChildren(el('p',{textContent:'This photo can’t be shown.'}))}}
  return sized(p,f)}

/* Voice messages */
const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const ICON={play:'<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d="M5 2.500v13a1 1 0 0 0 1.500.850l10-6.500a1 1 0 0 0 0-1.700l-10-6.500A1 1 0 0 0 5 2.500z"/></svg>',pause:'<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><rect x="3" y="2" width="4.500" height="14" rx="1.500"/><rect x="10.500" y="2" width="4.500" height="14" rx="1.500"/></svg>'};
let playing=null,rec=null;
function voice(d){
  const f=d.file,src=f.local,a=new Audio();a.preload='none';a.src=src;
  const b=el('button',{type:'button'}),t=el('span',{textContent:clock(f.secs)}),bars=[...f.wave].map(n=>{const i=el('i');i.style.height=12+n*9.5+'%';return i}),
    seek=el('input',{type:'range',min:0,max:100,value:0,ariaLabel:'Position in voice message'}),p=el('div',{className:'vo'},b,el('div',{className:'wave'},...bars,seek),t);
  const draw=()=>{const on=!a.paused,k=Math.min(1,a.currentTime/f.secs);b.innerHTML=on?ICON.pause:ICON.play;b.ariaLabel=(on?'Pause':'Play')+' voice message from '+d.name;
    bars.forEach((i,n)=>i.classList.toggle('on',n<k*bars.length));seek.value=k*100;t.textContent=clock(on||a.currentTime?Math.min(a.currentTime,f.secs):f.secs)};
  let raf;const tick=()=>{draw();if(!a.paused)raf=requestAnimationFrame(tick)};
  const broken=()=>{if(p.isConnected)p.replaceChildren(el('p',{},'This voice message can’t play in your browser. Tap Save to play it in another app.'))};
  b.onclick=()=>{if(!a.paused)return a.pause();if(playing&&playing!==a)playing.pause();playing=a;a.play().catch(e=>{if(e.name==='NotSupportedError')broken()})};
  a.onplay=()=>{cancelAnimationFrame(raf);tick()};a.onpause=draw;a.onended=()=>{a.currentTime=0;draw()};
  seek.oninput=()=>{const v=seek.value/100*f.secs;if(a.readyState)a.currentTime=v;else{a.preload='auto';a.addEventListener('loadedmetadata',()=>{a.currentTime=v;draw()},{once:true});a.load()}draw()};
  p.audio=a;draw();return p}
const wavePack=l=>{const n=Math.min(36,Math.max(12,l.length)),top=Math.max(.04,...l);return Array.from({length:n},(_,i)=>{const s=l.slice(Math.floor(i*l.length/n),Math.max(Math.floor(i*l.length/n)+1,Math.floor((i+1)*l.length/n)));return Math.min(9,Math.round(Math.max(0,...s)/top*9))}).join('')};
async function record(){
  if(!R||rec)return;const g=gen;
  if(!others().length&&!await someone())return;if(g!==gen||rec)return;
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return toast('This browser can’t record. Open the chat in Chrome or Safari.');
  playing?.pause();const me=rec={levels:[],chunks:[]};$('mic').disabled=true;
  try{me.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}
  catch(e){rec=null;$('mic').disabled=false;return toast(e.name==='NotFoundError'?'No microphone was found.':e.name==='NotAllowedError'?'The microphone is blocked. Allow it for this site in your browser settings, then try again.':'The microphone couldn’t start. Close other apps using it and try again.')}
  $('mic').disabled=false;if(g!==gen||rec!==me){me.stream.getTracks().forEach(t=>t.stop());if(rec===me)rec=null;return}
  const type=['audio/mp4;codecs=mp4a.40.2','audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));
  try{me.mr=new MediaRecorder(me.stream,{...(type?{mimeType:type}:{}),audioBitsPerSecond:48000});me.mr.ondataavailable=e=>{if(e.data.size)me.chunks.push(e.data)};me.done=new Promise(y=>me.mr.onstop=y);me.mr.start(1000)}
  catch{stopRec();return toast('The recording couldn’t start. Try again.')}
  me.t0=Date.now();
  try{me.ac=new(window.AudioContext||window.webkitAudioContext)();me.an=me.ac.createAnalyser();me.an.fftSize=1024;me.ac.createMediaStreamSource(me.stream).connect(me.an);me.buf=new Uint8Array(1024)}catch{}
  $('form').hidden=true;$('rec').hidden=false;$('rwave').replaceChildren();$('rtime').textContent='0:00';$('ryes').focus();cast('typing',{a:R.me,on:true,rec:true});let n=0;
  me.timer=setInterval(()=>{
    if(me.mr.state!=='recording')return;const s=(Date.now()-me.t0)/1000;$('rtime').textContent=clock(s);let v=0;
    if(me.an){me.an.getByteTimeDomainData(me.buf);for(const x of me.buf)v=Math.max(v,Math.abs(x-128)/128)}me.levels.push(v);
    const i=el('i');i.style.height=12+Math.min(1,v*1.6)*88+'%';$('rwave').append(i);if($('rwave').childElementCount>90)$('rwave').firstChild.remove();
    if(++n%20===0)cast('typing',{a:R.me,on:true,rec:true});
    if(s>=300){me.secs=300;me.mr.stop();toast('Voice messages can be up to 5 minutes. Tap Send to send this one.')}},100)}
function stopRec(){const m=rec;rec=null;if(!m)return;clearInterval(m.timer);if(m.mr&&m.mr.state!=='inactive')m.mr.stop();m.stream?.getTracks().forEach(t=>t.stop());m.ac?.close().catch(()=>{});
  $('form').hidden=false;$('rec').hidden=true;if(R)cast('typing',{a:R.me,on:false});return m}
async function sendRec(){
  const m=rec;if(!m?.mr)return;const g=gen,secs=m.secs||(Date.now()-m.t0)/1000;stopRec();await m.done;
  if(g!==gen)return;if(secs<.7)return toast('That was too short. Tap the mic, talk, then tap Send.');
  const type=(m.mr.mimeType||'audio/webm').split(';')[0].replace('video/','audio/'),blob=new Blob(m.chunks,{type});if(!blob.size)return toast('Nothing was recorded. Try again.');
  if(!await someone()||g!==gen)return;
  sendFile({blob,type,kind:'voice',w:1,h:1,secs:Math.max(1,Math.round(secs)),wave:wavePack(m.levels),local:URL.createObjectURL(blob)},'',refOf())}

/* Calls */
const calls=Calls({sb,tab,toast,myName:()=>nick,quiet:all=>{playing?.pause();if(all)stopRec()},openRoom:r=>{if(R?.id!==r.id)go(r.code)},changed:()=>ongoing(),
  missed:(room,video)=>rpc('lc_send',{p_room:room.id,p_name:nick,p_body:'Missed '+(video?'video':'voice')+' call',p_id:crypto.randomUUID()}).then(()=>{if(R?.id===room.id){ping();refresh()}})});
function ongoing(){const g=R&&calls.going(R.id);$('ongo').hidden=!g;if(g)$('ongo').querySelector('span').textContent=(g.video?'Video':'Voice')+' call: '+list(g.names)}
$('cvoice').onclick=()=>dial(false);$('cvid').onclick=()=>dial(true);$('ongo').querySelector('button').onclick=()=>dial(calls.going(R.id)?.video);
function dial(v){if(!R)return;if(R.members.length<2&&!calls.going(R.id))return toast('No one else is in this chat yet. Send your link or code first.');calls.start(R.id,v)}
/* Listen for calls in all of this person's chats, whichever screen is open */
let heardAt=0;async function listen(){if(Date.now()-heardAt<50000||!nick)return;heardAt=Date.now();const{data}=await rpc('lc_home',{});if(data)calls.watch(data.mine)}

/* Chat */
let seenDone=Promise.resolve();
function leaveRoom(){stopRec();gen++;
  for(const m of files){stopJobs(m);m.chan?.close();m.chan=null;if(m.x&&m.sending){m.sending=false;m.failed=!m.got.size}if(m.parts){m.lost=true}}
  for(const m of files)m.seenBy=readBy.get(m.id);if(R)kept.set(R.id,files);files=[];net?.unroute(sb);net?.close();net=null;if(inbox)sb.removeChannel(inbox);inbox=null;people_.clear();
  if(R&&seenAt&&savedId!==seenAt&&rows().filter(m=>m.author!==R.me).at(-1)?.id===seenAt)seenDone=rpc('lc_seen',{p_room:R.id,p_at:new Date().toISOString()});if(R&&typing)setTyping(false);if(ch)sb.removeChannel(ch);ch=null;live=false;R=null;here=[];quick.clear();pend=[];readBy.clear();typers.forEach(clearTimeout);typers.clear();
  log.replaceChildren();els.clear();limit=100;first=true;seenAt=castAt='';typing=false;clearTimeout(readTimer);playing?.pause();playing=null;tray.forEach(x=>URL.revokeObjectURL(x.local));tray=[];drawTray();setReply(null);$('ongo').hidden=true;$('view').close();$('jump').hidden=true;$('more').hidden=true;$('asks').replaceChildren();info(false);$('typing').hidden=true}
function enter(d){R=d;files=kept.get(d.id)||[];for(const m of files)if(m.seenBy)readBy.set(m.id,m.seenBy);if(location.hash.slice(1)!==R.code)history.replaceState(null,'','#'+R.code);
  msg.value=load('draft-'+R.id);size();screen('No messages yet','Tap the red button to send your link or code to a friend.');connect();apply(d);restore();if(matchMedia('(hover:hover)').matches)msg.focus()}
const SPAN={180:'3 hours',360:'6 hours',720:'12 hours',1440:'1 day',4320:'3 days',10080:'1 week',20160:'2 weeks'},alive=m=>!m.expires_at||new Date(m.expires_at)>Date.now();
function apply(d){
  if(d.keep!==R.keep)toast(d.keep?'New texts now disappear '+SPAN[d.keep]+' after they’re sent.':'New texts are now kept.');
  else if(d.media!==R.media)toast(d.media==='same'?'New photos, videos and voice now stay as long as texts.':'New photos, videos and voice are now gone when you refresh or close.');
  const moved=R.chan!==d.chan;R=d;if(location.hash.slice(1)!==R.code)history.replaceState(null,'','#'+R.code);if(moved)connect();
  const got=new Set(d.messages.map(m=>m.id));pend=pend.filter(p=>!got.has(p.id));
  for(const[k,q]of quick)if(got.has(k)||Date.now()-q.at>8000)quick.delete(k);
  $('more').hidden=d.messages.length<limit||limit>=1000;$('ct').textContent=R.title;
  $('asks').replaceChildren(...d.requests.map(q=>{const f=ok=>async()=>{li.querySelectorAll('button').forEach(b=>b.disabled=true);
      const{error}=await rpc('lc_decide',{p_room:R.id,p_author:q.author,p_ok:ok});if(error)toast('That didn’t go through. Try again.');shout('room',R?.id);ping();refresh()};
    const li=el('li',{},el('span',{textContent:q.name+' wants to join'}),el('button',{className:'red',textContent:'Accept',onclick:f(true)}),el('button',{className:'line',textContent:'Decline',onclick:f(false)}));return li}));
  $('code').textContent=R.code;$('code').className=R.code.length>20?'long':'';$('lrow').hidden=$('fcode').hidden=!R.host;$('clisted').checked=R.listed;
  $('keep').value=R.keep||'';$('media').value=R.media;$('kwho').textContent=(R.media==='same'?'Photos, videos and voice are kept on each person’s own device, never online. ':'')+'Anyone in this chat can change this. It only affects what’s sent from now on.';
  $('knote').hidden=!R.keep;$('knote').textContent=R.keep?(R.media==='same'?'New messages, photos, videos and voice disappear ':'New texts disappear ')+SPAN[R.keep]+' after they’re sent.':'';
  if(!$('leave').dataset.sure)$('leave').textContent=R.host?'Delete this chat':'Leave this chat';
  $('people').replaceChildren(...d.members.map(m=>{const li=el('li',{},el('span',{textContent:m.name+(m.author===R.me?' (you)':'')+(m.host?', host':'')}));
    if(R.host&&m.author!==R.me){let sure;const b=el('button',{className:'line',textContent:'Remove',onclick:async()=>{if(!sure){sure=1;b.textContent='Remove and change code?';return}
      b.disabled=true;const{error}=await rpc('lc_remove',{p_room:R.id,p_author:m.author});if(error)toast('That didn’t go through. Try again.');else toast(m.name+' was removed. The old link and code no longer work.');ping();refresh()}});li.append(b)}return li}));
  calls.watch([{id:R.id,chan:R.chan,title:R.title,me:R.me,people:R.members.length,code:R.code}],true);ongoing();listen();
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
  if(ch)sb.removeChannel(ch);live=false;net?.unroute(sb);net?.close();if(inbox)sb.removeChannel(inbox);
  const top=R.chan,lane=t=>sb.channel('x:'+top+':'+t),n=net=Direct({tab,box:lane,signal:(to,d)=>{if(n===net)cast('sig',{to,from:tab,d})},onFile:(t,c)=>{if(n===net)incoming(t,c);else c.close()}});
  inbox=lane(tab);inbox.on('broadcast',{event:'d'},({payload:p})=>{if(R&&n===net)relayed(p)}).subscribe();
  const c=ch=sb.channel('r:'+R.chan,{config:{presence:{key:tab}}}),mineToo=f=>x=>{if(c===ch)f(x.payload||{})};
  c.on('broadcast',{event:'msg'},mineToo(m=>{
      if(typeof m.id!=='string'||typeof m.body!=='string'||!m.body||m.author===R.me)return;
      stopType(m.author);const away=!bottom();
      quick.set(m.id.slice(0,40),{id:m.id.slice(0,40),author:String(m.author).slice(0,40),name:String(m.name||'Guest').slice(0,40),body:m.body.slice(0,4000),reply:okRef(m.reply),created_at:new Date().toISOString(),at:Date.now()});
      paint();if(away)$('jump').hidden=false;markSeen();later(500)}))
   .on('broadcast',{event:'undo'},mineToo(p=>{const f=files.find(m=>m.id===p.id&&(m.author===p.a||R.members.some(x=>x.host&&x.author===p.a)));if(f)return dropFile(f);quick.delete(p.id);later(0)}))
   .on('broadcast',{event:'file'},mineToo(offered)).on('broadcast',{event:'get'},mineToo(p=>{if(p.to===tab)give(p)}))
   .on('broadcast',{event:'gone'},mineToo(p=>{if(Array.isArray(p.ids))for(const m of files.filter(m=>(m.author===p.a||R.members.some(x=>x.host&&x.author===p.a))&&p.a!==R.me&&p.ids.includes(m.id)))dropFile(m)}))
   .on('broadcast',{event:'no'},mineToo(p=>{const m=files.find(f=>f.id===p.id&&f.from===p.from&&f.parts);if(p.to===tab&&m){m.lost=true;paint()}}))
   .on('broadcast',{event:'sig'},mineToo(p=>{if(p.to===tab&&typeof p.from==='string'&&p.d)net?.hear(p.from,p.d)}))
   .on('broadcast',{event:'new'},mineToo(()=>refresh()))
   .on('broadcast',{event:'seen'},mineToo(p=>{if(p.a===R.me||typeof p.id!=='string')return;const all=rows(),i=all.findIndex(m=>m.id===p.id);
      for(let j=0;j<=i;j++)if(all[j].author===R.me&&(!all[j].x||all[j].got.has(p.a))){const s=readBy.get(all[j].id)||new Set();if(!s.has(String(p.a))){s.add(String(p.a));if(all[j].saved)Device.note(all[j].id,{read:[...s]}).catch(()=>{})}readBy.set(all[j].id,s)}paint()}))
   .on('broadcast',{event:'typing'},mineToo(p=>{const a=String(p.a).slice(0,40);if(a===R.me)return;stopType(a);
      recs.delete(a);if(p.on===true&&p.rec===true)recs.add(a);if(p.on===true)typers.set(a,setTimeout(()=>{stopType(a);status()},5000));status()}))
   .on('presence',{event:'sync'},()=>{if(c!==ch)return;const had=[...people_.keys()];people_.clear();for(const[t,v]of Object.entries(c.presenceState())){const p=v.at(-1);people_.set(t,{a:p.a,name:String(p.name||'Guest').slice(0,40)})}
      const o=[...people_.values()].filter(p=>p.a!==R.me);here=[...new Map(o.map(p=>[p.a,p.name])).values()];net?.want(others());if(others().some(t=>!had.includes(t)))setTimeout(()=>{if(R&&c===ch)tellGone()},1500);status();if(o.some(p=>!R.members.some(m=>m.author===p.a)))later(200)})
   .subscribe(s=>{if(c!==ch)return;live=s==='SUBSCRIBED';if(live){c.track({a:R.me,name:nick});castAt='';markSeen();if(!first)refresh()}else here=[];status()})}
const stopType=a=>{clearTimeout(typers.get(a));typers.delete(a)};
function status(){
  const h=$('here');if(!R){h.className='';h.textContent='Connecting…';return}
  const ty=[...typers.keys()].map(a=>R.members.find(m=>m.author===a)?.name||[...people_.values()].find(p=>p.a===a)?.name||'Someone'),doing=ty.length&&[...typers.keys()].every(a=>recs.has(a))?'recording a voice message…':'typing…';
  h.className=live&&(here.length||ty.length)?'on':'';
  h.textContent=!live?'Connecting…':ty.length?list(ty)+verb(ty)+doing:here.length?list(here)+verb(here)+'here now':'No one else is here right now';
  const stick=bottom(),was=$('typing').hidden;$('typing').hidden=!ty.length;$('typing').querySelector('span').textContent=ty.length?list(ty)+verb(ty)+doing:'';if(ty.length&&was&&stick)toEnd()}
function setTyping(v){clearTimeout(typeTimer);if(v)typeTimer=setTimeout(()=>setTyping(false),3000);
  if(R&&(v!==typing||(v&&Date.now()-told>2000))){told=Date.now();cast('typing',{a:R.me,on:v})}typing=v}

const bottom=()=>box.scrollHeight-box.scrollTop-box.clientHeight<120;
const toEnd=()=>{box.scrollTop=box.scrollHeight;$('jump').hidden=true};
const rows=()=>{if(!R)return[];const l=[...R.messages.filter(alive),...[...quick.values()].filter(q=>!R.messages.some(m=>m.id===q.id)),...pend].sort((a,b)=>(a.at||0)-(b.at||0));
  for(const f of files){if(!alive(f))continue;let i=l.findIndex(m=>m.id===f.after);if(i<0&&f.after)i=l.findLastIndex(m=>m.created_at<f.created_at);while(l[i+1]?.file)i++;l.splice(i+1,0,f)}return l};
function markSeen(){
  if(!R||document.hidden||!bottom())return;
  const all=rows(),o=all.filter(m=>m.author!==R.me&&(!m.file||m.file.local)).at(-1);if(!o)return;
  if(live&&castAt!==o.id){castAt=o.id;cast('seen',{a:R.me,id:o.id});let last=all.at(-1);if(last.author===R.me&&!last.sending)cast('seen',{a:R.me,id:last.id})}
  seenAt=o.id;const s=R.messages.filter(m=>m.author!==R.me).at(-1);
  if(s&&R.saved!==s.id){const me=R.members.find(m=>m.author===R.me);if(!me?.read_at||new Date(me.read_at)<new Date(s.created_at)){saveSeen(s)}}}
function saveSeen(s){if(savedId===s.id)return;savedId=s.id;rpc('lc_seen',{p_room:R.id,p_at:s.created_at}).then(({error})=>{if(error)savedId='';else ping2()})}
const ping2=()=>{if(!live)later(3000)};
function readers(m){const s=new Set(readBy.get(m.id)||[]),t=new Date(m.created_at);
  if(!m.sending&&!m.file)for(const p of R.members)if(p.author!==R.me&&p.read_at&&new Date(p.read_at)>=t)s.add(p.author);return[...s]}
function linkify(e,text){e.textContent='';text.split(/(https:\/\/[^\s<>"]+)/).forEach((s,i)=>e.append(i%2?el('a',{href:s,textContent:s,target:'_blank',rel:'noopener noreferrer'}):s))}
/* Replying to one message */
let reply=null;const NAMES={photo:'Photo',video:'Video',voice:'Voice message'};
function setReply(d){reply=d?{id:d.id,kind:d.file?.kind||'text',name:d.author===R.me?'You':d.name,body:d.body}:null;$('rbar').hidden=!reply;if(!reply)return;
  $('rbar').querySelector('b').textContent='Replying to '+(reply.name==='You'?'yourself':reply.name);$('rbar').querySelector('span').textContent=reply.body||NAMES[reply.kind];msg.focus()}
const refOf=()=>{const q=reply;setReply(null);return q?{id:q.id,kind:q.kind}:null};
const okRef=q=>q&&/^[0-9a-f-]{36}$/.test(q.id)&&(q.kind==='text'||NAMES[q.kind])?{id:q.id,kind:q.kind}:null;
function quote(e,q,all){
  const b=e.querySelector('.q');b.hidden=!q;if(!q)return;const o=all.get(q.id);
  b.firstChild.textContent=o?(o.author===R.me?'You':o.name):q.name||'';b.firstChild.hidden=!b.firstChild.textContent;
  b.lastChild.textContent=o?o.body||NAMES[o.file?.kind]||'':q.body||(NAMES[q.kind]?NAMES[q.kind]+' that is gone':'This message is gone')}
function jumpTo(id){const e=els.get(id);if(!e)return toast('That message isn’t shown here any more.');e.scrollIntoView({block:'center',behavior:'smooth'});e.classList.remove('hit');void e.offsetWidth;e.classList.add('hit');setTimeout(()=>e.classList.remove('hit'),1500)}
function swipe(li,go){let x,y,dx=0,on=false;
  li.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY;dx=0;on=e.touches.length===1&&!e.target.closest('input,video')},{passive:true});
  li.addEventListener('touchmove',e=>{if(!on)return;const a=e.touches[0].clientX-x,b=Math.abs(e.touches[0].clientY-y);if(b>14&&dx<14){on=false;li.style.transform='';return}dx=Math.max(0,Math.min(72,a));li.style.transform=dx>10?'translateX('+dx+'px)':''},{passive:true});
  const stop=()=>{if(on&&dx>50)go();on=false;dx=0;li.style.transition='transform .15s';li.style.transform='';setTimeout(()=>li.style.transition='',160)};li.addEventListener('touchend',stop);li.addEventListener('touchcancel',()=>{dx=0;stop()})}
function make(id){
  const li=el('li');li.innerHTML='<div class="name"></div><button type="button" class="q" hidden><b></b><span></span></button><div class="b"></div><div class="meta"><span class="tm"></span><span class="st"><svg viewBox="0 0 19 12" aria-hidden="true"><path d="M1.5 6.5 5 10l7-8.5"/><path class="t2" d="m8.5 9 1 1 7.500-8.500"/></svg><span></span></span></div>';
  const mine=()=>files.find(f=>f.id===id),answer=()=>{const d=rows().find(m=>m.id===id);if(d&&!d.sending&&!d.failed)setReply(d)};
  li.rt=el('button',{type:'button',className:'rt',textContent:'Reply',onclick:answer});li.append(el('button',{type:'button',className:'rp',ariaLabel:'Reply to this message',title:'Reply',onclick:answer}));
  li.lastChild.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6 3 12l6 6M3 12h11a7 7 0 0 1 7 7"/></svg>';
  swipe(li,answer);
  const b=li.del=el('button',{type:'button',textContent:'Delete',ariaLabel:'Delete this message',onclick:async()=>{const f=mine();if(f){cast('undo',{id,a:R.me});if(f.media==='same')Device.bury(id,R.id).catch(()=>{});return dropFile(f)}
    b.disabled=true;const{error}=await rpc('lc_unsend',{p_room:R.id,p_id:id});b.disabled=false;
    if(error)return toast('That message could not be deleted. Try again.');if(!R)return;R.messages=R.messages.filter(r=>r.id!==id);paint();ping()}});
  li.stop=el('button',{type:'button',onclick:()=>{const m=mine();if(m){cast('undo',{id,a:R.me});dropFile(m)}}});li.redo=el('button',{type:'button',textContent:'Try again',onclick:async()=>{const m=mine();if(m&&await someone())offer(m)}});li.keep=el('a',{textContent:'Save'});
  li.querySelector('.b').onclick=()=>{const on=li.classList.contains('pick');log.querySelectorAll('.pick').forEach(x=>x.classList.remove('pick'));if(!on)li.classList.add('pick')};
  return li}
function paint(){
  const stick=first||bottom(),want=[],all=rows(),by=new Map(all.map(m=>[m.id,m]));let prev=null,day='';
  all.forEach((d,i)=>{
    const dt=new Date(d.created_at),t=+dt,dk=dt.toDateString(),mine=d.author===R.me;
    if(dk!==day){day=dk;prev=null;let e=els.get('day'+dk);if(!e)els.set('day'+dk,e=el('li',{className:'day'}));
      e.textContent=dk===new Date().toDateString()?'Today':dt.toLocaleDateString([],{weekday:'long',month:'long',day:'numeric'});want.push(e)}
    let e=els.get(d.id);if(!e)els.set(d.id,e=make(d.id));
    const start=!prev||prev.a!==d.author||t-prev.t>300000,n=all[i+1],last=!n||n.author!==d.author||new Date(n.created_at)-t>300000;
    const rd=mine?readers(d):[];
    e.className=(e.classList.contains('hit')?'hit ':'')+(mine?'mine ':'')+(start?'first ':'')+(rd.length?'read ':'')+(e.classList.contains('pick')?'pick':'');
    const w=e.querySelector('.name'),b=e.querySelector('.b'),m=e.querySelector('.meta');
    const f=d.file;const look=f&&(f.local?'ready':d.lost?'lost':'wait');if(f&&e.look!==look){const n=look==='ready'?(f.kind==='voice'?voice:picture)(d):waitingPic(d);e.pic?e.pic.replaceWith(n):b.before(n);e.pic=n;e.look=look}
    if(e.pic){e.className+=' med';let bar=e.pic.querySelector('.bar');if(d.x&&d.sending&&!bar&&f.kind!=='voice'){bar=el('div',{className:'bar'},el('i'));e.pic.append(bar)}else if(!d.sending&&look==='ready')bar?.remove()}
    b.hidden=!d.body;w.hidden=!start||mine;w.textContent=d.name;
    if(e.tx!==d.body){linkify(b,d.body);e.tx=d.body}
    m.classList.toggle('off',!last&&!mine&&!f);quote(e,d.reply,by);if(d.reply)e.querySelector('.q').onclick=()=>jumpTo(d.reply.id);
    if(!d.sending&&!d.failed){if(!m.contains(e.rt))m.prepend(e.rt)}else e.rt.remove();e.querySelector('.tm').textContent=look==='wait'?'Receiving '+(d.pct||0)+'%':dt.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
    const st=e.querySelector('.st');st.hidden=!mine;if(mine){st.firstChild.style.display=d.sending||d.failed?'none':'';
      st.lastChild.textContent=d.failed?'Not sent':d.sending?(d.x?'Sending '+d.pct+'%':'Sending…'):!rd.length?'Sent':R.members.length<3?'Read':'Read by '+(rd.length>1?rd.length:R.members.find(p=>p.author===rd[0])?.name||1)}
    if((mine||R.host)&&!d.sending&&!d.failed){if(!m.contains(e.del))m.prepend(e.del)}else e.del.remove();
    if(d.failed){if(!m.contains(e.redo))m.prepend(e.redo)}else e.redo.remove();
    if(d.x&&(d.sending||d.failed)){e.stop.textContent=d.failed?'Remove':'Cancel';if(!m.contains(e.stop))m.prepend(e.stop)}else e.stop.remove();
    if(look==='ready'&&!d.sending&&!d.failed){if(!m.contains(e.keep)){e.keep.href=f.local;e.keep.download=saveName(d);mine?m.prepend(e.keep):m.append(e.keep)}}else e.keep.remove();
    prev={a:d.author,t};want.push(e)});
  const keep=new Set(want);for(const[k,e]of els)if(!keep.has(e)){e.pic?.audio?.pause();e.remove();els.delete(k)}
  want.forEach((e,i)=>{if(log.children[i]!==e)log.insertBefore(e,log.children[i]||null)});
  $('empty').hidden=!!all.length;if(stick)toEnd();if(all.length)first=false}
function screen(h,p){$('eh').textContent=h;$('ep').textContent=p}
function size(){msg.style.height='auto';msg.style.height=Math.min(msg.scrollHeight+3,140)+'px';const go=!!(msg.value.trim()||tray.length);$('send').hidden=!go;$('mic').hidden=go;$('send').disabled=!R}
async function send(){
  const body=msg.value.trim();if(!R||(!body&&!tray.length))return;const room=R,g=gen;
  if(tray.length){if($('send').disabled)return;$('send').disabled=true;const ok=await someone();if(g!==gen)return;$('send').disabled=false;if(!ok)return}
  msg.value='';save('draft-'+R.id,'');size();setTyping(false);msg.focus();
  const ref=refOf();
  if(tray.length){const t=tray;tray=[];drawTray();t.forEach((x,i)=>sendFile(x,i?'':body,i?null:ref));return}
  const m={id:crypto.randomUUID(),author:R.me,sending:true,name:nick,body,reply:ref,created_at:new Date().toISOString(),at:Date.now()};
  pend.push(m);cast('msg',{id:m.id,author:m.author,name:nick,body,reply:ref});paint();toEnd();
  const put=()=>rpc('lc_send',{p_room:room.id,p_name:nick,p_body:body,p_id:m.id,...(ref?{p_reply:ref.id,p_rkind:ref.kind}:{})});
  let{data,error}=await put();if(error&&!error.code){await new Promise(r=>setTimeout(r,700));({data,error}=await put())}
  if(g!==gen)return;
  if(error){pend=pend.filter(p=>p!==m);cast('undo',{id:m.id});paint();msg.value=body+(msg.value?'\n'+msg.value:'');save('draft-'+R.id,msg.value);size();
    toast(/too fast/.test(error.message)?'Too many messages at once. Wait a few seconds and send again.':'Message not sent. Check your connection and try again.');return}
  m.sending=false;m.created_at=data;if(!live)later(0);else later(1500);paint()}
function info(v){$('info').hidden=!v;$('binfo').setAttribute('aria-expanded',v);delete $('leave').dataset.sure;if(R)$('leave').textContent=R.host?'Delete this chat':'Leave this chat'}

$('form').onsubmit=e=>{e.preventDefault();send()};
$('send').onpointerdown=e=>e.preventDefault();
msg.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}};
$('rx').onclick=()=>{setReply(null);msg.focus()};msg.addEventListener('keydown',e=>{if(e.key==='Escape'&&reply)setReply(null)});
msg.oninput=()=>{size();if(R)save('draft-'+R.id,msg.value);setTyping(!!msg.value.trim())};
box.onscroll=()=>{if(bottom()){$('jump').hidden=true;markSeen()}};$('jump').onclick=toEnd;
$('more').onclick=async()=>{const h=box.scrollHeight,y=box.scrollTop;limit=Math.min(1000,limit+200);await refresh();box.scrollTop=y+box.scrollHeight-h};
$('mic').onclick=record;$('rno').onclick=()=>{stopRec()};$('ryes').onclick=sendRec;
$('add').onclick=()=>$('file').click();$('file').onchange=e=>{addFiles(e.target.files);e.target.value=''};
msg.onpaste=e=>{const f=[...e.clipboardData.files];if(f.length){e.preventDefault();addFiles(f)}};
const over=v=>$('chat').classList.toggle('drop',v);
$('chat').ondragover=e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();over(true)}};$('chat').ondragleave=e=>{if(!$('chat').contains(e.relatedTarget))over(false)};
$('chat').ondrop=e=>{over(false);if(e.dataTransfer.files.length){e.preventDefault();addFiles(e.dataTransfer.files)}};
$('vclose').onclick=()=>$('view').close();$('view').onclick=e=>{if(e.target===$('vimg'))$('view').close()};
$('back').onclick=()=>go('');$('binfo').onclick=()=>info($('info').hidden);
$('fcode').onsubmit=async e=>{e.preventDefault();const v=$('ncode').value.replace(/[\s-]/g,'').toUpperCase(),b=e.target.querySelector('button');
  if(!/^[A-Z0-9]{4,20}$/.test(v)){toast('Use 4 to 20 letters and numbers, with no symbols.');return $('ncode').focus()}
  b.disabled=true;const{data,error}=await rpc('lc_setcode',{p_room:R.id,p_code:v});b.disabled=false;
  if(error||data!=='ok')return toast(data==='taken'?'That code is already used by another chat. Try a different one.':data==='too fast'?'Too many tries just now. Wait a minute and try again.':'The code wasn’t saved. Try again.');
  $('ncode').value='';toast('Your new code is '+v+'. The old code and link no longer work.');ping();refresh()};
const copy=(b,f)=>async()=>{const t=b.textContent;try{await navigator.clipboard.writeText(f());b.textContent='Copied';setTimeout(()=>b.textContent=t,2000)}catch{toast('Copying was blocked. The link is '+link())}};
$('copy').onclick=copy($('copy'),link);$('copyc').onclick=copy($('copyc'),()=>R.code);
$('clisted').onchange=async e=>{const v=e.target.checked,{error}=await rpc('lc_settings',{p_room:R.id,p_title:R.title,p_listed:v});
  if(error){e.target.checked=!v;toast('That didn’t save. Try again.');return}R.listed=v;shout('list');toast(v?'This chat now shows in open chats.':'This chat is now hidden from open chats.')};
$('keep').onchange=$('media').onchange=async()=>{const room=R.id,lock=v=>$('keep').disabled=$('media').disabled=v;lock(true);
  const{error}=await rpc('lc_keep',{p_room:room,p_minutes:+$('keep').value||null,p_media:$('media').value});if(R?.id!==room)return;lock(false);
  if(error){$('keep').value=R.keep||'';$('media').value=R.media;return toast('That didn’t save. Try again.')}ping();refresh()};
$('leave').onclick=async e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent=R.host?'Delete it for everyone?':'Leave for sure?';return}
  b.disabled=true;const{error}=await rpc('lc_leave',{p_room:R.id});b.disabled=false;if(error)return toast('That didn’t go through. Try again.');ping();shout('list');setTimeout(()=>go(''),150)};
$('sform').onsubmit=e=>{e.preventDefault();const v=$('sname').value.trim();if(!v){toast('Type your name first.');return $('sname').focus()}
  if(!agreed){if(!$('sok').checked){toast('Tick the box to accept the rules first.');return $('sok').focus()}agreed=true;save('chat-rules',RULES)}
  nick=v;save('chat-name',v);route()};
$('who').onclick=()=>{$('sname').value=nick;$('sh').textContent='Change your name';$('sp').textContent='New messages will show this name.';$('sgo').textContent='Save name';$('terms').hidden=true;show('start');$('sname').focus()};
$('fnew').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button'),listed=$('listed').checked;b.disabled=true;
  const{data,error}=await rpc('lc_create',{p_name:nick,p_title:$('title').value.trim()||$('title').placeholder,p_listed:listed});b.disabled=false;
  if(error)return toast(/too many/.test(error.message)?'You already have 20 chats. Delete one first.':'The chat wasn’t created. Try again.');
  $('title').value='';if(listed)shout('list');history.pushState(null,'','#'+data.code);leaveRoom();show('chat');enter(data);info(true)};
$('fjoin').onsubmit=e=>{e.preventDefault();const c=tidy($('jcode').value);if(!c){toast('A chat code has 4 to 20 letters and numbers.');return $('jcode').focus()}$('jcode').value='';go(c)};
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(R)refresh();else home()});
setInterval(()=>{if(document.hidden)return;if(R){refresh();listen()}else home()},20000);
$('sname').value=nick;route();
}
