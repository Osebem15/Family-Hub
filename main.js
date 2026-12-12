import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm'
import {SUPABASE_URL as URL_,SUPABASE_PUBLISHABLE_KEY as KEY} from './config.js'
const app=document.getElementById('app')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
if(!URL_||!KEY||URL_.includes('YOUR-')){app.innerHTML='<main><h1>Almost there</h1><p>Open <code>config.js</code>, paste your Supabase project URL and publishable key, save, then refresh this page.</p></main>';throw 0}
const sb=createClient(URL_,KEY)
const S={user:null,fam:null,role:null,people:[],busy:false}
const msg=(t,k='err')=>`<div class="${k}" role="${k=='err'?'alert':'status'}">${esc(t)}</div>`
const friendly=e=>e?.message?.match(/already played|not valid|expired|not part|Not a member/)?e.message:'Something went wrong. Please try again.'
const ic={Home:'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',Tree:'M12 3v6m0 0a4 4 0 00-4 4v8m4-12a4 4 0 014 4v8M8 21h.01M16 21h.01M12 3h.01',Events:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',Arena:'M7 4h10v5a5 5 0 01-10 0zM5 5H3v2a3 3 0 003 3M19 5h2v2a3 3 0 01-3 3M12 14v4M8 21h8'}
const tabs=r=>`<nav class="tabs" aria-label="Main">${Object.keys(ic).map(k=>`<a href="#/${k.toLowerCase()}" ${r==k.toLowerCase()?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ic[k]}"/></svg>${k}</a>`).join('')}</nav>`
const shell=(r,body)=>`<header class="top"><div class="crest"><i aria-hidden="true">${esc(S.fam.name[0])}</i>${esc(S.fam.name)}</div><a href="#/me">${esc(S.me?.display_name||'Me')}</a></header><main>${body}</main>${tabs(r)}`
const url=async p=>p?(await sb.storage.from('photos').createSignedUrl(p,3600)).data?.signedUrl:null
const ini=n=>n.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()
const av=async p=>{const u=await url(p.photo_path);return u?`<img class="avatar" src="${u}" alt="" loading="lazy">`:`<span class="avatar ${p.claimed_by?'':'un'}" aria-hidden="true">${esc(ini(p.display_name))}</span>`}
const logo='<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><path d="M24 45V24M24 33l-9-9M24 28l9-9" stroke="#5B3A22" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="24" cy="14" r="10" fill="#2D5A4C"/><circle cx="11" cy="22" r="6" fill="#C85A32"/><circle cx="37" cy="17" r="6" fill="#B8923A"/></svg>'
const manager=()=>['owner','admin'].includes(S.role)
const guard=async(btn,fn)=>{if(S.busy)return;S.busy=true;btn&&(btn.disabled=true);try{await fn()}finally{S.busy=false;btn&&(btn.disabled=false)}}

// ---------- auth ----------
function authView(note=''){app.innerHTML=`<div class="auth"><div class="mark">${logo}</div><h1>Family Hub</h1><p class="muted">Find your people. Plan the next get-together. Keep the stories.</p>${note}
<form id="f"><label for="e">Email</label><input id="e" type="email" required autocomplete="email"><label for="p">Password</label><input id="p" type="password" minlength="8" required autocomplete="current-password">
<label for="n">Your name <span class="muted">(new accounts only)</span></label><input id="n" autocomplete="name"><div class="row" style="margin-top:1rem"><button class="primary" data-a="in">Sign in</button><button type="button" data-a="up">Create account</button><button type="button" data-a="reset" class="sm">Forgot password</button></div></form></div>`
 const f=app.querySelector('#f')
 f.onsubmit=ev=>{ev.preventDefault();act('in',ev.submitter)}
 f.querySelectorAll('button[type=button]').forEach(b=>b.onclick=()=>act(b.dataset.a,b))
 async function act(a,b){const E=f.querySelector('#e'),P=f.querySelector('#p'),N=f.querySelector('#n')
  if(a=='reset'?!E.reportValidity():!f.reportValidity())return
  await guard(b,async()=>{let r
   if(a=='reset'){r=await sb.auth.resetPasswordForEmail(E.value,{redirectTo:location.origin});return authView(r.error?msg('Could not send the reset link.'):msg('Check your email for a reset link.','ok'))}
   r=a=='up'?await sb.auth.signUp({email:E.value,password:P.value,options:{data:{display_name:N.value.trim()}}}):await sb.auth.signInWithPassword({email:E.value,password:P.value})
   if(r.error)authView(msg(a=='up'?'Could not create that account. Try a stronger password, or sign in if you already have one.':'Email or password is not right.'))
   else if(a=='up'&&!r.data.session)authView(msg('Account created. Confirm your email, then sign in.','ok'))
   else boot()})}}
function recoveryView(note=''){app.innerHTML=`<div class="auth"><div class="mark">${logo}</div><h1>Choose a new password</h1>${note}<form id="r"><label for="np1">New password</label><input id="np1" type="password" minlength="8" required autocomplete="new-password"><button class="primary" style="margin-top:.8rem">Save password</button></form></div>`
 app.querySelector('#r').onsubmit=ev=>{ev.preventDefault();guard(ev.submitter,async()=>{const {error}=await sb.auth.updateUser({password:ev.target.np1.value});if(error)return recoveryView(msg('Could not save that password. Use at least 8 characters.'));S.recovering=false;boot()})}}

// ---------- onboarding ----------
function onboard(note=''){app.innerHTML=`<div class="auth"><div class="mark">${logo}</div><h1>Welcome${S.me?', '+esc(S.me.display_name):''}</h1><p>Start a family space, or join one with an invitation code.</p>${note}
<form id="c"><label for="fn">Family name</label><input id="fn" required minlength="2" placeholder="e.g. The Osebeyo Family"><button class="primary" style="margin-top:.8rem">Create family</button></form><hr style="margin:1.5rem 0;border:0;border-top:1px solid var(--line)">
<form id="j"><label for="jc">Invitation code</label><input id="jc" required autocomplete="off"><button style="margin-top:.8rem">Join family</button></form><p><button class="sm" id="out">Sign out</button></p></div>`
 const go=(f,rpc,arg)=>app.querySelector(f).onsubmit=async ev=>{ev.preventDefault();await guard(ev.submitter,async()=>{const {error}=await sb.rpc(rpc,arg(ev.target));error?onboard(msg(friendly(error))):boot()})}
 go('#c','create_family',f=>({fname:f.fn.value}));go('#j','join_family',f=>({c:f.jc.value.trim()}))
 app.querySelector('#out').onclick=()=>sb.auth.signOut()}

// ---------- views ----------
const greet=()=>{const h=new Date().getHours();return h<12?'Good morning':h<17?'Good afternoon':'Good evening'}
const fmt=(d,o)=>new Date(d).toLocaleString('en-NG',o)
async function home(){
 const [ev,act,pp]=await Promise.all([sb.from('events').select('*').eq('family_id',S.fam.id).gte('starts_at',new Date().toISOString()).order('starts_at').limit(3),sb.from('activity').select('*').eq('family_id',S.fam.id).order('created_at',{ascending:false}).limit(5),sb.from('people').select('display_name,birth_month,birth_day,photo_path,claimed_by').eq('family_id',S.fam.id)])
 const m=new Date().getMonth()+1,bd=(pp.data||[]).filter(p=>p.birth_month==m).sort((a,b)=>a.birth_day-b.birth_day)
 const next=ev.data?.[0]
 return `<section class="hero"><h1>${greet()}, ${esc(S.me?.display_name)}.</h1><p>${next?`Next up: ${esc(next.title)}, ${fmt(next.starts_at,{weekday:'long',day:'numeric',month:'short'})}.`:'No gatherings planned yet. Someone has to start it.'}</p>${next?'<a class="btn" href="#/events" style="display:inline-grid;place-items:center;text-decoration:none">See details</a>':manager()?'<a class="btn" href="#/events" style="display:inline-grid;place-items:center;text-decoration:none">Plan a gathering</a>':''}</section>
 <h2>Birthdays this month</h2>${bd.length?`<div class="row" style="overflow-x:auto;gap:1rem;padding-bottom:.4rem">${(await Promise.all(bd.map(async p=>`<div style="text-align:center;min-width:64px">${await av(p)}<div style="font-size:.85rem">${esc(p.display_name.split(' ')[0])}</div><div class="muted num">${p.birth_day}/${m}</div></div>`))).join('')}</div>`:'<div class="empty">No birthdays on record this month. Add birth dates on the Tree page.</div>'}
 <h2 style="margin-top:1.4rem">Recent updates</h2>${act.data?.length?act.data.map(a=>`<div class="card"><div>${esc(a.text)}</div><div class="muted">${fmt(a.created_at,{day:'numeric',month:'short'})}</div></div>`).join(''):'<div class="empty">Quiet so far. Updates from your family will show up here.</div>'}
 ${manager()?'<div class="row"><a href="#/tree">Add a relative</a><a href="#/me">Invite someone</a></div>':''}`}

async function peopleList(q){
 const [{data:pp,error},{data:rel}]=await Promise.all([sb.from('people').select('*').eq('family_id',S.fam.id).order('display_name'),sb.from('relationships').select('parent_id,child_id').eq('family_id',S.fam.id)])
 if(error)return msg('Could not load the family tree.')
 S.people=pp;const by=Object.fromEntries(pp.map(p=>[p.id,p]))
 const list=pp.filter(p=>(p.display_name+' '+(p.branch||'')+' '+(p.city||'')).toLowerCase().includes(q.trim().toLowerCase()))
 if(!list.length)return `<div class="empty">${pp.length?'No one matches that search.':'Nobody here yet. Start with the oldest person you know and build outward.'}</div>`
 return (await Promise.all(list.map(async p=>{
  const par=(rel||[]).filter(r=>r.child_id==p.id).map(r=>by[r.parent_id]?.display_name).filter(Boolean),kids=(rel||[]).filter(r=>r.parent_id==p.id).length
  const meta=[par.length?'Child of '+par.join(' & '):'',kids?kids+(kids>1?' children':' child'):'',p.branch,p.city,p.birth_year].filter(Boolean).map(esc).join(', ')
  return `<div class="card person">${await av(p)}<div class="grow"><h3>${esc(p.display_name)}</h3><div class="muted">${meta}</div></div><span class="badge ${p.claimed_by?'':'un'}">${p.claimed_by?'Joined':'Not joined yet'}</span>${manager()?`<button class="sm" data-rm="${p.id}" aria-label="Remove ${esc(p.display_name)}">Remove</button>`:''}</div>`}))).join('')}
async function tree(){
 const list=await peopleList('');const pp=S.people||[]
 return `<h1>Family tree</h1><label for="q" class="muted">Search by name, branch or city</label><input id="q" type="search" autocomplete="off">
 ${manager()?`<details class="card" style="margin-top:.8rem"><summary><b>Add a relative</b></summary><form id="np"><label for="dn">Name</label><input id="dn" required maxlength="80"><label for="br">Branch</label><input id="br" placeholder="e.g. Paternal" maxlength="40"><label for="ct">City</label><input id="ct" maxlength="60"><div class="row"><div class="grow"><label for="by">Birth year</label><input id="by" type="number" min="1850" max="2100"></div><div class="grow"><label for="bm">Month</label><input id="bm" type="number" min="1" max="12"></div><div class="grow"><label for="bdy">Day</label><input id="bdy" type="number" min="1" max="31"></div></div>
 <label for="pa">Parent</label><select id="pa"><option value="">None</option>${pp.map(p=>`<option value="${p.id}">${esc(p.display_name)}</option>`).join('')}</select>
 <label for="ph">Photo</label><input id="ph" type="file" accept="image/*"><label><input type="checkbox" id="ag" style="width:auto;min-height:0"> They agree to appear in the Arena game</label><button class="primary" style="margin-top:.8rem">Save relative</button></form></details>`:''}
 <div id="plist" style="margin-top:1rem">${list}</div>`}
const treeBind=()=>{const q=document.getElementById('q'),box=document.getElementById('plist')
 const bindRm=()=>box.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>confirm('Remove this person from the tree?')&&guard(b,async()=>{const {error}=await sb.from('people').delete().eq('id',b.dataset.rm);error?alert('Could not remove this person.'):route()}))
 bindRm();q.oninput=()=>{clearTimeout(q.t);q.t=setTimeout(async()=>{box.innerHTML=await peopleList(q.value);bindRm()},250)}
 const f=document.getElementById('np');f&&(f.onsubmit=ev=>{ev.preventDefault();guard(ev.submitter,async()=>{let path=null;const file=f.ph.files[0]
  if(file){if(!file.type.startsWith('image/')||file.size>3e6)return alert('Choose an image under 3 MB.');path=`${S.fam.id}/${crypto.randomUUID()}`;const u=await sb.storage.from('photos').upload(path,file,{contentType:file.type});if(u.error)return alert('Photo upload failed.')}
  const {data,error}=await sb.from('people').insert({family_id:S.fam.id,display_name:f.dn.value.trim(),branch:f.br.value.trim()||null,city:f.ct.value.trim()||null,birth_year:f.by.value||null,birth_month:f.bm.value||null,birth_day:f.bdy.value||null,photo_path:path,allow_in_games:f.ag.checked&&!!path}).select().single()
  if(error)return alert('Could not save this person. Check the birth date and try again.')
  if(f.pa.value)await sb.from('relationships').insert({family_id:S.fam.id,parent_id:f.pa.value,child_id:data.id})
  await sb.from('activity').insert({family_id:S.fam.id,text:`${data.display_name} was added to the tree`});route()})})}

async function events(){
 const {data,error}=await sb.from('events').select('*,rsvps(user_id,status)').eq('family_id',S.fam.id).gte('starts_at',new Date(Date.now()-864e5).toISOString()).order('starts_at');if(error)return msg('Could not load events.')
 const cards=data.map(e=>{const d=new Date(e.starts_at),mine=e.rsvps.find(r=>r.user_id==S.user.id)?.status,c=s=>e.rsvps.filter(r=>r.status==s).length
  return `<article class="card"><div class="person"><div class="date"><span>${fmt(d,{month:'short'}).toUpperCase()}</span><b class="num">${d.getDate()}</b></div><div class="grow"><h3>${esc(e.title)}</h3><div class="muted">${fmt(d,{weekday:'short',hour:'numeric',minute:'2-digit'})}${e.location?' · '+esc(e.location):''}</div></div></div>${e.description?`<p>${esc(e.description)}</p>`:''}
  <div class="rsvp" role="group" aria-label="RSVP for ${esc(e.title)}">${[['going','Going'],['maybe','Maybe'],['no','Can’t make it']].map(([s,l])=>`<button class="sm" data-e="${e.id}" data-s="${s}" aria-pressed="${mine==s}">${l} <span class="num">${c(s)}</span></button>`).join('')}</div>${manager()?`<button class="sm" data-del="${e.id}" style="margin-top:.6rem">Delete</button>`:''}</article>`}).join('')
 return `<h1>Events</h1>${cards||'<div class="empty">Nothing planned. When someone creates a gathering, it appears here.</div>'}
 ${manager()?`<details class="card"><summary><b>New event</b></summary><form id="ne"><label for="t">Title</label><input id="t" required><label for="w">Date and time</label><input id="w" type="datetime-local" required><label for="l">Location</label><input id="l"><label for="d">Details</label><textarea id="d" rows="3"></textarea><button class="primary" style="margin-top:.8rem">Save event</button></form></details>`:''}`}
const eventsBind=()=>{document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>guard(b,async()=>{const {error}=await sb.from('rsvps').upsert({event_id:b.dataset.e,user_id:S.user.id,status:b.dataset.s});error?alert('Could not save your answer.'):route()}))
 document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>confirm('Delete this event?')&&guard(b,async()=>{await sb.from('events').delete().eq('id',b.dataset.del);route()}))
 const f=document.getElementById('ne');f&&(f.onsubmit=ev=>{ev.preventDefault();guard(ev.submitter,async()=>{const {error}=await sb.from('events').insert({family_id:S.fam.id,title:f.t.value.trim(),starts_at:new Date(f.w.value).toISOString(),location:f.l.value||null,description:f.d.value||null,created_by:S.user.id});if(error)return alert('Could not save the event.');await sb.from('activity').insert({family_id:S.fam.id,text:`New gathering: ${f.t.value.trim()}`});route()})})}

// The answer is chosen and checked in the database (daily_challenge / submit_guess), never in the browser.
async function arena(){
 const [{data:ch,error},{data:lb}]=await Promise.all([sb.rpc('daily_challenge',{fid:S.fam.id}),sb.from('leaderboard').select('*').eq('family_id',S.fam.id).order('points',{ascending:false}).limit(10)])
 if(error)return msg('Could not load today’s challenge.')
 const board=lb?.length?`<ol class="board">${lb.map(r=>`<li><span>${esc(r.display_name)}</span><b class="num">${r.points}</b></li>`).join('')}</ol>`:'<div class="empty">No scores yet. Be the first on the board.</div>'
 let game
 if(!ch.ready)game='<div class="empty">The challenge needs at least four people on the tree, and one with a photo who agreed to play. Add them on the Tree page.</div>'
 else if(ch.result)game=`<div class="${ch.result.correct?'ok':'err'}">${ch.result.correct?'You got it. +10 points.':'Not this time. +1 point for playing.'} A new face tomorrow.</div>`
 else{const u=await url(ch.photo);game=`<figure class="polaroid"><img src="${u||''}" alt="Photo of a relative to guess"><figcaption>Who is this?</figcaption></figure><div class="opts">${ch.options.map(o=>`<button data-g="${o.id}">${esc(o.name)}</button>`).join('')}</div><p class="muted">Right answer: 10 points. Wrong: 1 point. One try a day.</p>`}
 return `<h1>Family Arena</h1><h2>Guess the relative</h2>${game}<h2 style="margin-top:1.5rem">Leaderboard</h2>${board}`}
const arenaBind=()=>document.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>guard(b,async()=>{const {error}=await sb.rpc('submit_guess',{fid:S.fam.id,guess:b.dataset.g});error?alert(friendly(error)):route()}))

async function me(){
 const inv=manager()?(await sb.from('invitations').select('*').eq('family_id',S.fam.id).is('used_by',null).gt('expires_at',new Date().toISOString())).data:[]
 return `<h1>Profile</h1><form id="pf" class="card"><label for="dn">Display name</label><input id="dn" required value="${esc(S.me.display_name)}"><label for="bio">About you</label><textarea id="bio" rows="3">${esc(S.me.bio||'')}</textarea><button class="primary" style="margin-top:.8rem">Save profile</button></form>
 ${manager()?`<h2>Invite family</h2><div class="card"><button id="mk">Make an invitation code</button>${inv.map(i=>`<p>Code <b class="num">${i.code}</b> <span class="muted">valid 14 days, one use</span></p>`).join('')}</div>`:''}
 <p><button id="out">Sign out</button></p>`}
const meBind=()=>{document.getElementById('out').onclick=()=>sb.auth.signOut()
 document.getElementById('pf').onsubmit=ev=>{ev.preventDefault();const f=ev.target;guard(ev.submitter,async()=>{const {error}=await sb.from('profiles').update({display_name:f.dn.value.trim(),bio:f.bio.value||null}).eq('id',S.user.id);if(error)return alert('Could not save.');S.me.display_name=f.dn.value.trim();route()})}
 const mk=document.getElementById('mk');mk&&(mk.onclick=()=>guard(mk,async()=>{await sb.from('invitations').insert({family_id:S.fam.id,created_by:S.user.id});route()}))}

const R={home:[home],tree:[tree,treeBind],events:[events,eventsBind],arena:[arena,arenaBind],me:[me,meBind]}
async function route(){if(!S.fam)return;const r=(location.hash.slice(2)||'home');const [fn,bind]=R[r]||R.home
 app.innerHTML=shell(r,'<div class="skel"></div><div class="skel"></div>')
 let h;try{h=await fn()}catch{h=msg('Something went wrong loading this page. Please try again.')}
 app.innerHTML=shell(r,h);if(!h.startsWith('<div class="err"'))bind&&bind();scrollTo(0,0)}
async function boot(){if(S.recovering)return recoveryView()
 const {data:{session}}=await sb.auth.getSession();if(!session)return authView()
 S.user=session.user;S.me=(await sb.from('profiles').select('*').eq('id',S.user.id).maybeSingle()).data||{display_name:(session.user.email||'').split('@')[0]}
 const {data:m,error}=await sb.from('memberships').select('role,families(id,name)').eq('user_id',S.user.id).limit(1)
 if(error)return authView(msg('Could not load your family. Please sign in again.'))
 if(!m?.length)return onboard();S.fam=m[0].families;S.role=m[0].role;route()}
sb.auth.onAuthStateChange(ev=>{if(ev=='SIGNED_OUT'){S.fam=null;S.user=null;authView()}if(ev=='PASSWORD_RECOVERY'){S.recovering=true;recoveryView()}})
addEventListener('hashchange',route);boot()
