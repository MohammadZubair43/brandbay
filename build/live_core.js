/* ================= LIVE DATA (Supabase) ================= */
const SB_URL="https://wmyztofammiyhklyhyoa.supabase.co";
const SB_KEY="sb_publishable_X6eF6Arf--zYRG3xGmLKAQ_t0d21mdI";
// A password-reset email link opens the site with "type=recovery" in the address. Note it before Supabase reads and clears it.
const RECOVERY=/type=recovery/.test(location.hash);
const sb=window.supabase.createClient(SB_URL,SB_KEY);
const blank=()=>({users:[],requests:[],drafts:[],messages:[],invoices:[],reviews:[],brandkits:{},socials:{},posts:[],bookings:[],notifs:[],activity:[],brandfiles:[],packages:[],calls:[],apps:[],current:null});
let S=blank(),profile=null,booted=false,live=null;
const save=()=>{};
const dOnly=t=>t?String(t).slice(0,10):"";
const hm=t=>t?String(t).slice(0,5):"";
async function q(p){const {data,error}=await p;if(error)throw error;return data}
function friendly(e){const m=(e&&(e.message||e.error_description))||"";
  if(/row-level security|permission denied/i.test(m))return "You don't have permission to do that.";
  if(/Failed to fetch|NetworkError|network/i.test(m))return "Can't reach BrandBay right now. Check your internet and try again.";
  return m||"Something went wrong. Please try again."}
function mapProfile(p){return{id:p.id,name:p.name,email:p.email||"",phone:p.phone||"",role:p.role,status:p.status,company:p.company,industry:p.industry,address:p.address,handle:p.handle,followers:p.followers,rate:p.rate,bio:p.bio,niche:p.niche,category:p.category,city:p.city,dept:p.dept,joined:dOnly(p.created_at)}}

/* ---- load only what's needed ----
   Each role's screens live in their own file (js/<role>.<hash>.js) and load after login.
   Chat messages load only on the Messages page and inside a campaign. */
const CHUNKS=__CHUNKS__;const chunkState={};
function loadRole(r){if(!CHUNKS[r]||chunkState[r]===true)return Promise.resolve();if(chunkState[r])return chunkState[r];
  return chunkState[r]=new Promise((ok,no)=>{const el=document.createElement("script");el.src=CHUNKS[r];el.async=true;
    el.onload=()=>{chunkState[r]=true;ok()};
    el.onerror=()=>{chunkState[r]=null;el.remove();no(new Error("Couldn't load this page. Check your internet and try again."))};
    document.head.appendChild(el)})}
const roleReady=r=>!CHUNKS[r]||chunkState[r]===true;
const needsMsgs=()=>route==="messages"||route.startsWith("c-");
const mapMsg=(m,ref)=>({req:ref.get(m.campaign_id),from:m.sender_id,text:m.body||"",file:m.file_path||"",fname:m.file_name||"",fsize:m.file_size||0,at:m.created_at});
let msgsLoading=null;
function ensureMessages(){if(S.msgsLoaded||msgsLoading)return;
  const uid=S.current,ref=new Map(S.requests.map(x=>[x.dbid,x.id]));
  msgsLoading=q(sb.from("messages").select("*").order("id"))
    .then(rows=>{if(S.current===uid){S.messages=rows.map(m=>mapMsg(m,ref));S.msgsLoaded=true}})
    .catch(e=>{console.error(e);S.msgsLoaded=true;toast(friendly(e))})
    .finally(()=>{msgsLoading=null;render()})}
const loadingView=t=>`<div class="empty" style="padding:48px 0" role="status">${t}</div>`;

async function loadAll(){
  const uid=S.current;if(!uid){S=blank();return}
  const staff=profile&&profile.role==="employee"&&profile.status==="Active";
  const [people,camps,drafts,msgs,invs,revs,kits,socs,posts,bks,notifs,acts,bfiles,calls,apps]=await Promise.all([
    q(sb.from(staff?"profiles":"directory").select("*")),
    q(sb.from("campaigns").select("*")),
    q(sb.from("drafts").select("*").order("id")),
    needsMsgs()?q(sb.from("messages").select("*").order("id")):Promise.resolve([]),
    q(sb.from("invoices").select("*")),
    q(sb.from("reviews").select("*")),
    q(sb.from("brand_kits").select("*")),
    q(sb.from("social_accounts").select("*")),
    q(sb.from("posts").select("*").order("id")),
    q(sb.from("bookings").select("*")),
    q(sb.from("notifications").select("*").order("id",{ascending:false}).limit(50)),
    staff?q(sb.from("activity").select("*").order("id",{ascending:false}).limit(200)):Promise.resolve([]),
    q(sb.from("brand_files").select("*").order("id",{ascending:false})),
    // shoot calls (update 008): if that update isn't in the database yet, the rest of the site still works
    q(sb.from("shoot_calls").select("*").order("id",{ascending:false})).catch(()=>[]),
    q(sb.from("shoot_applications").select("*").order("id")).catch(()=>[])
  ]);
  const ref=new Map(camps.map(c=>[c.id,c.ref]));
  const N={...blank(),current:uid};
  N.users=people.map(mapProfile).filter(u=>u.id!==uid);
  if(profile)N.users.push(mapProfile(profile));
  N.requests=camps.map(c=>({id:c.ref,dbid:c.id,biz:c.business_id,pro:c.manager_id,title:c.title,goal:c.goal||"—",audience:c.audience||"",pkg:c.package,platforms:c.platforms||[],services:c.services||[],budget:c.budget,stage:c.stage,created:dOnly(c.created_at),deadline:c.deadline||dOnly(c.created_at),notes:c.notes||"",research:Object.assign({audience:"",competitors:"",hashtags:""},c.research||{})}));
  N.drafts=drafts.map(d=>({id:"D"+d.id,dbid:d.id,req:ref.get(d.campaign_id),pro:d.manager_id,type:d.type,platform:d.platform,caption:d.caption,hashtags:d.hashtags||"",date:d.post_date,status:d.status,feedback:d.feedback||""}));
  N.messages=msgs.map(m=>mapMsg(m,ref));N.msgsLoaded=needsMsgs();
  N.brandfiles=bfiles.map(f=>({id:f.id,biz:f.business_id,path:f.path,name:f.name,size:f.size,by:f.uploaded_by,at:f.created_at}));
  N.invoices=invs.map(i=>({id:i.ref,dbid:i.id,req:ref.get(i.campaign_id),biz:i.business_id,amount:i.amount,status:i.status,due:i.due}));
  N.reviews=revs.map(r=>({req:ref.get(r.campaign_id)||"",pro:r.manager_id,biz:r.business_id,stars:r.stars,text:r.body||"",at:dOnly(r.created_at)}));
  kits.forEach(k=>N.brandkits[k.business_id]={tone:k.tone||"Friendly",colors:(k.colors&&k.colors.length?k.colors:["#D63A6E","#17152B","#FFFFFF"]),hashtags:k.hashtags||"",audience:k.audience||"",dos:k.dos||"",donts:k.donts||""});
  socs.forEach(s=>{(N.socials[s.business_id]=N.socials[s.business_id]||{})[s.platform]=s.connected?{on:true,handle:s.handle||"",followers:s.followers||0,growth:s.growth||0}:{on:false}});
  N.posts=posts.map(p=>({id:"P"+p.id,dbid:p.id,biz:p.business_id,platform:p.platform,type:p.type,caption:p.caption,hashtags:p.hashtags||"",date:p.post_date,time:hm(p.post_time),status:p.status}));
  N.bookings=bks.map(b=>({id:b.ref,dbid:b.id,inf:b.influencer_id,biz:b.business_id,req:b.campaign_id?ref.get(b.campaign_id)||"":"",by:b.booked_by,date:b.shoot_date,time:hm(b.shoot_time),location:b.location,deliverable:b.deliverable,fee:b.fee,brief:b.brief||"",status:b.status,link:b.upload_link||"",path:b.upload_path||"",caption:b.caption||"",feedback:b.feedback||"",created:dOnly(b.created_at)}));
  const cref=new Map(calls.map(c=>[c.id,c.ref]));
  N.calls=calls.map(c=>({id:c.ref,dbid:c.id,biz:c.business_id,by:c.posted_by,title:c.title,category:c.category,city:c.city,deliverable:c.deliverable,date:c.shoot_date,time:hm(c.shoot_time),location:c.location,fee:c.fee,spots:c.spots,brief:c.brief||"",status:c.status,created:dOnly(c.created_at)}));
  N.apps=apps.filter(a=>cref.has(a.call_id)).map(a=>({id:a.id,call:cref.get(a.call_id),inf:a.influencer_id,note:a.note||"",status:a.status,booking:a.booking_id,at:a.created_at}));
  N.notifs=notifs.map(n=>({dbid:n.id,to:n.user_id,text:n.body,link:n.link||"overview",at:n.created_at,read:n.read}));
  N.activity=acts.map(a=>({req:a.campaign_id?ref.get(a.campaign_id):undefined,by:a.actor_id,text:a.body,at:a.created_at}));
  S=N;
  await loadPackages();
}
async function refresh(){try{await loadAll();render()}catch(e){console.error(e);toast(friendly(e))}}
/* run a write, reload everything, re-render. Returns true when it worked. */
async function run(fn,ok){try{await fn();await loadAll();if(ok)toast(ok);render();return true}catch(e){console.error(e);toast(friendly(e));return false}}

let liveT;
function startLive(){stopLive();live=sb.channel("brandbay-"+S.current)
  .on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:"user_id=eq."+S.current},()=>{clearTimeout(liveT);liveT=setTimeout(refresh,400)})
  .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},()=>{clearTimeout(liveT);liveT=setTimeout(refresh,400)})
  .subscribe()}
function stopLive(){if(live){sb.removeChannel(live);live=null}}

async function startSession(uid){
  profile=await q(sb.from("profiles").select("*").eq("id",uid).single());
  loadRole(profile.role).catch(()=>{});
  S.current=uid;await loadAll();startLive();refreshPush(true);
}
async function endSession(){stopLive();await disablePush(true);await sb.auth.signOut();ui.push=undefined;ui.callTab="match";ui.callForm=false;ui.applyFor=null;profile=null;S=blank();loadPackages().then(()=>render())}
