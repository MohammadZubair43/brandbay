"""Clicks through the live BrandBay app against the Supabase stand-in."""
import asyncio, sys
from playwright.async_api import async_playwright

SITE = "file:///home/claude/brandbay-live/site/index.html"
MOCK = open("/home/claude/brandbay-live/build/test/mock_supabase.js").read()
results = []
def check(name, ok, info=""):
    results.append((name, bool(ok), info)); print(("PASS " if ok else "FAIL ") + name + (f"  [{info}]" if info and not ok else ""))

async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args=["--no-sandbox"])
        ctx = await br.new_context(viewport={"width":1280,"height":800})
        await ctx.route("**/fonts.g*/**", lambda r: r.abort())
        await ctx.route("**/cdn.jsdelivr.net/npm/@supabase/**", lambda r: r.fulfill(status=200, content_type="application/javascript", body=MOCK))
        p = await ctx.new_page(); errs = []
        p.on("pageerror", lambda e: errs.append(str(e)))
        p.on("console", lambda m: m.type == "error" and "ERR_FAILED" not in m.text and errs.append(m.text))
        E = p.evaluate
        async def wait(ms=250): await p.wait_for_timeout(ms)
        async def text(sel): return (await p.text_content(sel)) or ""
        async def logout():
            await p.click("#topbar .av"); await p.click("#topbar [data-act=logout]"); await wait(300)
        async def register(role_idx, name, email, extra):
            await E("go('register')"); await p.click(f".pick label:nth-child({role_idx})")
            await p.fill("#r-name", name); await p.fill("#r-email", email); await p.fill("#r-pass", "secret123")
            for k, v in extra.items():
                if k.startswith("sel:"): await p.select_option("#"+k[4:], v)
                else: await p.fill("#"+k, v)
            await p.check("#r-terms"); await p.click("form[data-form=register] button[type=submit]"); await wait(400)
        async def login(email, pw_="secret123", team=False):
            await E(f"go('{'team' if team else 'login'}')"); pre = "t" if team else "l"
            await p.fill(f"#{pre}-email", email); await p.fill(f"#{pre}-pass", pw_)
            await p.click(f"form[data-form={'teamlogin' if team else 'login'}] button[type=submit]"); await wait(400)

        await p.goto(SITE + "#home"); await wait(500)
        check("home page renders", "handled end to end" in await text("#app"))
        check("no demo accounts on login", await E("go('login'),!document.querySelector('.demo-accts')"))

        # --- registrations ---
        await register(1, "Ananya Rao", "ananya@chai.in", {"r-company":"Chai Corner","r-address":"Road No. 12, Banjara Hills"})
        check("business signs up and lands on dashboard", await E("route")=="overview" and "Welcome, Ananya" in await text("#app"), await text("#app"))
        await E("go('new')"); await p.fill("#q-title", "Diwali festive campaign"); await p.fill("#q-goal", "More footfall")
        await p.click("form[data-form=newreq] button[type=submit]"); await wait(400)
        check("campaign request saved and opened", await E("route")=="c-BB-1001", await E("route"))
        check("invoice created automatically", await E("S.invoices.length")==1)
        await E("go('social')"); await p.click("[data-act=connect][data-arg=Instagram]"); await p.fill("#sc-handle", "@chaicorner.hyd"); await p.fill("#sc-followers","18400")
        await p.click("form[data-form=social] button[type=submit]"); await wait(300)
        check("social account added by hand", await E("S.socials[S.current].Instagram.on===true"))
        await E("go('planner')"); await p.fill("#p-cap", "Monday chai"); await p.click("form[data-form=post] button[type=submit]"); await wait(300)
        check("post scheduled", await E("S.posts.length")==1)
        await E("go('brandkit')"); await p.fill("#bk-tags", "#ChaiCorner"); await p.click("form[data-form=brandkit] button[type=submit]"); await wait(300)
        check("brand kit saved", await E("S.brandkits[S.current].hashtags")=="#ChaiCorner")
        await logout()
        check("logout returns home", await E("route")=="home" and await E("S.current")==None)

        await register(3, "Zoya Ali", "zoya@eats.in", {"r-handle":"@zoya.eats","r-followers":"210K","r-rate":"8000"})
        check("influencer sees verification notice", "being verified" in await text("#app"))
        await logout()
        await register(2, "Sana Sheikh", "sana@reels.co", {"r-handle":"@sana","r-niche":"Food"})
        check("manager sees verification notice", "being verified" in await text("#app"))
        await logout()
        await register(1, "Priya Nair", "priya@brandbay.in", {"r-company":"BrandBay"})
        await logout()
        await E("__mock.promote('priya@brandbay.in')")

        # --- login guards ---
        await login("ananya@chai.in", "wrongpass")
        check("wrong password is rejected", "Wrong email or password" in await text("#lErr"))
        await login("priya@brandbay.in")
        check("staff are sent to the team login", "team link" in await text("#lErr"))
        await login("ananya@chai.in", team=True)
        check("non-staff can't use the team login", "isn't a Collaviya team account" in await text("#tErr"))

        # --- team ---
        await login("priya@brandbay.in", team=True)
        check("team login works", await E("me().role")=="employee")
        await E("go('users')")
        for _ in range(2):
            await p.click("[data-act=verify]"); await wait(300)
        check("team verifies manager and influencer", await E("S.users.filter(u=>u.status==='Unverified').length")==0)
        await E("go('match')"); await p.click("[data-act=assignbtn]"); await wait(300)
        check("team assigns a manager", await E("S.requests[0].pro")!=None and await E("S.requests[0].stage")=="Research")
        await E("go('revenue')"); await p.click("[data-act=remind]"); await wait(300)
        check("payment reminder sent", await E("__mock.calls.some(c=>c[0]==='rpc'&&c[1]==='remind_invoice')"))
        await E("go('c-BB-1001')"); await p.fill("#rs-h", "#HydFoodies"); await p.click("form[data-form=research] button[type=submit]"); await wait(300)
        check("research brief saved", await E("S.requests[0].research.hashtags")=="#HydFoodies")
        await logout()
        check("team logout goes to team login", await E("route")=="team")

        # --- manager ---
        await login("sana@reels.co")
        await E("go('c-BB-1001')"); await p.click("[data-act=newdraft]"); await p.fill("#d-cap", "Diyas and chai")
        await p.click("form[data-form=draft] button[type=submit]"); await wait(300)
        check("manager submits a draft, stage moves to Content", await E("S.drafts.length")==1 and await E("S.requests[0].stage")=="Content")
        await logout()

        # --- business approves, books, chats ---
        await login("ananya@chai.in")
        await p.click("#topbar [data-act=bell]"); await wait(100)
        check("business got the draft notification", "sent a new Post for approval" in await text("#topbar"))
        await p.click("#topbar [data-act=bell]")
        await E("go('approvals')"); await p.click("[data-act=approve]"); await wait(300)
        check("business approves the draft", await E("S.drafts[0].status")=="Approved")
        await E("go('influencers')"); await p.click("[data-act=book]"); await p.fill("#b-brief", "Show the combo")
        await p.click("form[data-form=book] button[type=submit]"); await wait(300)
        check("business books the influencer", await E("S.bookings.length")==1 and (await E("S.bookings[0].location")).startswith("Road No. 12"))
        await E("go('messages')"); await p.fill("#msg-in", "Looks great!"); await p.click("form[data-form=msg] button"); await wait(300)
        check("message sent", await E("S.messages.length")==1)
        await E("go('billing')")
        check("no fake Pay now button", not await E("!!document.querySelector('[data-act=pay]')"))
        await logout()

        # --- influencer ---
        await login("zoya@eats.in")
        await p.click("#topbar [data-act=bell]"); await wait(100)
        check("influencer gets the shoot notification with address", "Road No. 12" in await text("#topbar"))
        await p.click("#topbar [data-act=bell]")
        await E("go('bookings')"); await p.click("[data-act=bkaccept]"); await wait(300)
        await p.click("[data-act=openupload]"); await p.fill("#up-link", "https://instagram.com/reel/abc")
        await p.set_input_files("#up-file", {"name":"reel.mp4","mimeType":"video/mp4","buffer":b"0"*1000})
        await p.click("form[data-form=upload] button[type=submit]"); await wait(400)
        check("influencer accepts and uploads a video", await E("S.bookings[0].status")=="Uploaded" and (await E("S.bookings[0].path")).startswith("bookings/"))
        await E("go('calendar')"); await E("go('earnings')"); await E("go('settings')")
        await logout()

        # --- business approves the upload ---
        await login("ananya@chai.in"); await E("go('influencers')")
        check("uploaded video can be opened", await E("!!document.querySelector('[data-act=openfile]')"))
        await p.click("[data-act=bkapprove]"); await wait(300)
        check("business approves the upload", await E("S.bookings[0].status")=="Approved")
        await E("go('settings')"); await p.fill("#s-address", "Road No. 12, Banjara Hills, Hyderabad"); await p.click("form[data-form=settings] button[type=submit]"); await wait(300)
        check("profile change saved", (await E("me().address")).endswith("Hyderabad"))

        # visit every screen for every role
        for email, team in [("ananya@chai.in",False),("sana@reels.co",False),("zoya@eats.in",False),("priya@brandbay.in",True)]:
            if await E("!!S.current"): await logout()
            await login(email, team=team)
            for k in await E("NAV[me().role].map(x=>x[0])"): await E(f"go('{k}')"); await wait(60)
            await E("go('c-BB-1001')"); await wait(60)
        await p.set_viewport_size({"width":390,"height":800}); await E("go('overview')")
        check("no sideways scroll on phone", not await E("document.documentElement.scrollWidth>innerWidth"))
        check("no page errors", not errs, "; ".join(errs[:5]))
        await br.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results)-len(bad)}/{len(results)} passed")
    sys.exit(1 if bad else 0)

asyncio.run(main())
