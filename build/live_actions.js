/* ---- files ---- */
const CHAT_MAX=50*1024*1024, BRAND_MAX=25*1024*1024;
const fmtSize=b=>b>=1048576?(b/1048576).toFixed(1)+" MB":Math.max(1,Math.round(b/1024))+" KB";
const safeName=n=>n.replace(/[^\w.\-]+/g,"_").slice(-120);
function brandFilesCard(biz,own){const files=S.brandfiles.filter(f=>f.biz===biz),staff=me()?.role==="employee";
  if(!own&&!files.length)return "";
  return `<div class="card"><div class="chead"><h3>Brand files</h3><span class="muted" style="font-size:13px">${files.length} file${files.length===1?"":"s"}</span></div>
  ${own?`<form data-form="brandfile" class="actions" style="margin-bottom:12px" novalidate><input type="file" id="bf-file" class="inp" style="flex:1;min-width:200px"><button class="btn small primary" type="submit">Upload</button></form><p class="muted" style="font-size:12px;margin:-4px 0 10px">Logo, brand guidelines, product photos, fonts. Up to 25 MB each. Your managers and booked influencers can open them.</p><div class="err" id="bfErr"></div>`:""}
  <div class="list">${files.map(f=>`<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><span style="min-width:0;overflow-wrap:anywhere">📄 <b>${esc(f.name)}</b> <span class="muted" style="font-size:12px">${fmtSize(f.size)} · ${fdate(f.at)}</span></span><span class="actions"><button class="btn small" data-act="openf" data-arg="brand-files::${esc(f.path)}" type="button">Open</button>${own||staff?`<button class="btn small ghost" data-act="delbrandfile" data-arg="${f.id}" type="button">Delete</button>`:""}</span></div>`).join("")||`<div class="empty">No files yet. Upload your logo and brand guidelines so your team always has them.</div>`}</div></div>`}
function brandFilesInline(biz){const files=S.brandfiles.filter(f=>f.biz===biz);if(!files.length)return "";
  return `<div class="actions" style="font-size:13px"><span class="muted">Brand files:</span>${files.map(f=>`<button class="btn small" data-act="openf" data-arg="brand-files::${esc(f.path)}" type="button">📄 ${esc(f.name)}</button>`).join("")}</div>`}

const A={
  ...PKG_ACTIONS,...CALL_ACTIONS,
  pushon:()=>enablePush(),
  pushoff:()=>disablePush(false),
  pushlater:()=>{try{localStorage.setItem(pushDismissKey(),"1")}catch(e){}render()},
  openf:async a=>{const i=a.indexOf("::"),bucket=a.slice(0,i),path=a.slice(i+2);try{const {data,error}=await sb.storage.from(bucket).createSignedUrl(path,3600);if(error)throw error;window.open(data.signedUrl,"_blank","noopener")}catch(e){toast(friendly(e))}},
  delbrandfile:(a,t)=>{if(!t.dataset.armed){t.dataset.armed=1;t.textContent="Click again to delete";return}const f=S.brandfiles.find(x=>String(x.id)===String(a));
    run(async()=>{await q(sb.from("brand_files").delete().eq("id",f.id));await sb.storage.from("brand-files").remove([f.path])},"File deleted")},
  go:a=>go(a),
  reg:a=>{ui.regRole=a;go("register")},
  logout:async()=>{const t=me()?.role==="employee";await endSession();toast("Logged out");go(t?"team":"home")},
  theme:()=>{const t=isDark()?"light":"dark";document.documentElement.dataset.theme=t;try{localStorage.setItem("brandbay-theme",t)}catch(e){}renderTop()},
  bell:()=>{ui.showNotif=!ui.showNotif;ui.showMenu=false;renderTop()},
  menu:()=>{ui.showMenu=!ui.showMenu;ui.showNotif=false;renderTop()},
  readall:()=>run(()=>q(sb.from("notifications").update({read:true}).eq("user_id",S.current).eq("read",false))),
  opennotif:a=>{const n=S.notifs[a];if(!n)return;if(!n.read){n.read=true;sb.from("notifications").update({read:true}).eq("id",n.dbid).then(()=>{})}go(n.link)},
  campfilter:a=>{ui.campFilter=a;render()},
  protab:a=>{ui.proTab=a;render()},
  userrole:a=>{ui.userRole=a;render()},
  cal:a=>{ui.calMonth=a||null;render()},
  thread:a=>{ui.thread=a;render()},
  openthread:a=>{ui.thread=a;go("messages")},
  approve:a=>{const d=S.drafts.find(x=>x.id===a);run(()=>q(sb.from("drafts").update({status:"Approved"}).eq("id",d.dbid)),"Approved. It's scheduled for "+fdate(d.date))},
  askchanges:a=>{ui.changesFor=a;render();$("#fb-"+a)?.focus()},
  cancelchanges:()=>{ui.changesFor=null;render()},
  resubmit:a=>{const d=S.drafts.find(x=>x.id===a);run(()=>q(sb.from("drafts").update({status:"Pending",feedback:null}).eq("id",d.dbid)),"Resubmitted for approval")},
  accept:async a=>{const r=req(a);if(await run(()=>q(sb.from("campaigns").update(Object.assign({manager_id:S.current},r.stage==="Submitted"?{stage:"Research"}:{})).eq("id",r.dbid)),"Campaign accepted"))go("c-"+a)},
  advance:a=>{const r=req(a),i=STAGES.indexOf(r.stage);if(i>=3)return;run(()=>q(sb.from("campaigns").update({stage:STAGES[i+1]}).eq("id",r.dbid)),"Moved to "+STAGES[i+1])},
  back:a=>{const r=req(a),i=STAGES.indexOf(r.stage);if(i<=0)return;run(()=>q(sb.from("campaigns").update({stage:STAGES[i-1]}).eq("id",r.dbid)),"Moved back to "+STAGES[i-1])},
  assignbtn:a=>{const[rid,pid]=a.split("|");doAssign(rid,pid)},
  verify:a=>{const x=user(a);run(()=>q(sb.from("profiles").update({status:"Active"}).eq("id",a)),x.name+" is now active")},
  suspend:a=>{const x=user(a);run(()=>q(sb.from("profiles").update({status:"Suspended"}).eq("id",a)),x.name+" suspended")},
  markpaid:a=>{const i=S.invoices.find(x=>x.id===a);run(()=>q(sb.from("invoices").update({status:"Paid"}).eq("id",i.dbid)),i.id+" marked as paid")},
  remind:a=>{const i=S.invoices.find(x=>x.id===a);run(()=>q(sb.rpc("remind_invoice",{iid:i.dbid})),"Reminder sent to "+bizName(i.biz))},
  newdraft:a=>{ui.draftFor=a;render();$("#d-cap")?.focus()},
  canceldraft:()=>{ui.draftFor=null;render()},
  star:a=>{ui.stars=+a;$$(".starpick button").forEach((b,i)=>b.classList.toggle("on",i<ui.stars))},
  copy:a=>copyText(ui.gen.out[a],"Caption copied"),
  copysummary:a=>{const r=req(a);copyText(`${r.title} (${r.id})\nBusiness: ${bizName(r.biz)}\nStage: ${r.stage}\nManager: ${user(r.pro)?.name||"Not assigned"}\nBudget: ${rupee(r.budget)} · Package: ${r.pkg}\nGoal: ${r.goal}\nDrafts: ${S.drafts.filter(d=>d.req===r.id).length} (${S.drafts.filter(d=>d.req===r.id&&d.status==="Approved").length} approved)`,"Summary copied")},
  copyreport:()=>{const R=S.requests;copyText(`BrandBay weekly report\nCampaigns: ${R.length} (${STAGES.map(s=>s+" "+R.filter(r=>r.stage===s).length).join(", ")})\nUnassigned: ${R.filter(r=>!r.pro).length}\nCollected: ${rupee(S.invoices.filter(i=>i.status==="Paid").reduce((a,i)=>a+i.amount,0))}\nOutstanding: ${rupee(S.invoices.filter(i=>i.status==="Due").reduce((a,i)=>a+i.amount,0))}\nDrafts pending approval: ${S.drafts.filter(d=>d.status==="Pending").length}`,"Report copied")},
  connect:a=>{ui.connectFor=a;render();$("#sc-handle")?.focus()},
  cancelconnect:()=>{ui.connectFor=null;render()},
  disconnect:a=>run(()=>q(sb.from("social_accounts").update({connected:false}).eq("business_id",S.current).eq("platform",a)),a+" removed"),
  postnow:a=>{const p=S.posts.find(x=>x.id===a);run(()=>q(sb.from("posts").update({status:"Posted"}).eq("id",p.dbid)),"Marked as posted")},
  delpost:(a,t)=>{if(!t.dataset.armed){t.dataset.armed=1;t.textContent="Click again to delete";return}const p=S.posts.find(x=>x.id===a);run(()=>q(sb.from("posts").delete().eq("id",p.dbid)),"Post deleted")},
  book:a=>{ui.bookFor=a;ui.bookReq=null;render();window.scrollTo({top:0,behavior:"smooth"})},
  bookfromreq:a=>{ui.bookFor=S.users.find(x=>x.role==="influencer"&&x.status==="Active")?.id||null;ui.bookReq=a;if(!ui.bookFor)toast("No verified influencers yet. The team needs to verify one first.");go(me().role==="employee"?"bookings":"influencers")},
  cancelbook:()=>{ui.bookFor=null;render()},
  bkaccept:a=>{const b=bk(a);run(()=>q(sb.from("bookings").update({status:"Accepted"}).eq("id",b.dbid)),"Shoot accepted. It's in your calendar.")},
  bkdecline:(a,t)=>{if(!t.dataset.armed){t.dataset.armed=1;t.textContent="Click again to decline";return}const b=bk(a);run(()=>q(sb.from("bookings").update({status:"Declined"}).eq("id",b.dbid)),"Shoot declined")},
  openupload:a=>{ui.uploadFor=a;render();$("#up-link")?.focus()},
  cancelupload:()=>{ui.uploadFor=null;render()},
  openfile:async a=>{try{const {data,error}=await sb.storage.from("uploads").createSignedUrl(a,3600);if(error)throw error;window.open(data.signedUrl,"_blank","noopener")}catch(e){toast(friendly(e))}},
  bkapprove:a=>{const b=bk(a);run(()=>q(sb.from("bookings").update({status:"Approved"}).eq("id",b.dbid)),"Approved. "+user(b.inf)?.name+" has been told.")},
  bkreshoot:a=>{ui.reshootFor=a;render();$("#rs-fb")?.focus()},
  cancelreshoot:()=>{ui.reshootFor=null;render()},
  bkremind:a=>{const b=bk(a);run(()=>q(sb.rpc("remind_booking",{bid:b.dbid})),"Reminder sent to "+(user(b.inf)?.name||"the influencer"))},
  bkcancel:(a,t)=>{if(!t.dataset.armed){t.dataset.armed=1;t.textContent="Click again to cancel";return}const b=bk(a);run(()=>q(sb.from("bookings").update({status:"Cancelled"}).eq("id",b.dbid)),"Booking cancelled")}
};
function doAssign(rid,pid){const r=req(rid);const ch={manager_id:pid||null};if(pid&&r.stage==="Submitted")ch.stage="Research";
  return run(()=>q(sb.from("campaigns").update(ch).eq("id",r.dbid)),pid?(user(pid)?.name||"Manager")+" assigned":"Manager removed")}
function copyText(t,msg){try{navigator.clipboard.writeText(t).then(()=>toast(msg),()=>fallbackCopy(t,msg))}catch(e){fallbackCopy(t,msg)}}
function fallbackCopy(t,msg){const ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");toast(msg)}catch(e){toast("Select the text to copy it")}ta.remove()}

/* Each platform offers only the post types it really has. */
const PLATFORM_TYPES={"Instagram":["Post","Carousel","Reel","Story"],"Facebook":["Post","Reel","Story"],"YouTube":["Video","Short"],"LinkedIn":["Post","Video"],"X (Twitter)":["Post","Thread"],"Google Business":["Update","Offer","Event"],"Google Ads":["Ad"],"WhatsApp":["Status","Broadcast"]};
const typeOptions=p=>(PLATFORM_TYPES[p]||["Post"]).map(t=>`<option>${t}</option>`).join("");

/* ---- change / input handlers ---- */
const C={
  msgfile:t=>{const f=t.files&&t.files[0];$("#msg-fname").textContent=f?(f.size>CHAT_MAX?"Too big (max 50 MB)":"📎 "+f.name):""},
  ptypes:t=>{$("#p-type").innerHTML=typeOptions(t.value)},
  dtypes:t=>{$("#d-type").innerHTML=typeOptions(t.value)},
  regrole:t=>{ui.regRole=t.value;$("#roleFields").innerHTML=roleFields(ui.regRole)},
  pkg:t=>{const p=S.packages.find(x=>String(x.id)===t.value);$("#pkgDesc").textContent=p?p.description:"Tell us your budget and what you need. Our team will send a quote.";if(p)$("#q-budget").value=p.price},
  reqniche:t=>{$("#pkgOpts").innerHTML=pkgOptions(t.value);const p=activePkgs(t.value)[0];if(p)$("#q-budget").value=p.price},
  mkplat:t=>{ui.mkPlat=t.value;render()},
  mkmin:t=>{ui.mkMin=+t.value;render()},
  reqstage:t=>{ui.reqStage=t.value;render()},
  infcat:t=>{ui.infCat=t.value;render()},
  infcity:t=>{ui.infCity=t.value;render()},
  bkreq:t=>{const r=req(t.value);if(r&&me().role!=="business"){const a=user(r.biz)?.address;if(a)$("#b-loc").value=a}},
  assign:t=>{doAssign(t.dataset.arg,t.value)},
  stage:t=>{const r=req(t.dataset.arg);run(()=>q(sb.from("campaigns").update({stage:t.value}).eq("id",r.dbid)),"Stage updated")}
};
const I={mk:t=>{ui.mkSearch=t.value},rq:t=>{ui.reqSearch=t.value}};

/* ---- forms (all async; the submit handler blocks double clicks) ---- */
const val=id=>($("#"+id)?.value||"").trim();
async function signInAs(email,password,errEl,team){
  const E=m=>{$(errEl).textContent=m};
  if(!email)return E(team?"Enter your work email.":"Enter your email.");
  if(!password)return E("Enter your password.");
  const {data,error}=await sb.auth.signInWithPassword({email,password});
  if(error)return E(/invalid login/i.test(error.message)?"Wrong email or password. Check and try again.":friendly(error));
  let p;try{p=await q(sb.from("profiles").select("*").eq("id",data.user.id).single())}catch(e){await sb.auth.signOut();return E(friendly(e))}
  if(team&&p.role!=="employee"){await sb.auth.signOut();return E("This email isn't a BrandBay team account. Businesses, managers and influencers log in on the main page.")}
  if(!team&&p.role==="employee"){await sb.auth.signOut();return E("Team members log in at the team link ("+TEAM_URL+"). Use 'team login' below.")}
  if(p.status==="Suspended"){await sb.auth.signOut();return E("This account is suspended. Contact the BrandBay team.")}
  await startSession(data.user.id);toast("Welcome, "+p.name.split(" ")[0]+"!");go("overview");
}
function forgotView(){return `<div class="wrap"><div class="card auth">
  <h2>Reset your password</h2><p class="sub">Enter the email you registered with. We'll send you a link to set a new password.</p>
  <form data-form="forgot" id="forgotForm" novalidate><div class="field"><label for="f-email">Email</label><input id="f-email" type="email" placeholder="you@example.com" autocomplete="email"></div>
  <div class="err" id="fErr"></div><button class="btn primary" type="submit" style="width:100%">Send reset link</button></form>
  <p class="muted" style="margin-top:16px;font-size:14px">Remembered it? <button class="linkbtn" data-act="go" data-arg="login" type="button">Back to log in</button></p>
</div></div>`}
function resetView(){return `<div class="wrap"><div class="card auth">
  <h2>Set a new password</h2><p class="sub">Choose a new password for your BrandBay account.</p>
  <form data-form="newpass" novalidate><div class="field"><label for="n-pass">New password</label><input id="n-pass" type="password" placeholder="At least 6 characters" autocomplete="new-password"></div>
  <div class="field"><label for="n-pass2">Type it again</label><input id="n-pass2" type="password" autocomplete="new-password"></div>
  <div class="err" id="nErr"></div><button class="btn primary" type="submit" style="width:100%">Save new password</button></form>
</div></div>`}
const F={
  ...PKG_FORMS,...CALL_FORMS,
  forgot:async()=>{const email=val("f-email"),E=m=>{$("#fErr").textContent=m};
    if(!/^\S+@\S+\.\S+$/.test(email))return E("Enter a valid email, like you@example.com.");
    if(location.protocol==="file:")return E("Password reset links only work on the live website link, not on a file opened from your computer.");
    const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
    if(error)return E(/rate limit/i.test(error.message)?"Too many reset emails were sent just now. Please wait an hour and try again.":friendly(error));
    $("#forgotForm").innerHTML=`<div class="empty"><b>Check your email.</b><br>If ${esc(email)} has a BrandBay account, a reset link is on its way. It can take a few minutes.</div>`},
  newpass:async()=>{const a=$("#n-pass").value,b=$("#n-pass2").value,E=m=>{$("#nErr").textContent=m};
    if(a.length<6)return E("Password needs at least 6 characters.");if(a!==b)return E("The two passwords don't match.");
    const {data,error}=await sb.auth.updateUser({password:a});
    if(error)return E(/expired|invalid|session/i.test(error.message)?"This reset link has expired. Ask for a new one from the login page.":friendly(error));
    if(!S.current)await startSession(data.user.id);
    toast("Password updated");go("overview")},
  teamlogin:()=>signInAs(val("t-email"),$("#t-pass").value,"#tErr",true),
  login:()=>signInAs(val("l-email"),$("#l-pass").value,"#lErr",false),
  register:async()=>{const E=m=>{$("#rErr").textContent=m};const name=val("r-name"),email=val("r-email"),pass=$("#r-pass").value;
    if(!name)return E("Enter your name to continue.");if(!/^\S+@\S+\.\S+$/.test(email))return E("Enter a valid email, like you@example.com.");
    if(pass.length<6)return E("Password needs at least 6 characters.");
    const m={role:ui.regRole,name,phone:val("r-phone")};
    if(m.role==="business"){if(!val("r-company"))return E("Enter your business name.");Object.assign(m,{company:val("r-company"),industry:val("r-industry"),handle:val("r-ig"),address:val("r-address")})}
    if(m.role==="pro"){if(!val("r-handle"))return E("Enter your Instagram handle.");Object.assign(m,{handle:val("r-handle"),followers:val("r-followers"),niche:val("r-niche")||"General",rate:val("r-rate")})}
    if(m.role==="influencer"){if(!val("r-handle"))return E("Enter your Instagram handle.");Object.assign(m,{handle:val("r-handle"),followers:val("r-followers"),category:val("r-cat"),city:val("r-city"),rate:val("r-rate")})}
    if(!$("#r-terms").checked)return E("Please accept the terms to continue.");
    const {data,error}=await sb.auth.signUp({email,password:pass,options:{data:m}});
    if(error)return E(/already registered|already been registered/i.test(error.message)?"That email is already registered. Log in instead.":friendly(error));
    if(!data.session){$("#regForm").innerHTML=`<div class="empty"><b>Check your email.</b><br>We sent a confirmation link to ${esc(email)}. Open it, then log in.</div>`;return}
    await startSession(data.user.id);toast("Account created");go("overview")},
  newreq:async()=>{const E=m=>{$("#qErr").textContent=m};const title=val("q-title"),budget=+val("q-budget");
    const plats=$$('input[name="plat"]:checked').map(x=>x.value),svcs=$$('input[name="svc"]:checked').map(x=>x.value);
    if(!title)return E("Give the campaign a name.");if(!plats.length)return E("Pick at least one platform.");if(!svcs.length)return E("Pick at least one service.");if(!budget||budget<100)return E("Enter a budget of $100 or more.");
    let row;const ok=await run(async()=>{row=await q(sb.from("campaigns").insert({business_id:S.current,title,goal:val("q-goal")||null,audience:val("q-aud")||null,package:(()=>{const v=$('input[name="pkg"]:checked')?.value;return v&&v!=="custom"?pkgLabel(S.packages.find(p=>String(p.id)===v)):"Custom"})(),platforms:plats,services:svcs,budget,deadline:val("q-deadline")||null,notes:val("q-notes")||null}).select("ref").single())},"Request submitted. Our team will assign a manager soon.");
    if(ok&&row)go("c-"+row.ref)},
  changes:f=>{const id=f.dataset.arg,t=val("fb-"+id);if(!t){$("#fb-"+id).focus();return toast("Write what should change first")}const d=S.drafts.find(x=>x.id===id);ui.changesFor=null;
    return run(()=>q(sb.from("drafts").update({status:"Changes",feedback:t}).eq("id",d.dbid)),"Feedback sent to "+(user(d.pro)?.name||"the manager"))},
  draft:f=>{const r=req(f.dataset.arg),cap=val("d-cap");if(!cap){$("#dErr").textContent="Write a caption before sending.";return}
    const row={campaign_id:r.dbid,manager_id:S.current,type:val("d-type"),platform:val("d-plat"),caption:cap,hashtags:val("d-tags")||null,post_date:val("d-date")||iso(3)};ui.draftFor=null;
    return run(()=>q(sb.from("drafts").insert(row)),"Draft sent for approval")},
  review:f=>{const r=req(f.dataset.arg);return run(()=>q(sb.from("reviews").insert({campaign_id:r.dbid,manager_id:r.pro,business_id:S.current,stars:ui.stars,body:val("rv-text")||"Great work!"})),"Thanks for the review!")},
  social:f=>{const k=f.dataset.arg,h=val("sc-handle");if(!h){$("#scErr").textContent="Enter your "+k+" handle or page name.";return}ui.connectFor=null;
    return run(()=>q(sb.from("social_accounts").upsert({business_id:S.current,platform:k,connected:true,handle:h,followers:+val("sc-followers")||0,growth:0})),k+" added")},
  post:()=>{const cap=val("p-cap");if(!cap){$("#pErr").textContent="Write a caption before scheduling.";return}const d=val("p-date")||iso(1),tm=val("p-time")||"18:00";
    return run(()=>q(sb.from("posts").insert({business_id:S.current,platform:val("p-plat"),type:val("p-type"),caption:cap,hashtags:val("p-tags")||null,post_date:d,post_time:tm})),"Scheduled for "+fdate(d)+", "+tm)},
  book:async()=>{const u=me(),i=user(ui.bookFor),E=m=>{$("#bErr").textContent=m};const rid=val("b-req"),r=rid?req(rid):null;
    if(u.role!=="business"&&!r)return E("Pick the campaign this shoot is for.");
    const biz=u.role==="business"?u.id:r.biz,loc=val("b-loc")||user(biz)?.address||"",date=val("b-date"),time=val("b-time");
    if(!date||date<iso(0))return E("Pick a shoot date from today onwards.");if(!time)return E("Pick a time for the shoot.");if(!loc)return E("Add the shoot location so the influencer knows where to come.");
    const row={influencer_id:i.id,business_id:biz,campaign_id:r?r.dbid:null,booked_by:u.id,shoot_date:date,shoot_time:time,location:loc,deliverable:val("b-del"),fee:+val("b-fee")||i.rate||0,brief:val("b-brief")||null};
    ui.bookFor=null;ui.bookReq=null;
    return run(()=>q(sb.from("bookings").insert(row)),i.name.split(" ")[0]+" has been notified")},
  upload:async f=>{const b=bk(f.dataset.arg),link=val("up-link"),file=$("#up-file")?.files?.[0],E=m=>{$("#upErr").textContent=m};
    if(!link&&!file)return E("Paste a link to your post, or attach the video.");
    if(file&&file.size>50*1024*1024)return E("That file is over 50 MB. Upload it to Instagram or Google Drive and paste the link instead.");
    E(file?"Uploading… please keep this page open.":"");
    let path=null;
    if(file){path=`bookings/${b.dbid}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g,"_")}`;
      const {error}=await sb.storage.from("uploads").upload(path,file,{contentType:file.type||"application/octet-stream"});
      if(error)return E(friendly(error))}
    ui.uploadFor=null;
    return run(()=>q(sb.from("bookings").update({status:"Uploaded",upload_link:link||null,upload_path:path||b.path||null,caption:val("up-cap")||null,feedback:null}).eq("id",b.dbid)),"Uploaded. The brand will review it.")},
  reshoot:f=>{const b=bk(f.dataset.arg),t=val("rs-fb");if(!t){$("#rs-fb").focus();return toast("Write what should change first")}ui.reshootFor=null;
    return run(()=>q(sb.from("bookings").update({status:"Reshoot",feedback:t}).eq("id",b.dbid)),"Feedback sent to "+(user(b.inf)?.name||"the influencer"))},
  research:f=>{const r=req(f.dataset.arg);return run(()=>q(sb.from("campaigns").update({research:{audience:val("rs-a"),competitors:val("rs-c"),hashtags:val("rs-h")}}).eq("id",r.dbid)),"Research brief saved")},
  brandkit:()=>run(()=>q(sb.from("brand_kits").upsert({business_id:S.current,tone:val("bk-tone"),colors:[0,1,2].map(i=>$("#bk-c"+i).value),hashtags:val("bk-tags"),audience:val("bk-aud"),dos:val("bk-dos"),donts:val("bk-donts"),updated_at:new Date().toISOString()})),"Brand kit saved"),
  msg:async()=>{const t=val("msg-in"),file=$("#msg-file")?.files?.[0];if(!t&&!file)return;const r=req(ui.thread);
    if(file&&file.size>CHAT_MAX){toast("That file is over 50 MB. Share a Google Drive link in the chat instead.");return}
    let row={campaign_id:r.dbid,sender_id:S.current,body:t};
    if(file){$("#msg-fname").textContent="Uploading "+file.name+"…";const path=`${r.dbid}/${Date.now()}-${safeName(file.name)}`;
      const {error}=await sb.storage.from("chat-files").upload(path,file,{contentType:file.type||"application/octet-stream"});
      if(error){$("#msg-fname").textContent="";toast(friendly(error));return}
      Object.assign(row,{file_path:path,file_name:file.name,file_size:file.size})}
    await run(()=>q(sb.from("messages").insert(row)));$("#msg-in")?.focus()},
  brandfile:async()=>{const file=$("#bf-file")?.files?.[0],E=m=>{$("#bfErr").textContent=m};
    if(!file)return E("Choose a file to upload.");if(file.size>BRAND_MAX)return E("That file is over 25 MB. Please make it smaller or share a link in chat.");
    E("Uploading "+file.name+"…");const path=`${S.current}/${Date.now()}-${safeName(file.name)}`;
    const {error}=await sb.storage.from("brand-files").upload(path,file,{contentType:file.type||"application/octet-stream"});
    if(error)return E(friendly(error));
    return run(()=>q(sb.from("brand_files").insert({business_id:S.current,path,name:file.name,size:file.size,uploaded_by:S.current})),file.name+" uploaded")},
  settings:async()=>{const u=me(),ch={name:val("s-name")||u.name,phone:val("s-phone")||null};
    if(u.role==="business")Object.assign(ch,{company:val("s-company")||u.company,handle:val("s-handle")||null,address:val("s-address")||null});
    if(u.role==="pro")Object.assign(ch,{handle:val("s-handle"),followers:val("s-followers"),rate:+val("s-rate")||null,niche:val("s-niche"),bio:val("s-bio")});
    if(u.role==="influencer")Object.assign(ch,{handle:val("s-handle"),followers:val("s-followers"),rate:+val("s-rate")||null,category:val("s-cat"),city:val("s-city"),bio:val("s-bio")});
    const ok=await run(async()=>{await q(sb.from("profiles").update(ch).eq("id",u.id));profile=await q(sb.from("profiles").select("*").eq("id",u.id).single())},"Changes saved");return ok},
  gen:()=>{const brand=val("g-brand")||"Your brand",topic=val("g-topic")||"our latest offer",tone=val("g-tone"),plat=val("g-plat"),city=(val("g-city")||"").replace(/\s+/g,"");
    const T=TONES[tone]||TONES["Warm & friendly"],tag="#"+brand.replace(/[^A-Za-z0-9]/g,""),words=topic.split(/\s+/).filter(w=>w.length>3&&/^[A-Za-z]+$/.test(w)).slice(0,2).map(w=>"#"+w[0].toUpperCase()+w.slice(1).toLowerCase());
    const tags=[tag,...words,city?`#${city}`:"",city?`#${city}Diaries`:"",plat==="LinkedIn"?"#SmallBusiness":"#ExplorePage"].filter(Boolean).join(" ");
    const short=plat==="X (Twitter)";
    ui.gen={brand,topic,tone,plat,city:val("g-city"),out:[0,1,2].map(i=>short?`${T.open[i]} ${topic} at ${brand}. ${T.cta[i]}\n${tag}`:`${T.open[i]}\n\n${topic} at ${brand}${city?`, ${val("g-city")}`:""}. ${T.cta[i]}\n\n${tags}`)};render()}
};

/* ---- event delegation ---- */
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-act]");
  if(!t){if(!e.target.closest(".pop")&&!e.target.closest(".search")&&(ui.showNotif||ui.showMenu||ui.search)){ui.showNotif=ui.showMenu=false;if(!e.target.closest(".search"))ui.search="";renderTop()}return}
  const fn=A[t.dataset.act];if(fn){e.preventDefault();e.stopPropagation();fn(t.dataset.arg,t,e)}
});
document.addEventListener("submit",async e=>{const f=e.target.closest("[data-form]");if(!f)return;e.preventDefault();
  if(f.dataset.busy)return;f.dataset.busy="1";const btns=[...f.querySelectorAll("button[type=submit]")];btns.forEach(b=>b.disabled=true);
  try{await F[f.dataset.form]?.(f)}catch(err){console.error(err);toast(friendly(err))}finally{delete f.dataset.busy;btns.forEach(b=>{if(b.isConnected)b.disabled=false})}});
document.addEventListener("change",e=>{const t=e.target.closest("[data-change]");if(t)C[t.dataset.change]?.(t)});
let inputT;
document.addEventListener("input",e=>{const t=e.target.closest("[data-input]");if(!t)return;I[t.dataset.input](t);clearTimeout(inputT);inputT=setTimeout(()=>{const id=t.id,pos=t.selectionStart;render();const n=document.getElementById(id);if(n){n.focus();n.setSelectionRange(pos,pos)}},250)});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&(ui.showNotif||ui.showMenu||ui.search)){ui.showNotif=ui.showMenu=false;ui.search="";renderTop()}});

/* ---- start ---- */
async function boot(){
  $("#app").innerHTML=`<div class="wrap"><div class="empty" style="margin:60px auto;max-width:420px">Loading BrandBay…</div></div>`;
  sb.auth.onAuthStateChange(ev=>{if(ev==="PASSWORD_RECOVERY")go("reset");else if(ev==="SIGNED_OUT"&&S.current){stopLive();S=blank();profile=null;render()}});
  try{const {data:{session}}=await sb.auth.getSession();
    if(!session)await loadPackages();
    if(session){try{await startSession(session.user.id)}catch(e){console.error(e);await sb.auth.signOut();S=blank();profile=null}}
  }catch(e){console.error(e);toast(friendly(e))}
  booted=true;
  if(RECOVERY){route="reset";try{history.replaceState(null,"",location.pathname+"#reset")}catch(e){}}
  else if(/access_token|error_description/.test(route)){route=S.current?"overview":"login";try{history.replaceState(null,"",location.pathname+"#"+route)}catch(e){}}
  render();
}
boot();
