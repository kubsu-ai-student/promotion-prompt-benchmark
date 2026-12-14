// Run with Node and Playwright. Pass a local or deployed URL and a report prefix.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const [url, prefix] = process.argv.slice(2);
const save = (suffix, body) => fs.writeFileSync(path.join(__dirname, prefix + suffix), body);
async function test() {
  const browser = await chromium.launch({channel: "chrome", headless: true});
  const checks = [];
  try {
    for (const width of [1440,390]) {
      const ctx = await browser.newContext({viewport:{width,height:900}, permissions:["clipboard-read","clipboard-write"], reducedMotion:"reduce", acceptDownloads:true});
      const p = await ctx.newPage();
      p.setDefaultTimeout(9000);
      await p.goto(url, {waitUntil:"domcontentloaded"});
      async function load(id) {
        await p.click('[data-case="'+id+'"]');
        await p.click("#load-case");
      }
      async function run(value) {
        await p.click('[data-step="3"]');
        if (value !== null) await p.fill('[name="budget"]',value);
        const limit = await p.inputValue('[name="budget"]');
        await p.click('[data-step="5"]');
        const text = await p.inputValue("#result");
        assert.deepEqual(text.split("\n").filter(x=>x.startsWith("Бюджет:")),limit ? ["Бюджет: "+limit] : []);
        assert(!/\d/.test(text.split("\n").find(x=>x.startsWith("Описание проекта:"))));
        if (limit !== "6 000 ₽ на весь срок") assert(!/6\s*000/.test(text));
        if (value === "3 000 ₽") {
          await p.reload();
          await p.waitForSelector("#result");
          assert.equal(await p.inputValue("#result"),text);
          await p.click("#copy");
          const clipboard = await p.evaluate(()=>navigator.clipboard.readText());
          assert.equal(clipboard.replace(/\r\n/g,"\n"), text);
          const fileEvent = p.waitForEvent("download");
          await p.click("#download");
          const file = await fileEvent;
          assert.equal(fs.readFileSync(await file.path(),"utf8"),text);
          await p.locator("#result").evaluate(el=>el.scrollTop=el.scrollHeight);
          await p.locator(".output").screenshot({path:path.join(__dirname,prefix+"-"+width+".png")});
          save("-3000.txt",text);
          assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
          checks.push({width,restore:true,clipboard:true,txt:true,noOverflow:true});
        }
        checks.push({width,limit});
      }
      await load("N6");
      assert.equal(await p.inputValue('[name="budget"]'),"6 000 ₽ на весь срок");
      for (const limit of [null,"3 000 ₽","4 327 ₽","0 ₽",""]) await run(limit);
      await load("N6");
      assert.equal(await p.inputValue('[name="budget"]'),"6 000 ₽ на весь срок");
      for (const id of ["N7","N8"]) { await load(id); await run("1 245 ₽"); }
      const old = await p.evaluate(()=>DEMOS.N6.originalBrief);
      await p.evaluate(description=>localStorage.setItem("strategy-v4:draft", JSON.stringify({loadedCase:"N6",current:5,fields:{description,budget:"3 000 ₽"}})),old);
      await p.reload();
      await p.waitForSelector("#result");
      assert(!(await p.inputValue("#result")).includes("6 000"));
      checks.push({width,legacyDraft:true});
      await ctx.close();
    }
    save(".json",JSON.stringify({url,date:new Date().toISOString(),browser:browser.version(),checks},null,2));
    console.log("OK", checks.length, url);
  } finally { await browser.close(); }
}
test().catch(error=>{console.error(error);process.exitCode=1;});
