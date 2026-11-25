import asyncio
from playwright.async_api import async_playwright
MOCK=open("build/test/mock_supabase.js").read()
async def main():
  async with async_playwright() as pw:
    br=await pw.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",args=["--no-sandbox"])
    ctx=await br.new_context(viewport={"width":1280,"height":900}); await ctx.route("**/fonts.g*/**",lambda r:r.abort())
    await ctx.route("**/cdn.jsdelivr.net/npm/@supabase/**",lambda r:r.fulfill(status=200,content_type="application/javascript",body=MOCK))
    p=await ctx.new_page(); errs=[]; p.on("pageerror",lambda e:errs.append(str(e)))
    await p.goto("file:///home/claude/brandbay-live/site/index.html#terms"); await p.wait_for_timeout(500)
    print("terms sections:", await p.evaluate("document.querySelectorAll('.legal section').length"))
    await p.screenshot(path="/home/claude/.pgtest/terms.png")
    await p.evaluate("go('privacy')"); print("privacy sections:", await p.evaluate("document.querySelectorAll('.legal section').length"))
    await p.evaluate("go('register')")
    print("signup links:", await p.evaluate("[...document.querySelectorAll('#regForm label a')].map(a=>a.getAttribute('href'))"))
    print("footer links:", await p.evaluate("[...document.querySelectorAll('.foot a')].map(a=>a.textContent)"))
    await p.set_viewport_size({"width":390,"height":900}); await p.evaluate("go('privacy')")
    print("phone sideways scroll:", await p.evaluate("document.documentElement.scrollWidth>innerWidth"))
    await p.screenshot(path="/home/claude/.pgtest/privacy_phone.png")
    print("errors:", errs or "none"); await br.close()
asyncio.run(main())
