"""Builds the live BrandBay site (site/index.html) from the demo app + live data layer."""
import re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent   # the repo folder
src = (ROOT/"build/demo_base.html").read_text()        # the original demo app the live site is built from
SITE = ROOT/"site" if (ROOT/"site").is_dir() else ROOT  # output folder: site/ here, the repo root on GitHub
core = (ROOT/"build/live_core.js").read_text()
actions = (ROOT/"build/legal.js").read_text() + "\n" + (ROOT/"build/push.js").read_text() + "\n" + (ROOT/"build/packages.js").read_text() + "\n" + (ROOT/"build/calls.js").read_text() + "\n" + (ROOT/"build/live_actions.js").read_text()
vk = ROOT/"build/vapid_public.txt"
if vk.exists() and vk.read_text().strip():
    actions = actions.replace("__VAPID_PUBLIC_KEY__", vk.read_text().strip())

def rep(s, old, new, count=1):
    n = s.count(old)
    assert n == count, f"expected {count}, found {n}: {old[:90]!r}"
    return s.replace(old, new)

# --- data: drop the demo seed + localStorage, use Supabase ---
a = src.index("function seed(){return{")
b = src.index("const save=()=>{try{localStorage.setItem(\"brandbay-v3\"")
b = src.index("\n", b) + 1
s = src[:a] + core + src[b:]
s = rep(s, 'function notify(to,text,link){[].concat(to).filter(Boolean).forEach(u=>{if(u!==S.current)S.notifs.unshift({to:u,text,link,at:ts(),read:false})})}',
        'function notify(){} /* notifications are created by the database */')
s = rep(s, 'function log(r,text){S.activity.unshift({req:r,by:S.current,text,at:ts()})}', 'function log(){}')
s = rep(s, 'const user=id=>S.users.find(u=>u.id===id);',
        'const user=id=>id?(S.users.find(u=>u.id===id)||{id,name:"Former user",role:"",status:"",handle:"",company:"",email:""}):undefined;')
s = rep(s, 'const me=()=>user(S.current);', 'const me=()=>S.current?S.users.find(u=>u.id===S.current):undefined;')
s = rep(s, "function analytics(r){\n", "function analytics(r){return null; /* live stats arrive with the social media connection */\n")

# --- actions/forms/boot ---
a = s.index("const A={\n  go:a=>go(a),")
b = s.index("\nrender();\n</script>")
s = s[:a] + actions + s[b+len("\nrender();\n"):]

# --- account menu: no demo switching ---
s = re.sub(r'\n      <div class="hdr">Switch demo account</div>\n      \$\{S\.users\.filter[^\n]*\n', "\n", s)

# --- home ---
s = rep(s, '<button class="btn" data-act="go" data-arg="login" type="button">Try a demo account</button>',
        '<button class="btn" data-act="go" data-arg="login" type="button">Log in</button>')
s = rep(s, '<span class="av" style="cursor:default">CC</span><div><b>chaicorner.hyd</b><div class="meta">Managed by BrandBay</div>',
        '<span class="av" style="cursor:default">YB</span><div><b>yourbrand</b><div class="meta">Example of a brand on BrandBay</div>')

# --- login / team: real passwords, no demo accounts ---
s = rep(s, '<p class="sub">Use your email, or pick a demo account to explore each portal.</p>',
        '<p class="sub">Log in with the email and password you registered with.</p>')
s = rep(s, 'placeholder="Any password works in the demo"', 'placeholder="Your password" autocomplete="current-password"', 2)
s = re.sub(r'\n  <div class="or">or use a demo account</div>\n  <div class="demo-accts">[^\n]*\n', "\n", s)
s = re.sub(r'\n  <div class="or">or use a demo team account</div>\n  <div class="demo-accts">[^\n]*\n', "\n", s)
s = rep(s, 'New team members are added by an admin from the Users page.',
        'New team members first register on the main page. An admin then upgrades their account to the team.')

# --- register: form id, business address ---
s = rep(s, '<form data-form="register" novalidate>', '<form data-form="register" id="regForm" novalidate>')
s = rep(s, '<div class="field"><label for="r-ig">Main social handle (if any)</label><input id="r-ig" placeholder="@yourbrand"></div>`;',
        '<div class="two"><div class="field"><label for="r-ig">Main social handle (if any)</label><input id="r-ig" placeholder="@yourbrand"></div><div class="field"><label for="r-address">Outlet address</label><input id="r-address" placeholder="Used for influencer shoots"></div></div>`;')
s = rep(s, '<input id="r-pass" type="password" placeholder="At least 6 characters">', '<input id="r-pass" type="password" placeholder="At least 6 characters" autocomplete="new-password">')

# --- business overview / billing ---
s = rep(s, 'Reach shows up once a campaign reaches the Content stage.', 'Live reach numbers appear once your social accounts are linked to BrandBay. That arrives in the next update.')
s = rep(s, '`<button class="btn small primary" data-act="pay" data-arg="${i.id}" type="button">Pay now</button>`:`<span class="muted" style="font-size:13px">Receipt sent</span>`',
        '`<span class="muted" style="font-size:13px">Awaiting payment</span>`:`<span class="muted" style="font-size:13px">Received</span>`')
s = rep(s, 'Pay now marks the invoice paid in this demo. A real version would connect a payment gateway like Razorpay.',
        'Online payment is coming in the next update. For now, pay the BrandBay team directly and they will mark the invoice as paid here.')

# --- team revenue: mark paid ---
s = rep(s, '${i.status==="Due"?`<button class="btn small" data-act="remind" data-arg="${i.id}" type="button">Send reminder</button>`:""}',
        '${i.status==="Due"?`<div class="actions"><button class="btn small okb" data-act="markpaid" data-arg="${i.id}" type="button">Mark paid</button><button class="btn small" data-act="remind" data-arg="${i.id}" type="button">Send reminder</button></div>`:""}')

# --- settings: no reset, email read-only, business address ---
s = rep(s, '<button class="btn ghost" data-act="reset" type="button" id="resetBtn">Reset demo data</button>', '')
s = rep(s, '<input id="s-email" type="email" value="${esc(u.email)}">', '<input id="s-email" type="email" value="${esc(u.email)}" readonly title="Contact the BrandBay team to change your email">')
s = rep(s, '<label for="s-handle">Main social handle</label><input id="s-handle" value="${esc(u.handle||"")}"></div></div>',
        '<label for="s-handle">Main social handle</label><input id="s-handle" value="${esc(u.handle||"")}"></div></div><div class="field"><label for="s-address">Outlet address (used for influencer shoots)</label><input id="s-address" value="${esc(u.address||"")}"></div>')
s = rep(s, '<div><small>Rating</small><b>${infRating(u.id).toFixed(1)} / 5</b></div>', '')

# --- social accounts: entered by hand until the platform connection ---
s = rep(s, '''`<p class="muted" style="font-size:13px">Connect to post, schedule and track ${k} from BrandBay.</p><div class="actions"><button class="btn small primary" data-act="connect" data-arg="${k}" type="button">Connect ${k}</button></div>`''',
        '''(ui.connectFor===k?`<form data-form="social" data-arg="${k}" novalidate style="display:grid;gap:8px"><input class="inp" id="sc-handle" placeholder="${k} handle or page name"><input class="inp" id="sc-followers" type="number" min="0" placeholder="Current followers (optional)"><div class="err" id="scErr"></div><div class="actions"><button class="btn small primary" type="submit">Save</button><button class="btn small ghost" data-act="cancelconnect" type="button">Cancel</button></div></form>`
      :`<p class="muted" style="font-size:13px">Add your ${k} account so your manager and the team know where to post.</p><div class="actions"><button class="btn small primary" data-act="connect" data-arg="${k}" type="button">Add ${k}</button></div>`)''')
s = rep(s, 'In this demo, Connect adds sample numbers. The real version will sign in with each platform\'s official login.',
        'Automatic posting and live follower numbers arrive in the next update, when BrandBay signs in to each platform. For now, accounts and follower counts are entered by hand.')
s = rep(s, '<span class="up">▲ ${a.growth} this week</span>', '${a.growth?`<span class="up">▲ ${a.growth} this week</span>`:`<span class="muted" style="font-size:12px">Entered by hand</span>`}')
s = rep(s, '>Connect YouTube<', '>Add YouTube<', 0) if '>Connect YouTube<' not in s else s

# --- post planner: honest about posting ---
s = rep(s, 'data-act="postnow" data-arg="${p.id}" type="button">Publish now<', 'data-act="postnow" data-arg="${p.id}" type="button">Mark as posted<')
s = rep(s, '<p class="muted" style="font-size:12px;margin-top:8px">Need ideas? Your social media manager can draft posts for you from a campaign request.</p>',
        '<p class="muted" style="font-size:12px;margin-top:8px">BrandBay keeps your schedule. Until automatic posting arrives, post it yourself at the scheduled time and mark it as posted.</p>')

# --- influencers: no invented ratings, honest payment wording ---
s = rep(s, '<dt>Rating</dt><dd><span class="stars">${starStr(infRating(x.id))}</span></dd>', '')
s = rep(s, 'Approve & release ₹${b.fee.toLocaleString("en-IN")}', 'Approve (₹${b.fee.toLocaleString("en-IN")})')
s = rep(s, 'b.status==="Approved"?"Paid":b.status', 'b.status', 2)
s = rep(s, 'head("Earnings","Paid when the brand approves your content")', 'head("Earnings","The BrandBay team pays you after the brand approves your content")')
s = rep(s, 'stat("Released",rupee(paid))', 'stat("Approved",rupee(paid),"payment due to you")')

# --- uploads: link and/or stored video ---
s = rep(s, '${b.link?`<div style="font-size:14px">Uploaded: <a class="uplink" href="${esc(b.link)}" target="_blank" rel="noopener">${esc(b.link)}</a>${b.caption?`<div class="muted">“${esc(b.caption)}”</div>`:""}</div>`:""}',
        '${b.link||b.path?`<div style="font-size:14px;display:grid;gap:4px">Uploaded:${b.link?` <a class="uplink" href="${esc(b.link)}" target="_blank" rel="noopener">${esc(b.link)}</a>`:""}${b.path?`<div><button class="btn small" data-act="openfile" data-arg="${esc(b.path)}" type="button">▶ Open video</button></div>`:""}${b.caption?`<div class="muted">“${esc(b.caption)}”</div>`:""}</div>`:""}')

# --- managers waiting for verification ---
s = rep(s, '`<div class="stats">${stat("Open campaigns"',
        '(u.status==="Unverified"?`<div class="card" style="border-color:var(--warn)"><b>Your profile is being verified.</b> <span class="muted">You can pick up campaigns once the BrandBay team verifies your account.</span></div>`:"")+`<div class="stats">${stat("Open campaigns"')

# --- forgot / reset password ---
s = rep(s, '<div class="err" id="lErr"></div><button class="btn primary" type="submit" style="width:100%">Log in</button></form>',
        '<div class="err" id="lErr"></div><button class="btn primary" type="submit" style="width:100%">Log in</button></form>\n  <p style="margin-top:10px;font-size:14px"><button class="linkbtn" data-act="go" data-arg="forgot" type="button">Forgot password?</button></p>')
s = rep(s, '  if(u&&(route==="home"||route==="login"||route==="register"||route==="team"))route="overview";',
        '  if(u&&(route==="home"||route==="login"||route==="register"||route==="team"||route==="forgot"))route="overview";')
s = rep(s, '  if(route==="login")app.innerHTML=loginView();',
        '  if(route==="reset")app.innerHTML=resetView();\n  else if(route==="forgot")app.innerHTML=forgotView();\n  else if(route==="login")app.innerHTML=loginView();')

# --- terms & privacy ---
s = rep(s, '  if(route==="reset")app.innerHTML=resetView();',
        '  if(route==="terms")app.innerHTML=termsView();\n  else if(route==="privacy")app.innerHTML=privacyView();\n  else if(route==="reset")app.innerHTML=resetView();')
s = rep(s, '<input type="checkbox" id="r-terms"> I agree to the terms and privacy policy</label>',
        '<input type="checkbox" id="r-terms"> I am 18 or older and agree to the <a href="#terms" target="_blank" rel="noopener">Terms of Use</a> and <a href="#privacy" target="_blank" rel="noopener">Privacy Policy</a></label>')
s = rep(s, '<div class="toast" id="toast" hidden></div>',
        '<footer class="foot"><div class="wrap"><span>© 2026 BrandBay</span><a href="#terms">Terms of Use</a><a href="#privacy">Privacy Policy</a><a href="#team">Team login</a></div></footer>\n<div class="toast" id="toast" hidden></div>')
s = rep(s, "@media (max-width:980px){", """.legal{max-width:720px;margin:32px auto 56px;line-height:1.65}
.legal h1{font-size:34px;margin-bottom:6px}
.legal h2{font-size:19px;margin:26px 0 8px}
.legal p,.legal li{color:var(--ink)}
.legal p{margin:8px 0}
.legal ul{padding-left:20px;margin:6px 0;display:grid;gap:6px}
.legal a,.foot a,label a{color:var(--accent)}
.draftnote{background:var(--warn-soft);color:var(--warn);border-radius:10px;padding:10px 14px;margin-bottom:20px;font-size:14px}
mark.ph{background:var(--warn-soft);color:var(--warn);border-radius:4px;padding:0 4px;font-weight:600}
.foot{border-top:1px solid var(--line);padding-block:18px;font-size:13px;color:var(--muted)}
.foot .wrap{display:flex;gap:18px;flex-wrap:wrap}
@media (max-width:980px){""")

# --- post types per platform ---
s = rep(s, '<select id="p-plat">${on.map(k=>`<option>${k}</option>`).join("")}</select>',
        '<select id="p-plat" data-change="ptypes">${on.map(k=>`<option>${k}</option>`).join("")}</select>')
s = rep(s, '<select id="p-type"><option>Post</option><option>Reel</option><option>Story</option></select>',
        '<select id="p-type">${typeOptions(on[0])}</select>')
s = rep(s, '<select id="d-type"><option>Post</option><option>Reel</option><option>Story</option></select>',
        '<select id="d-type">${typeOptions(r.platforms[0])}</select>')
s = rep(s, '<select id="d-plat">${r.platforms.map(x=>`<option>${x}</option>`).join("")}</select>',
        '<select id="d-plat" data-change="dtypes">${r.platforms.map(x=>`<option>${x}</option>`).join("")}</select>')
s = rep(s, '.th-Story{background:linear-gradient(135deg,#2C9C8A,var(--violet))}',
        '.th-Story{background:linear-gradient(135deg,#2C9C8A,var(--violet))}\n.th-Carousel,.th-Update,.th-Offer,.th-Event,.th-Ad,.th-Thread,.th-Broadcast{background:linear-gradient(135deg,var(--accent),#F29E6B)} .th-Video,.th-Short{background:linear-gradient(135deg,var(--violet),var(--accent))} .th-Status{background:linear-gradient(135deg,#2C9C8A,var(--violet))}\n.ev-Carousel,.ev-Update,.ev-Offer,.ev-Event,.ev-Ad,.ev-Thread,.ev-Broadcast{background:var(--accent-soft);color:var(--accent)} .ev-Video,.ev-Short{background:var(--violet-soft);color:var(--violet)} .ev-Status{background:var(--info-soft);color:var(--info)}')

# --- file uploads: chat + brand kit ---
s = rep(s, '<div class="bub">${esc(m.text)}</div>',
        '${m.text?`<div class="bub">${esc(m.text)}</div>`:""}${m.file?`<button class="filechip" data-act="openf" data-arg="chat-files::${esc(m.file)}" type="button">📎 ${esc(m.fname)} <span>${fmtSize(m.fsize)}</span></button>`:""}')
s = rep(s, '<form class="compose" data-form="msg"><input id="msg-in"',
        '<form class="compose" data-form="msg"><label class="btn attach" for="msg-file" title="Attach a file (up to 50 MB)" aria-label="Attach a file">📎</label><input type="file" id="msg-file" hidden data-change="msgfile"><span id="msg-fname" class="fname"></span><input id="msg-in"')
s = rep(s, '<button class="btn primary" type="submit">Save brand kit</button></form>`}',
        '<button class="btn primary" type="submit">Save brand kit</button></form>`+brandFilesCard(u.id,true)}')
s = rep(s, '<div><span class="label">Don\'t</span> ${esc(kit.donts)}</div></div></div>`:""}',
        '<div><span class="label">Don\'t</span> ${esc(kit.donts)}</div></div></div>`:""}${brandFilesCard(r.biz,false)}')
s = rep(s, '${b.brief?`<div class="meta">Brief: ${esc(b.brief)}</div>`:""}',
        '${b.brief?`<div class="meta">Brief: ${esc(b.brief)}</div>`:""}${u.role==="influencer"?brandFilesInline(b.biz):""}')
s = rep(s, ".legal{max-width:720px;", """.filechip{display:flex;gap:8px;align-items:center;max-width:100%;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:8px 12px;font-weight:600;font-size:13px;cursor:pointer;text-align:left;overflow-wrap:anywhere}
.filechip span{color:var(--muted);font-weight:400;white-space:nowrap}
.msg.mine .filechip{align-self:flex-end}
.compose .attach{padding:8px 12px;font-size:16px;flex:none}
.compose .fname{align-self:center;font-size:12px;color:var(--muted);max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.compose .fname:empty{display:none}
.legal{max-width:720px;""")

# --- wording polish ---
s = rep(s, 'head("Brand kit","Shared with every pro on your campaigns")', 'head("Brand kit","Shared with your managers and booked influencers")')
s = rep(s, 'user(last.from)?.name.split(" ")[0]+": "+last.text', 'user(last.from)?.name.split(" ")[0]+": "+(last.text||"📎 "+last.fname)')

# --- pop-up alerts ---
s = rep(s, '<div class="main">${body}</div>', '<div class="main">${route==="overview"?pushBanner():""}${body}</div>')
s = rep(s, 'Save changes</button></div></form>', 'Save changes</button></div></form>${pushCard()}')
s = rep(s, ".legal{max-width:720px;", ".pushcard{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;border-color:var(--accent)}\n.legal{max-width:720px;")

# --- packages per niche + US dollars ---
import re as _re
s, n = _re.subn(r'<div class="label">Packages</div>\n  <section class="plans">.*?</section>', '${homePackages()}', s, count=1, flags=_re.S); assert n==1
s, n = _re.subn(r'<div class="field"><span class="flabel">Package</span><div class="pick" style="grid-template-columns:repeat\(4,1fr\)">.*?id="pkgDesc".*?</p></div>', '${reqPackageField(u)}', s, count=1, flags=_re.S); assert n==1
s = rep(s, '<input id="q-budget" type="number" min="1000" step="1000" value="35000">', '<input id="q-budget" type="number" min="100" step="50" value="${defaultBudget(u)}">')
s = rep(s, 'const byPkg=Object.keys(PACKAGES).map(p=>({label:p,value:S.requests.filter(r=>r.pkg===p).reduce((a,r)=>a+r.budget,0)})).filter(x=>x.value);',
        'const byPkg=[...new Set(S.requests.map(r=>r.pkg))].map(p=>({label:p,value:S.requests.filter(r=>r.pkg===p).reduce((a,r)=>a+r.budget,0)})).filter(x=>x.value);')
s = rep(s, 'employee:[["overview","Overview"],["requests","All requests"],', 'employee:[["overview","Overview"],["requests","All requests"],["packages","Packages"],')
s = rep(s, 'stars:5,regRole:"business",gen:null,', 'stars:5,regRole:"business",gen:null,homeNiche:null,pkgEdit:null,')
s = rep(s, 'const rupee=n=>"₹"+Math.round(Number(n)||0).toLocaleString("en-IN");', 'const rupee=n=>"$"+Math.round(Number(n)||0).toLocaleString("en-US");')
s = s.replace('toLocaleString("en-IN")','toLocaleString("en-US")').replace('toLocaleDateString("en-IN"','toLocaleDateString("en-US"')
s = rep(s, '(₹)</label>', '($)</label>', 6)
s = rep(s, 'Approve (₹${b.fee.toLocaleString("en-US")})', 'Approve (${rupee(b.fee)})')
s = rep(s, '[0,20000,40000,60000]', '[0,500,1000,2500]')
s = rep(s, '<input id="r-rate" type="number" placeholder="1500">', '<input id="r-rate" type="number" placeholder="150">')
s = rep(s, '<input id="r-rate" type="number" placeholder="5000">', '<input id="r-rate" type="number" placeholder="500">')
s = rep(s, 'placeholder="+91 98xxx xxxxx"', 'placeholder="+1 555 123 4567"')
s = rep(s, 'g?.topic||"Diwali festive combo offer at ₹149"', 'g?.topic||"Weekend brunch combo at $14.99"')
s = rep(s, 'g?.brand||"Chai Corner"', 'g?.brand||"Your Brand"')
s = rep(s, 'g?.city||"Hyderabad"', 'g?.city||"Austin"')

s = rep(s, '<b>1,24,800</b>', '<b>124,800</b>')

# --- standalone page wrapper ---
s = s.replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '')
head = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="BrandBay: one portal for a brand's marketing, social media managers and influencer shoots.">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#D63A6E">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="BrandBay">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23D63A6E'/%3E%3Ctext x='16' y='22' font-size='16' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'%3EB%3C/text%3E%3C/svg%3E">
'''
s = s.replace("<title>BrandBay Portal</title>", head + "<title>BrandBay</title>", 1)
s = s.replace("<style>\n", "<style>\n:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}\nbody{margin:0;font-family:system-ui,sans-serif}\n[hidden]{display:none!important}\nimg{max-width:100%}\n", 1)
s = s.replace("</style>\n", "</style>\n</head>\n<body>\n", 1)
s = s.replace("<script>\n", '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js"></script>\n<script>\n', 1)
s = s.rstrip() + "\n</body>\n</html>\n"

# --- open shoot calls + US cities ---
s = rep(s, 'const CITIES=["Hyderabad","Bengaluru","Mumbai","Chennai","Pune"];',
        'const CITIES=["New York","Los Angeles","Chicago","Houston","Dallas","Austin","San Antonio","Phoenix","Miami","Atlanta","San Francisco","San Diego","Seattle","Denver","Boston","Las Vegas","Other"];')
s = rep(s, 'const DELIVERABLES=["Instagram Reel","Instagram Post","Story set","YouTube video"];',
        'const DELIVERABLES=["Instagram Reel","Instagram Post","Story set","TikTok video","YouTube video","YouTube Short","Facebook post"];')
s = rep(s, '["influencers","Influencers"],["approvals","Approvals"]', '["influencers","Influencers"],["calls","Shoot calls"],["approvals","Approvals"]')
s = rep(s, 'influencer:[["overview","Overview"],["bookings","My shoots"]', 'influencer:[["overview","Overview"],["calls","Find shoots"],["bookings","My shoots"]')
s = rep(s, '["bookings","Influencer bookings"],', '["bookings","Influencer bookings"],["calls","Shoot calls"],')
s = rep(s, 'function navCount(k){const u=me();', 'function navCount(k){const u=me();if(k==="calls")return callNavCount(u);')
s = rep(s, 'stars:5,regRole:"business",gen:null,homeNiche:null,pkgEdit:null,', 'stars:5,regRole:"business",gen:null,homeNiche:null,pkgEdit:null,callForm:false,callTab:"match",applyFor:null,')
s = rep(s, '`<div class="stats">${stat("New requests",reqs.length', 'callBanner(u)+`<div class="stats">${stat("New requests",reqs.length')

# --- brand name: change build/brand_name.txt and rebuild to rename the whole site ---
APP_NAME = (ROOT/"build/brand_name.txt").read_text().strip() or "BrandBay"
s = s.replace("BrandBay", APP_NAME)
DOMAIN = (ROOT/"build/domain.txt").read_text().strip() if (ROOT/"build/domain.txt").exists() else "brandbay.in"
s = s.replace("brandbay.in", DOMAIN)
s = s.replace("text-anchor='middle'%3EB%3C", "text-anchor='middle'%3E" + APP_NAME[0].upper() + "%3C")
# --- speed: role screens load on demand, chat messages load on demand ---
s = rep(s, '''  else{
    let body;
    if(route.startsWith("c-")){''', '''  else if(!roleReady(u.role)){app.innerHTML=loadingView("Loading…");loadRole(u.role).then(render,e=>{app.innerHTML=loadingView(esc(e.message)+` <button class="btn small" data-act="go" data-arg="${route}" type="button">Try again</button>`)})}
  else{
    let body;
    if(needsMsgs()&&!S.msgsLoaded){ensureMessages();body=loadingView("Loading messages…")}
    else if(route.startsWith("c-")){''')
s = s.replace('<link rel="preconnect" href="https://fonts.googleapis.com">',
  '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://cdn.jsdelivr.net">\n<link rel="preconnect" href="https://wmyztofammiyhklyhyoa.supabase.co" crossorigin>', 1)
out = SITE/"index.html"
out.parent.mkdir(exist_ok=True)
import subprocess, json, hashlib, shutil, tempfile
jsdir = SITE/"js"
shutil.rmtree(jsdir, ignore_errors=True)
m = re.search(r"<script>\n(.*?)</script>", s, re.S)
chunks = {}
if m and "function render(){" in m.group(1):
    with tempfile.TemporaryDirectory() as td:
        src, dst = pathlib.Path(td, "in.js"), pathlib.Path(td, "out.json")
        src.write_text(m.group(1))
        res = subprocess.run(["node", str(ROOT/"build/split.js"), str(src), str(dst)], capture_output=True, text=True)
        if res.returncode == 0:
            print(res.stdout.strip())
            data = json.loads(dst.read_text())
            jsdir.mkdir(parents=True, exist_ok=True)
            for role, code in data["chunks"].items():
                h = hashlib.sha256(code.encode()).hexdigest()[:10]
                name = f"js/{role}.{h}.js"
                (SITE/name).write_text("/* " + APP_NAME + ": " + role + " screens, loaded after login */\n" + code + "\n")
                chunks[role] = name
            s = s[:m.start(1)] + data["core"] + s[m.end(1):]
        else:
            print("split skipped (node/acorn unavailable): everything stays in index.html", res.stderr.strip()[:200])
s = s.replace("const CHUNKS=__CHUNKS__;", "const CHUNKS=" + json.dumps(chunks) + ";", 1)
assert "__CHUNKS__" not in s
out.write_text(s)
# cache rules for Vercel: role files have a content hash in their name, so they can be cached for a year
(SITE/"vercel.json").write_text(json.dumps({"headers": [
  {"source": "/js/(.*)", "headers": [{"key": "Cache-Control", "value": "public, max-age=31536000, immutable"}]}
]}, indent=2) + "\n")
for t in ["sw.js", "manifest.webmanifest"]:
    (SITE/t).write_text((ROOT/"build/templates"/t).read_text().replace("BrandBay", APP_NAME))
print("built", out, len(s), "bytes")
for bad in ["seed()", "S.nextReq", "localStorage.setItem(\"brandbay-v3\"", "demo-accts\">", "Try a demo account", "Reset demo data", "Publish now"]:
    if bad in s: print("LEFTOVER:", bad)
