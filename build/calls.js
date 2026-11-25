/* ================= OPEN SHOOT CALLS ================= */
/* A business posts a shoot, verified influencers apply, the business picks. Each pick becomes a normal booking. */
const CALL_CLS={Open:"Active",Closed:"Off",Cancelled:"Cancelled"};
const APP_CLS={Applied:"Pending",Picked:"Approved","Not picked":"Declined",Withdrawn:"Off"};
const callOf=id=>S.calls.find(c=>c.id===id);
const appsFor=c=>S.apps.filter(a=>a.call===c.id);
const pickedCount=c=>appsFor(c).filter(a=>a.status==="Picked").length;
const callMatches=(c,u)=>(c.category==="Any"||c.category===u.category)&&(c.city==="Any"||c.city===u.city);
const myApp=(c,u)=>S.apps.find(a=>a.call===c.id&&a.inf===u.id);
const openForMe=u=>S.calls.filter(c=>c.status==="Open"&&c.date>=iso(0)&&!myApp(c,u));
function callNavCount(u){
  if(u.role==="influencer")return u.status==="Active"?openForMe(u).filter(c=>callMatches(c,u)).length:0;
  const mine=S.calls.filter(c=>c.status==="Open"&&(u.role==="employee"||c.biz===u.id));
  return S.apps.filter(a=>a.status==="Applied"&&mine.some(c=>c.id===a.call)).length}
const callWhen=c=>`${new Date(c.date+"T00:00").toLocaleDateString("en-US",{weekday:"short",day:"numeric",month:"short"})}, ${c.time}`;
const callWho=c=>[c.category==="Any"?"Any category":c.category,c.city==="Any"?"Any city":c.city];

function callForm(u){
  return `<form class="card" data-form="callpost" novalidate style="border-color:var(--accent)"><div class="chead"><h3>Post a shoot call</h3><button class="btn small ghost" data-act="callformclose" type="button">Close</button></div>
  <p class="muted" style="font-size:14px;margin-top:-6px">Verified creators who match get a notification and can apply. You pick who you want, and each pick becomes a booking.</p>
  <div class="field"><label for="sc-title">What's the shoot?</label><input id="sc-title" maxlength="120" placeholder="e.g. Reel of our new brunch menu"></div>
  <div class="three"><div class="field"><label for="sc-del">What to shoot</label><select id="sc-del">${DELIVERABLES.map(d=>`<option>${d}</option>`).join("")}</select></div>
  <div class="field"><label for="sc-cat">Creator category</label><select id="sc-cat"><option value="Any">Any category</option>${INFCATS.map(c=>`<option ${c===INDUSTRY_CAT(u)?"selected":""}>${c}</option>`).join("")}</select></div>
  <div class="field"><label for="sc-city">Creators from</label><select id="sc-city"><option value="Any">Any city</option>${CITIES.map(c=>`<option>${c}</option>`).join("")}</select></div></div>
  <div class="three"><div class="field"><label for="sc-date">Shoot date</label><input id="sc-date" type="date" value="${iso(7)}" min="${iso(0)}"></div><div class="field"><label for="sc-time">Time</label><input id="sc-time" type="time" value="11:00"></div>
  <div class="two" style="gap:10px"><div class="field"><label for="sc-fee">Fee per creator ($)</label><input id="sc-fee" type="number" min="0" step="1" value="300"></div><div class="field"><label for="sc-spots">Creators</label><input id="sc-spots" type="number" min="1" max="20" value="1"></div></div></div>
  <div class="field"><label for="sc-loc">Shoot address</label><input id="sc-loc" value="${esc(u.address||"")}" placeholder="Street, city"></div>
  <div class="field"><label for="sc-brief">Brief</label><textarea id="sc-brief" placeholder="What to show, offers to mention, tags to use"></textarea></div>
  <div class="err" id="scErr"></div><button class="btn primary" type="submit">Post shoot call</button></form>`}
const INDUSTRY_CAT=u=>({"Food & Café":"Food","Fitness":"Fitness","Fashion":"Fashion","Salon & Beauty":"Lifestyle"})[u.industry]||"";

function applicantRow(a,c,canPick){const i=user(a.inf)||{name:"Creator",handle:"",followers:"",category:"",city:""};
  const done=S.bookings.filter(b=>b.inf===a.inf&&b.status==="Approved").length;
  const act=canPick&&a.status==="Applied"?`<button class="btn small primary" data-act="pickapp" data-arg="${a.id}" type="button">Pick</button>`:`<span class="status s-${APP_CLS[a.status]}">${a.status}</span>`;
  return `<div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px;padding:10px 0;border-top:1px solid var(--line)"><div class="row" style="align-items:flex-start;min-width:0"><span class="av" style="cursor:default;background:linear-gradient(135deg,var(--ok),var(--violet))">${initials(i.name)}</span><div style="min-width:0"><b>${esc(i.name)}</b> <span class="mono muted">${esc(i.handle||"")}</span>
   <div class="meta"><span>${esc(i.followers||"—")} followers</span><span>${esc(i.category||"")}</span><span>${esc(i.city||"")}</span><span>${done} shoot${done===1?"":"s"} done</span></div>${a.note?`<div style="font-size:14px;margin-top:4px">“${esc(a.note)}”</div>`:""}</div></div>${act}</div>`}

function callCard(c,u){const apps=appsFor(c),live=apps.filter(a=>a.status!=="Withdrawn"),picked=pickedCount(c),canPick=c.status==="Open"&&(u.role==="employee"||c.biz===u.id);
  const order={Picked:0,Applied:1,"Not picked":2};live.sort((a,b)=>(order[a.status]??9)-(order[b.status]??9));
  return `<div class="item"><div class="hd"><div><b>${esc(c.title)}</b><div class="meta"><span class="mono">${c.id}</span>${u.role==="employee"?`<span>${esc(bizName(c.biz))}</span>`:""}<span>${esc(c.deliverable)}</span>${callWho(c).map(x=>`<span>${esc(x)}</span>`).join("")}</div></div><span class="status s-${CALL_CLS[c.status]}">${c.status}</span></div>
  <div class="meta" style="color:var(--ink);font-size:14px"><span>📅 <b>${callWhen(c)}</b></span><span>📍 ${esc(c.location)}</span><span class="num">💰 ${rupee(c.fee)} per creator</span><span>👥 ${picked} of ${c.spots} picked</span></div>
  ${c.brief?`<div class="meta">Brief: ${esc(c.brief)}</div>`:""}
  <div style="margin-top:6px"><span class="label">Applicants (${live.length})</span>${live.map(a=>applicantRow(a,c,canPick)).join("")||`<div class="empty" style="padding:10px 0">${c.status==="Open"?"No one has applied yet. Matching creators have been notified.":"No one applied to this call."}</div>`}</div>
  ${c.status==="Open"&&(u.role==="employee"||c.biz===u.id)?`<div class="actions">${picked?`<button class="btn small" data-act="callclose" data-arg="${c.id}" type="button">Close call</button>`:""}<button class="btn small ghost" data-act="callcancel" data-arg="${c.id}" type="button">Cancel call</button></div>`:""}</div>`}

V.business_calls=u=>{const mine=S.calls.filter(c=>c.biz===u.id);const open=mine.filter(c=>c.status==="Open"),past=mine.filter(c=>c.status!=="Open");
  const waiting=S.apps.filter(a=>a.status==="Applied"&&open.some(c=>c.id===a.call)).length;
  return head("Shoot calls","Post a shoot and let creators come to you",ui.callForm?"":`<button class="btn primary" data-act="callformopen" type="button">Post a shoot call</button>`)+
  `<div class="stats" style="grid-template-columns:repeat(3,1fr)">${stat("Open calls",open.length)}${stat("New applicants",waiting,"waiting for you to pick")}${stat("Creators picked",S.apps.filter(a=>a.status==="Picked"&&mine.some(c=>c.id===a.call)).length,"sent as bookings")}</div>
  ${ui.callForm?callForm(u):""}
  <div class="card"><h3>Open calls (${open.length})</h3><div class="list">${open.map(c=>callCard(c,u)).join("")||`<div class="empty">No open calls. Post one, for example "Need 3 food creators in Austin, $300 each", and matching creators will apply.</div>`}</div></div>
  ${past.length?`<div class="card"><h3>Closed (${past.length})</h3><div class="list">${past.map(c=>callCard(c,u)).join("")}</div></div>`:""}
  <p class="muted" style="font-size:13px">Picked creators appear under <a href="#influencers">Influencers</a> as bookings, where they accept, shoot and upload as usual.</p>`};

V.employee_calls=u=>{const open=S.calls.filter(c=>c.status==="Open"),past=S.calls.filter(c=>c.status!=="Open");
  return head("Shoot calls","Every shoot call on the platform")+
  `<div class="stats" style="grid-template-columns:repeat(3,1fr)">${stat("Open calls",open.length)}${stat("Applications",S.apps.filter(a=>a.status!=="Withdrawn").length)}${stat("Creators picked",S.apps.filter(a=>a.status==="Picked").length)}</div>
  <div class="card"><h3>Open (${open.length})</h3><div class="list">${open.map(c=>callCard(c,u)).join("")||`<div class="empty">No open shoot calls right now.</div>`}</div></div>
  ${past.length?`<div class="card"><h3>Closed (${past.length})</h3><div class="list">${past.map(c=>callCard(c,u)).join("")}</div></div>`:""}`};

function openCallItem(c,u){const left=c.spots-pickedCount(c),a=myApp(c,u),m=callMatches(c,u);
  let act;
  if(!a)act=ui.applyFor===c.id?`<form data-form="apply" data-arg="${c.id}" novalidate><div class="field" style="margin:8px 0"><label for="ap-note">Note to ${esc(bizName(c.biz))} (optional)</label><textarea id="ap-note" maxlength="500" placeholder="Why you're a good fit, similar shoots you've done, a link to your best work"></textarea></div><div class="actions"><button class="btn small primary" type="submit">Send application</button><button class="btn small ghost" data-act="applyclose" type="button">Cancel</button></div></form>`
    :`<div class="actions"><button class="btn small primary" data-act="applyopen" data-arg="${c.id}" type="button">Apply</button></div>`;
  else if(a.status==="Applied")act=`<div class="actions"><span class="status s-Pending">Applied</span><button class="btn small ghost" data-act="withdraw" data-arg="${a.id}" type="button">Withdraw</button></div>`;
  else if(a.status==="Withdrawn"&&c.status==="Open")act=`<div class="actions"><span class="status s-Off">Withdrawn</span><button class="btn small" data-act="reapply" data-arg="${a.id}" type="button">Apply again</button></div>`;
  else act=`<div class="actions"><span class="status s-${APP_CLS[a.status]}">${a.status==="Not picked"&&c.status==="Cancelled"?"Call cancelled":a.status}</span>${a.status==="Picked"?`<button class="btn small" data-act="go" data-arg="bookings" type="button">See booking</button>`:""}</div>`;
  return `<div class="item"><div class="hd"><div class="row" style="align-items:flex-start"><span class="av" style="cursor:default">${initials(bizName(c.biz))}</span><div><b>${esc(c.title)}</b><div class="meta"><span>${esc(bizName(c.biz))}</span><span>${esc(c.deliverable)}</span>${callWho(c).map(x=>`<span>${esc(x)}</span>`).join("")}</div></div></div>${m&&!a?`<span class="status s-Active">Matches you</span>`:""}</div>
  <div class="meta" style="color:var(--ink);font-size:14px"><span>📅 <b>${callWhen(c)}</b></span><span>📍 ${esc(c.location)}</span><span class="num">💰 ${rupee(c.fee)}</span>${c.status==="Open"?`<span>👥 ${left} spot${left===1?"":"s"} left</span>`:""}</div>
  ${c.brief?`<div class="meta">Brief: ${esc(c.brief)}</div>`:""}${act}</div>`}

V.influencer_calls=u=>{
  if(u.status!=="Active")return head("Find shoots","Paid shoots posted by brands")+`<div class="card" style="border-color:var(--warn)"><b>Your profile is being verified.</b> <span class="muted">You can apply to shoot calls once the BrandBay team verifies your account.</span></div>`;
  const tab=ui.callTab||"match",open=openForMe(u),list=tab==="all"?open:open.filter(c=>callMatches(c,u));
  const mine=S.apps.filter(a=>a.inf===u.id).map(a=>callOf(a.call)).filter(Boolean);
  return head("Find shoots","Paid shoots posted by brands. Apply, get picked, get paid.")+
  `<div class="tabs" style="margin-bottom:12px"><button type="button" data-act="calltab" data-arg="match" aria-pressed="${tab==="match"}">For you (${open.filter(c=>callMatches(c,u)).length})</button><button type="button" data-act="calltab" data-arg="all" aria-pressed="${tab==="all"}">All open (${open.length})</button><button type="button" data-act="calltab" data-arg="mine" aria-pressed="${tab==="mine"}">My applications (${mine.length})</button></div>
  <div class="card"><div class="list">${(tab==="mine"?mine:list).map(c=>openCallItem(c,u)).join("")||`<div class="empty">${tab==="mine"?"You haven't applied to any shoot calls yet.":tab==="match"?`No open calls for ${esc(u.category||"your category")} creators in ${esc(u.city||"your city")} right now. Check <b>All open</b>, or keep your category and city up to date in your profile.`:"No open shoot calls right now. You'll get a notification when a matching one is posted."}</div>`}</div></div>`};
function callBanner(u){if(u.role!=="influencer"||u.status!=="Active")return"";const n=openForMe(u).filter(c=>callMatches(c,u)).length;
  return n?`<div class="card row" style="justify-content:space-between;flex-wrap:wrap;border-color:var(--accent)"><span><b>${n} shoot call${n===1?"":"s"} for you.</b> <span class="muted">Brands are looking for creators like you.</span></span><button class="btn small primary" data-act="go" data-arg="calls" type="button">Find shoots</button></div>`:""}

const CALL_ACTIONS={
  callformopen:()=>{ui.callForm=true;render();window.scrollTo({top:0,behavior:"smooth"})},
  callformclose:()=>{ui.callForm=false;render()},
  calltab:a=>{ui.callTab=a;render()},
  applyopen:a=>{ui.applyFor=a;render();setTimeout(()=>{const t=$("#ap-note");if(t)t.focus()},0)},
  applyclose:()=>{ui.applyFor=null;render()},
  pickapp:(a,t)=>{const ap=S.apps.find(x=>String(x.id)===String(a)),i=user(ap.inf);
    if(!t.dataset.armed){t.dataset.armed=1;t.textContent="Confirm pick";return}
    run(()=>q(sb.rpc("pick_applicant",{app_id:ap.id})),`${i?i.name:"Creator"} picked. They've been sent the booking.`)},
  callclose:(a,t)=>{if(!t.dataset.armed){t.dataset.armed=1;t.textContent="Click again to close";return}const c=callOf(a);
    run(()=>q(sb.from("shoot_calls").update({status:"Closed"}).eq("id",c.dbid)),"Call closed. Other applicants have been told.")},
  callcancel:(a,t)=>{if(!t.dataset.armed){t.dataset.armed=1;t.textContent="Click again to cancel";return}const c=callOf(a);
    run(()=>q(sb.from("shoot_calls").update({status:"Cancelled"}).eq("id",c.dbid)),"Call cancelled. Applicants have been told.")},
  withdraw:a=>run(()=>q(sb.from("shoot_applications").update({status:"Withdrawn"}).eq("id",a)),"Application withdrawn"),
  reapply:a=>run(()=>q(sb.from("shoot_applications").update({status:"Applied"}).eq("id",a)),"Applied again")
};
const CALL_FORMS={
  callpost:()=>{const u=me(),E=m=>{$("#scErr").textContent=m};const title=val("sc-title"),fee=Number(val("sc-fee")),spots=Number(val("sc-spots")),date=val("sc-date"),time=val("sc-time"),loc=val("sc-loc");
    if(title.length<3)return E("Say what the shoot is, for example \"Reel of our new brunch menu\".");
    if(!date||date<iso(0))return E("Pick a shoot date from today onwards.");if(!time)return E("Pick a time.");
    if(val("sc-fee")===""||!(fee>=0))return E("Enter the fee per creator in dollars.");
    if(!(spots>=1&&spots<=20))return E("You can ask for 1 to 20 creators.");if(!loc)return E("Add the shoot address.");
    ui.callForm=false;
    return run(()=>q(sb.from("shoot_calls").insert({business_id:u.id,posted_by:u.id,title,category:val("sc-cat"),city:val("sc-city"),deliverable:val("sc-del"),shoot_date:date,shoot_time:time,location:loc,fee:Math.round(fee),spots:Math.round(spots),brief:val("sc-brief")||null})),"Shoot call posted. Matching creators have been notified.")},
  apply:f=>{const u=me(),c=callOf(f.dataset.arg);ui.applyFor=null;
    return run(()=>q(sb.from("shoot_applications").insert({call_id:c.dbid,influencer_id:u.id,note:val("ap-note")||null})),"Application sent to "+bizName(c.biz))}
};
