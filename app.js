{
const URL_='https://cmcdyjqcuwapblnvbhgg.supabase.co',KEY='sb_publishable_JgeCY7uuQaFShJ_fmTxJmQ_LZ414BM4';
const $=i=>document.getElementById(i),box=$('scroll'),log=$('log'),msg=$('msg');
const load=k=>{try{return localStorage.getItem(k)||''}catch{return''}},save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const code=n=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
let key=load('chat-key');if(!key){key=code(24);save('chat-key',key)}
let nick=load('chat-name'),room='',rows=[],pend=[],els=new Map(),here=[],limit=200,live=false,first=true,typing=false,typeTimer,noteTimer,err='',ch,busy=false,again=false;
const sb=supabase.createClient(URL_,KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const tab=code(9);

const bottom=()=>box.scrollHeight-box.scrollTop-box.clientHeight<90;
const toEnd=()=>{box.scrollTop=box.scrollHeight;$('jump').hidden=true};
const list=a=>a.length<3?a.join(' and '):a[0]+' and '+(a.length-1)+' others';
function linkify(el,text){el.textContent='';text.split(/(https:\/\/[^\s<>"]+)/).forEach((s,i)=>{
  if(i%2){const a=document.createElement('a');a.href=s;a.textContent=s;a.target='_blank';a.rel='noopener noreferrer';el.append(a)}else el.append(s)})}
function make(id){
  const li=document.createElement('li');li.innerHTML='<div class="who"></div><div class="b"></div><div class="meta"><span></span></div>';
  const b=li.del=document.createElement('button');b.type='button';b.textContent='Delete';b.setAttribute('aria-label','Delete this message');
  b.onclick=async()=>{b.disabled=true;const{error}=await sb.rpc('chat_delete',{p_room:room,p_key:key,p_id:id});b.disabled=false;
    if(error)return flash('That message could not be deleted. Try again.');rows=rows.filter(r=>r.id!==id);paint();ping()};
  return li}
function paint(){
  const stick=first||bottom(),want=[],all=[...rows,...pend];let prev=null,day='';
  all.forEach((d,i)=>{
    const dt=new Date(d.created_at),t=+dt,dk=dt.toDateString(),who=d.mine?'me':d.author;
    if(dk!==day){day=dk;prev=null;let e=els.get('day'+dk);if(!e){e=document.createElement('li');e.className='day';els.set('day'+dk,e)}
      e.textContent=dk===new Date().toDateString()?'Today':dt.toLocaleDateString([],{weekday:'long',month:'long',day:'numeric'});want.push(e)}
    let e=els.get(d.id);if(!e){e=make(d.id);els.set(d.id,e)}
    const start=!prev||prev.who!==who||prev.name!==d.name||t-prev.t>300000,n=all[i+1];
    const last=!n||(n.mine?'me':n.author)!==who||new Date(n.created_at)-t>300000;
    e.className=(d.mine?'mine ':'')+(start?'first ':'')+(d.sending?'sending':'');
    const [w,b,m]=e.children;w.hidden=!start||d.mine;w.textContent=d.name;
    if(e.tx!==d.body){linkify(b,d.body);e.tx=d.body}
    m.hidden=!last&&!d.mine;m.firstChild.textContent=d.sending?'Sending…':dt.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
    if(d.mine&&!d.sending){if(!m.contains(e.del))m.append(e.del)}else e.del.remove();
    prev={who,t,name:d.name};want.push(e)});
  const keep=new Set(want);for(const [k,e] of els)if(!keep.has(e)){e.remove();els.delete(k)}
  want.forEach((e,i)=>{if(log.children[i]!==e)log.insertBefore(e,log.children[i]||null)});
  $('empty').hidden=!!all.length;log.hidden=!all.length;if(stick)toEnd()}
function screen(h,p){$('eh').textContent=h;$('ep').textContent=p}
function flash(t){err=t;people();clearTimeout(noteTimer);noteTimer=setTimeout(()=>{err='';people()},7000)}
function people(){
  const h=$('here'),names=here.map(p=>p.name);h.className=live&&names.length?'on':'';
  h.textContent=!live?'Connecting…':names.length?list(names)+(names.length>1?' are':' is')+' here now':'No one else is here right now';
  const ty=here.filter(p=>typers.has(p.tab)).map(p=>p.name);
  $('note').textContent=err||(ty.length?list(ty)+(ty.length>1?' are':' is')+' typing…':'')}
const track=()=>{if(live)ch.track({name:nick,tab})};
const ping=()=>{if(live)ch.send({type:'broadcast',event:'new',payload:{}})};
let told=0;const typers=new Map();
function setTyping(v){clearTimeout(typeTimer);if(v)typeTimer=setTimeout(()=>setTyping(false),3000);
  if(live&&(v!==typing||(v&&Date.now()-told>2000))){told=Date.now();ch.send({type:'broadcast',event:'typing',payload:{tab,on:v}})}typing=v}
function heard({payload:p}){const k=String(p?.tab).slice(0,40);clearTimeout(typers.get(k));typers.delete(k);
  if(p?.on===true)typers.set(k,setTimeout(()=>{typers.delete(k);people()},5000));people()}
function size(){msg.style.height='auto';msg.style.height=Math.min(msg.scrollHeight+3,140)+'px';$('send').disabled=!msg.value.trim()}
async function read(){
  if(busy){again=true;return}busy=true;
  const{data,error}=await sb.rpc('chat_read',{p_room:room,p_key:key,p_limit:limit}).then(r=>r,e=>({error:e}));
  busy=false;
  if(error){if(!rows.length)screen('Can’t reach the chat','Check your internet connection. This page keeps trying.');else flash('Can’t reach the chat. Trying again…')}
  else{
    const old=new Set(rows.map(r=>r.id)),away=!bottom();rows=data.reverse();
    const got=new Set(rows.map(r=>r.id));pend=pend.filter(p=>!got.has(p.id));$('more').hidden=data.length<limit||limit>=1000;
    if(!rows.length)screen('No messages yet','Copy the invite link and send it to someone, or write the first message now.');
    paint();const z=rows.at(-1);if(!first&&away&&z&&!old.has(z.id)&&!z.mine)$('jump').hidden=false;if(rows.length)first=false}
  if(again){again=false;read()}}
async function send(){
  const body=msg.value.trim();if(!body)return;
  msg.value='';save('chat-draft','');size();setTyping(false);msg.focus();
  const m={id:crypto.randomUUID(),mine:true,sending:true,name:nick,body,created_at:new Date().toISOString()};pend.push(m);paint();toEnd();
  const go=()=>sb.rpc('chat_send',{p_room:room,p_key:key,p_name:nick,p_body:body,p_id:m.id}).then(r=>r,e=>({error:e}));
  let{error}=await go();if(error&&!error.code){await new Promise(r=>setTimeout(r,800));({error}=await go())}
  if(error){pend=pend.filter(p=>p!==m);paint();msg.value=body+(msg.value?'\n'+msg.value:'');save('chat-draft',msg.value);size();
    flash(/too fast/.test(error.message)?'Too many messages at once. Wait a few seconds and send again.':'Message not sent. Check your connection and try again.');return}
  ping();read()}
function join(){
  ch=sb.channel('chat:'+room,{config:{presence:{key:tab}}});
  ch.on('broadcast',{event:'new'},read).on('broadcast',{event:'typing'},heard).on('presence',{event:'sync'},()=>{
    here=Object.values(ch.presenceState()).map(a=>a.at(-1)).filter(p=>p.tab!==tab).map(p=>({name:String(p.name||'Guest').slice(0,40),tab:p.tab}));people()})
  .subscribe(s=>{live=s==='SUBSCRIBED';if(live){track();read()}else here=[];people()});
  setInterval(()=>{if(!document.hidden)read()},20000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)read()});read()}
function enter(){$('start').hidden=true;$('chat').hidden=false;$('nick').value=nick;msg.value=load('chat-draft');size();people();screen('Opening the chat','This takes a moment.');join();msg.focus()}
function openSet(v){$('set').hidden=!v;$('openset').setAttribute('aria-expanded',v);$('openset').textContent=v?'Close':'Settings'}

$('form').onsubmit=e=>{e.preventDefault();send()};
msg.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}};
msg.oninput=()=>{size();save('chat-draft',msg.value);setTyping(!!msg.value.trim())};
box.onscroll=()=>{if(bottom())$('jump').hidden=true};$('jump').onclick=toEnd;
$('more').onclick=async()=>{const h=box.scrollHeight,y=box.scrollTop;limit=Math.min(1000,limit+200);await read();box.scrollTop=y+box.scrollHeight-h};
$('openset').onclick=()=>openSet($('set').hidden);
$('nameform').onsubmit=e=>{e.preventDefault();const v=$('nick').value.trim();if(!v)return $('nick').focus();nick=v;save('chat-name',nick);track();openSet(false);msg.focus()};
$('copy').onclick=async()=>{const b=$('copy');try{await navigator.clipboard.writeText(location.href);b.textContent='Link copied';setTimeout(()=>b.textContent='Copy invite link',2500)}catch{flash('Copy the address from your browser’s address bar instead.')}};
const r=location.hash.slice(1);if(/^[A-Za-z0-9_-]{22,64}$/.test(r))room=r;
addEventListener('hashchange',()=>location.reload());
$('sname').value=nick;$('sh').textContent=room?'You’re invited to chat':'Start a chat';
$('sp').textContent=room?'Type your name to join. No account needed.':'You’ll get a private link to send to anyone. No account needed.';
$('sgo').textContent=room?'Join chat':'Start chat';
$('sform').onsubmit=e=>{e.preventDefault();const v=$('sname').value.trim();if(!v)return $('sname').focus();nick=v;save('chat-name',nick);
  if(!room){room=code(18);history.replaceState(null,'','#'+room)}enter()};
if(room&&nick)enter();else $('sname').focus();
}
