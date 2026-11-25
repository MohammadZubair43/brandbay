import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
MOCK = open("build/test/mock_supabase.js").read() + """
if(/type=recovery/.test(location.hash)){const c=window.supabase.createClient();
  c.auth.signUp({email:'r@x.in',password:'old123',options:{data:{role:'business',name:'Reset User',company:'R Co'}}});}"""
srv = subprocess.Popen([sys.executable,"-m","http.server","8765","-d","site"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok=[]
def check(n,c): ok.append(c); print(("PASS " if c else "FAIL ")+n)
async def main():
  async with async_playwright() as pw:
    br=await pw.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",args=["--no-sandbox"])
    ctx=await br.new_context(); await ctx.route("**/fonts.g*/**",lambda r:r.abort())
    await ctx.route("**/cdn.jsdelivr.net/npm/@supabase/**",lambda r:r.fulfill(status=200,content_type="application/javascript",body=MOCK))
    p=await ctx.new_page(); errs=[]; p.on("pageerror",lambda e:errs.append(str(e)))
    await p.goto("http://localhost:8765/#login"); await p.wait_for_timeout(400)
    check("login page has Forgot password link", await p.is_visible("text=Forgot password?"))
    await p.click("text=Forgot password?"); await p.fill("#f-email","bad"); await p.click("form[data-form=forgot] button[type=submit]")
    check("bad email is rejected", "valid email" in (await p.text_content("#fErr")))
    await p.fill("#f-email","ananya@chai.in"); await p.click("form[data-form=forgot] button[type=submit]"); await p.wait_for_timeout(300)
    check("confirmation shown after sending", "Check your email" in (await p.text_content("#app")))
    call=await p.evaluate("__mock.calls.find(c=>c[0]==='reset')")
    check("reset email asked for, returning to the site", call and call[2]=="http://localhost:8765/")
    # open the emailed link
    p2=await ctx.new_page(); p2.on("pageerror",lambda e:errs.append(str(e)))
    await p2.goto("http://localhost:8765/#access_token=abc&type=recovery"); await p2.wait_for_timeout(600)
    check("reset link opens 'Set a new password'", "Set a new password" in (await p2.text_content("#app")))
    check("address bar cleaned up", (await p2.evaluate("location.hash"))=="#reset")
    await p2.fill("#n-pass","new1234"); await p2.fill("#n-pass2","new9999"); await p2.click("form[data-form=newpass] button[type=submit]")
    check("mismatched passwords are caught", "don't match" in (await p2.text_content("#nErr")))
    await p2.fill("#n-pass2","new1234"); await p2.click("form[data-form=newpass] button[type=submit]"); await p2.wait_for_timeout(400)
    check("new password saved, user is logged in", (await p2.evaluate("route"))=="overview" and (await p2.evaluate("__mock.users[0].password"))=="new1234")
    await p2.click("#topbar .av"); await p2.click("#topbar [data-act=logout]"); await p2.wait_for_timeout(300)
    await p2.evaluate("go('login')"); await p2.fill("#l-email","r@x.in"); await p2.fill("#l-pass","new1234"); await p2.click("form[data-form=login] button[type=submit]"); await p2.wait_for_timeout(400)
    check("can log in with the new password", (await p2.evaluate("route"))=="overview")
    check("no page errors", not errs)
    await br.close()
asyncio.run(main()); srv.terminate()
print(f"{sum(ok)}/{len(ok)} passed")
