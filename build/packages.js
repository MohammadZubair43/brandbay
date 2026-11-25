/* ================= PACKAGES PER NICHE (managed by the team) ================= */
const NICHES=Object.keys(INDUSTRY_KEYS);
const PERIODS={month:"/ month",once:"one-time"};
const pkgLabel=p=>p?`${p.name} (${p.niche})`:"Custom";
const activePkgs=niche=>S.packages.filter(p=>p.active&&(!niche||p.niche===niche)).sort((a,b)=>a.sort-b.sort||a.price-b.price);
const pkgNiches=()=>NICHES.filter(n=>activePkgs(n).length);
async function loadPackages(){try{const rows=await q(sb.from("packages").select("*").order("sort").order("price"));
  S.packages=rows.map(p=>({id:p.id,niche:p.niche,name:p.name,price:p.price,period:p.period,description:p.description||"",features:p.features||[],active:p.active,sort:p.sort}))}catch(e){console.error(e);S.packages=S.packages||[]}}

/* Home page: packages by niche, or a quote message when none are set yet */
function homePackages(){const niches=pkgNiches();
  if(!niches.length)return `<div class="label">Packages</div><section class="card" style="margin-block:12px 64px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap"><div><h3 style="font-size:22px">Packages made for your industry</h3><p class="muted" style="margin-top:6px">Restaurants, fitness, fashion, real estate and more each get their own plan. Register and tell us what you need, and we'll send you a quote.</p></div><button class="btn primary" data-act="reg" data-arg="business" type="button">Get a quote</button></section>`;
  const n=niches.includes(ui.homeNiche)?ui.homeNiche:niches[0],list=activePkgs(n);
  return `<div class="label">Packages</div>
  <div class="tabs" style="margin-block:12px">${niches.map(x=>`<button type="button" data-act="homeniche" data-arg="${esc(x)}" aria-pressed="${x===n}">${esc(x)}</button>`).join("")}</div>
  <section class="plans">${list.map((p,i)=>`<div class="plan ${i===1?"feat":""}">${i===1?`<span class="tag t-biz">Most picked</span>`:""}<h3>${esc(p.name)}</h3><div class="price">${rupee(p.price)}<small> ${PERIODS[p.period]||""}</small></div><p class="muted">${esc(p.description)}</p>${p.features.length?`<ul>${p.features.map(f=>`<li>${esc(f)}</li>`).join("")}</ul>`:""}<button class="btn ${i===1?"primary":""}" data-act="reg" data-arg="business" type="button">Choose ${esc(p.name)}</button></div>`).join("")}</section>
  <p class="muted" style="font-size:14px;margin:-48px 0 56px">Need something different? Register and pick <b>Custom</b> to get a quote.</p>`}

/* New request: pick the niche, then one of its packages or Custom */
function pkgOptions(niche,selected){const list=activePkgs(niche);
  return `<div class="pick" style="grid-template-columns:repeat(${Math.min(list.length+1,4)},1fr)">${list.map((p,i)=>`<label><input type="radio" name="pkg" value="${p.id}" ${(selected?String(selected)===String(p.id):i===0)?"checked":""} data-change="pkg">${esc(p.name)}<small>${rupee(p.price)} ${PERIODS[p.period]||""}</small></label>`).join("")}<label><input type="radio" name="pkg" value="custom" ${(!list.length||selected==="custom")?"checked":""} data-change="pkg">Custom<small>Your budget</small></label></div>
  <p class="muted" id="pkgDesc" style="font-size:13px;margin-top:-8px">${list.length?esc((list.find(p=>String(p.id)===String(selected))||list[0]).description):"Tell us your budget and what you need. Our team will send a quote."}</p>`}
function reqPackageField(u){const niche=NICHES.includes(u.industry)?u.industry:NICHES[0];
  return `<div class="two"><div class="field"><label for="q-niche">Your industry</label><select id="q-niche" data-change="reqniche">${NICHES.map(n=>`<option ${n===niche?"selected":""}>${esc(n)}</option>`).join("")}</select></div><div></div></div>
  <div class="field"><span class="flabel">Package</span><div id="pkgOpts">${pkgOptions(niche)}</div></div>`}
function defaultBudget(u){const p=activePkgs(NICHES.includes(u.industry)?u.industry:NICHES[0])[0];return p?p.price:1000}

/* Team portal: add, edit, pause and delete packages */
function pkgForm(p){p=p||{niche:NICHES[0],name:"",price:"",period:"month",description:"",features:[],active:true,sort:0};
  return `<form class="card" data-form="pkgsave" data-arg="${p.id||""}" novalidate style="border-color:var(--accent)"><div class="chead"><h3>${p.id?"Edit package":"New package"}</h3><button class="btn small ghost" data-act="pkgcancel" type="button">Close</button></div>
  <div class="three"><div class="field"><label for="pk-niche">Industry</label><select id="pk-niche">${NICHES.map(n=>`<option ${n===p.niche?"selected":""}>${esc(n)}</option>`).join("")}</select></div>
  <div class="field"><label for="pk-name">Package name</label><input id="pk-name" value="${esc(p.name)}" placeholder="e.g. Growth"></div>
  <div class="field"><label for="pk-price">Price ($)</label><input id="pk-price" type="number" min="0" step="1" value="${p.price}"></div></div>
  <div class="three"><div class="field"><label for="pk-period">Billing</label><select id="pk-period"><option value="month" ${p.period==="month"?"selected":""}>Per month</option><option value="once" ${p.period==="once"?"selected":""}>One-time</option></select></div>
  <div class="field"><label for="pk-sort">Order (lower shows first)</label><input id="pk-sort" type="number" value="${p.sort||0}"></div>
  <div class="field"><span class="flabel">Visible to clients</span><label class="row" style="font-size:14px;padding-top:8px"><input type="checkbox" id="pk-active" ${p.active?"checked":""}> Show on the website</label></div></div>
  <div class="field"><label for="pk-desc">Short description</label><input id="pk-desc" value="${esc(p.description)}" placeholder="e.g. 12 posts + 4 reels a month on 2 platforms"></div>
  <div class="field"><label for="pk-feat">What's included (one per line)</label><textarea id="pk-feat" placeholder="12 posts a month&#10;4 reels&#10;Monthly report">${esc(p.features.join("\n"))}</textarea></div>
  <div class="err" id="pkErr"></div><button class="btn primary" type="submit">${p.id?"Save changes":"Add package"}</button></form>`}
V.employee_packages=u=>{const groups=NICHES.map(n=>[n,S.packages.filter(p=>p.niche===n).sort((a,b)=>a.sort-b.sort||a.price-b.price)]).filter(([,l])=>l.length);
  return head("Packages","Prices per industry, shown on the website and in new requests",ui.pkgEdit?"":`<button class="btn primary" data-act="pkgnew" type="button">New package</button>`)+
  (ui.pkgEdit?pkgForm(ui.pkgEdit==="new"?null:S.packages.find(p=>String(p.id)===String(ui.pkgEdit))):"")+
  (groups.length?groups.map(([n,l])=>`<div class="card"><h3>${esc(n)}</h3><div class="tablewrap"><table><thead><tr><th>Package</th><th>Price</th><th>Included</th><th>Status</th><th></th></tr></thead><tbody>${l.map(p=>`<tr><td><b>${esc(p.name)}</b><br><span class="muted" style="font-size:13px">${esc(p.description)}</span></td><td class="num">${rupee(p.price)} <span class="muted">${PERIODS[p.period]||""}</span></td><td style="font-size:13px">${p.features.length} item${p.features.length===1?"":"s"}</td><td><span class="status s-${p.active?"Active":"Off"}">${p.active?"On website":"Hidden"}</span></td>
  <td><div class="actions" style="flex-wrap:nowrap"><button class="btn small" data-act="pkgedit" data-arg="${p.id}" type="button">Edit</button><button class="btn small ghost" data-act="pkgtoggle" data-arg="${p.id}" type="button">${p.active?"Hide":"Show"}</button><button class="btn small ghost" data-act="pkgdel" data-arg="${p.id}" type="button">Delete</button></div></td></tr>`).join("")}</tbody></table></div></div>`).join("")
  :`<div class="card"><div class="empty">No packages yet. Click <b>New package</b> to add the first one, for example "Growth" for Restaurants at $499 a month. Until then, clients see a "Get a quote" option.</div></div>`)};

const PKG_ACTIONS={
  homeniche:a=>{ui.homeNiche=a;render()},
  pkgnew:()=>{ui.pkgEdit="new";render();window.scrollTo({top:0,behavior:"smooth"})},
  pkgedit:a=>{ui.pkgEdit=a;render();window.scrollTo({top:0,behavior:"smooth"})},
  pkgcancel:()=>{ui.pkgEdit=null;render()},
  pkgtoggle:a=>{const p=S.packages.find(x=>String(x.id)===String(a));run(()=>q(sb.from("packages").update({active:!p.active}).eq("id",p.id)),p.active?p.name+" hidden from the website":p.name+" is on the website")},
  pkgdel:(a,t)=>{if(!t.dataset.armed){t.dataset.armed=1;t.textContent="Click again";return}const p=S.packages.find(x=>String(x.id)===String(a));run(()=>q(sb.from("packages").delete().eq("id",p.id)),p.name+" deleted")}
};
const PKG_FORMS={
  pkgsave:f=>{const E=m=>{$("#pkErr").textContent=m};const name=val("pk-name"),price=Number(val("pk-price"));
    if(!name)return E("Give the package a name.");if(val("pk-price")===""||!(price>=0))return E("Enter a price in dollars, like 499.");
    const row={niche:val("pk-niche"),name,price:Math.round(price),period:val("pk-period"),description:val("pk-desc")||null,features:val("pk-feat").split("\n").map(x=>x.trim()).filter(Boolean),active:$("#pk-active").checked,sort:+val("pk-sort")||0};
    const id=f.dataset.arg;ui.pkgEdit=null;
    return run(()=>q(id?sb.from("packages").update(row).eq("id",id):sb.from("packages").insert(row)),id?"Package saved":"Package added")}
};
