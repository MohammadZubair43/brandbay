import asyncio
from playwright.async_api import async_playwright
MOCK=open("build/test/mock_supabase.js").read()
async def main():
  async with async_playwright() as pw:
    br=await pw.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",args=["--no-sandbox"])
    ctx=await br.new_context(); await ctx.route("**/fonts.g*/**",lambda r:r.abort())
    await ctx.route("**/cdn.jsdelivr.net/npm/@supabase/**",lambda r:r.fulfill(status=200,content_type="application/javascript",body=MOCK))
    p=await ctx.new_page(); errs=[]; p.on("pageerror",lambda e:errs.append(str(e)))
    await p.goto("file:///home/claude/brandbay-live/site/index.html#register"); await p.wait_for_timeout(400)
    await p.fill("#r-name","A B"); await p.fill("#r-email","a@b.in"); await p.fill("#r-pass","secret1"); await p.fill("#r-company","Co"); await p.check("#r-terms")
    await p.click("form[data-form=register] button[type=submit]"); await p.wait_for_timeout(400)
    for k in ["Instagram","YouTube","X (Twitter)"]:
      await p.evaluate("go('social')"); await p.click(f"[data-act=connect][data-arg='{k}']"); await p.fill("#sc-handle","@x"); await p.click("form[data-form=social] button[type=submit]"); await p.wait_for_timeout(250)
    await p.evaluate("go('planner')")
    types=lambda: p.evaluate("[...document.querySelectorAll('#p-type option')].map(o=>o.textContent).join(', ')")
    print("Instagram:", await types())
    await p.select_option("#p-plat","YouTube"); print("YouTube:", await types())
    await p.select_option("#p-plat","X (Twitter)"); print("X:", await types())
    await p.select_option("#p-plat","YouTube"); await p.select_option("#p-type","Short"); await p.fill("#p-cap","My short"); await p.click("form[data-form=post] button[type=submit]"); await p.wait_for_timeout(300)
    print("saved:", await p.evaluate("S.posts.map(x=>x.platform+' '+x.type)"), "| thumb shown:", await p.evaluate("!!document.querySelector('.thumb.th-Short')"))
    print("errors:", errs or "none"); await br.close()
asyncio.run(main())
