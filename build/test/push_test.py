import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
MOCK=open("build/test/mock_supabase.js").read()
FAKE_PUSH="""
window.__sub=null;
PushManager.prototype.getSubscription=async function(){return window.__sub};
PushManager.prototype.subscribe=async function(o){window.__subscribeKeyLen=o.applicationServerKey.length;
  window.__sub={endpoint:'https://fcm.googleapis.com/fcm/send/test-device',toJSON(){return{endpoint:this.endpoint,keys:{p256dh:'P',auth:'A'}}},async unsubscribe(){window.__sub=null;return true}};return window.__sub};
"""
# always test the newest build: pushsite = the real site, nokey = the same site before alerts are set up
import shutil,pathlib
_k=pathlib.Path("build/vapid_public.txt").read_text().strip()
for _d in ["/home/claude/.pgtest/pushsite","/home/claude/.pgtest/nokey"]:
    shutil.rmtree(_d,ignore_errors=True); shutil.copytree("site",_d)
_n=pathlib.Path("/home/claude/.pgtest/nokey/index.html"); _n.write_text(_n.read_text().replace(_k,"__VAPID_PUBLIC_KEY__"))
srv=subprocess.Popen([sys.executable,"-m","http.server","8766","-d","/home/claude/.pgtest/pushsite"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
srv2=subprocess.Popen([sys.executable,"-m","http.server","8767","-d","/home/claude/.pgtest/nokey"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok=[]
def check(n,c): ok.append(bool(c)); print(("PASS " if c else "FAIL ")+n)
async def setup(ctx):
  await ctx.route("**/fonts.g*/**",lambda r:r.abort())
  await ctx.route("**/cdn.jsdelivr.net/npm/@supabase/**",lambda r:r.fulfill(status=200,content_type="application/javascript",body=MOCK))
async def register(p,base,email="a@b.in"):
  await p.goto(base+"#register"); await p.wait_for_timeout(400)
  await p.fill("#r-name","Ananya Rao"); await p.fill("#r-email",email); await p.fill("#r-pass","secret1"); await p.fill("#r-company","Chai Corner"); await p.check("#r-terms")
  await p.click("form[data-form=register] button[type=submit]"); await p.wait_for_timeout(900)
async def main():
  async with async_playwright() as pw:
    br=await pw.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",args=["--no-sandbox"])
    ctx=await br.new_context(); await setup(ctx); await ctx.grant_permissions(["notifications"],origin="http://localhost:8766"); await ctx.add_init_script(FAKE_PUSH)
    p=await ctx.new_page(); errs=[]; p.on("pageerror",lambda e:errs.append(str(e)))
    E=p.evaluate
    await register(p,"http://localhost:8766/")
    check("overview offers 'Turn on alerts'", await p.is_visible("text=Get Collaviya alerts on this device"))
    check("manifest + app icon linked", await E("!!document.querySelector('link[rel=manifest]') && !!document.querySelector('link[rel=apple-touch-icon]')"))
    await p.click("[data-act=pushon]"); await p.wait_for_timeout(900)
    check("the right server key was used", await E("window.__subscribeKeyLen")==65)
    check("device saved for this user", await E("__mock.calls.some(c=>c[0]==='rpc'&&c[1]==='save_push_subscription'&&c[2].p_endpoint.includes('test-device'))"))
    check("background helper (sw.js) is installed", await E("navigator.serviceWorker.getRegistration('/').then(r=>!!r)"))
    check("banner disappears once alerts are on", not await p.is_visible("text=Get Collaviya alerts on this device"))
    await E("go('settings')"); await p.wait_for_timeout(200)
    check("settings shows 'Alerts are on'", await p.is_visible("text=Alerts are"))
    await p.click("[data-act=pushoff]"); await p.wait_for_timeout(600)
    check("turning off removes the device", await E("__mock.calls.some(c=>c[1]==='remove_push_subscription')") and await E("window.__sub===null"))
    await p.click("[data-act=pushon]"); await p.wait_for_timeout(600)
    n=await E("__mock.calls.filter(c=>c[1]==='remove_push_subscription').length")
    await p.click("#topbar .av"); await p.click("#topbar [data-act=logout]"); await p.wait_for_timeout(600)
    check("logging out stops alerts for that account", await E(f"__mock.calls.filter(c=>c[1]==='remove_push_subscription').length")==n+1)
    check("but keeps the browser ready for the next login (no new permission prompt)", await E("window.__sub!==null"))
    await register(p,"http://localhost:8766/","second@b.in")
    check("next user on same laptop: device re-saved for them automatically", await E("__mock.calls.filter(c=>c[1]==='save_push_subscription').length")>=3)
    check("no page errors", not errs)
    await ctx.close()
    # Not now
    ctx=await br.new_context(); await setup(ctx); await ctx.grant_permissions(["notifications"],origin="http://localhost:8766"); await ctx.add_init_script(FAKE_PUSH)
    p=await ctx.new_page(); await register(p,"http://localhost:8766/")
    await p.click("[data-act=pushlater]"); await p.wait_for_timeout(200)
    await p.reload(); await p.wait_for_timeout(900)
    check("'Not now' is remembered after reload", not await p.is_visible("text=Get Collaviya alerts on this device"))
    await ctx.close()
    # iPhone in Safari (not added to home screen)
    ctx=await br.new_context(user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",viewport={"width":390,"height":844})
    await setup(ctx); await ctx.add_init_script("delete window.PushManager;")
    p=await ctx.new_page(); await register(p,"http://localhost:8766/")
    check("iPhone gets 'Add to Home Screen' instructions", await p.is_visible("text=Add to Home Screen"))
    check("no sideways scroll on iPhone", not await p.evaluate("document.documentElement.scrollWidth>innerWidth"))
    await ctx.close()
    # current build without the key yet: no alerts UI at all (safe to deploy before setup)
    ctx=await br.new_context(); await setup(ctx); p=await ctx.new_page(); await register(p,"http://localhost:8767/")
    await p.evaluate("go('settings')"); await p.wait_for_timeout(200)
    check("before setup: no alerts banner or card shown", not await p.is_visible("text=Get Collaviya alerts") and not await p.is_visible("text=Pop-up alerts"))
    await br.close()
asyncio.run(main()); srv.terminate(); srv2.terminate()
print(f"{sum(ok)}/{len(ok)} passed")
