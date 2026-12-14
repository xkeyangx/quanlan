// Build the public site first. Run with Node 24 and CHROMIUM_PATH if needed.
// Set SITE_DIR to a private, local copy including the 18 existing films plus four new lessons and all posters.
// Uses only a blank local browser context, fake local records and a loopback server.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { homePreview } from "./home-preview.mjs";
import { PEP_MATH, resolveUnits } from "../src/lib/lesson/curriculum.ts";
import { topicsByUnit } from "../src/lib/lesson/taxonomy.ts";
import { hasTopicQuestions } from "../src/lib/lesson/taxonomy-questions.ts";
import { LESSON_VIDEOS, VIDEO_MUTE_KEY, videoForTopic, videosForTopics } from "../src/lib/lesson/videos.ts";
import { SAVE_KEY, emptyPersist } from "../src/lib/math/save.ts";

const out = process.env.SHOT_DIR;
const root = path.resolve(process.env.SITE_DIR || "site/www.yanghat.cn");
if (out) await mkdir(out, {recursive:true});
const files = ["intro-9eea864d.mp4", ...LESSON_VIDEOS.map(v => v.file)];
const media = process.env.WITH_MEDIA === "1";
if (media) {
  const integrity = JSON.parse(await readFile("scripts/film-integrity.json", "utf8"));
  for (const name of files.flatMap(f => [f, f.replace(".mp4", ".jpg")])) {
    const data = await readFile(path.join(root,"app/videos",name));
    assert.equal(createHash("sha256").update(data).digest("hex"), integrity[name], name);
  }
  console.log("PASS media SHA256", files.length * 2);
}
const server = await homePreview(root);
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try {
 for (const [width,height] of [[360,800],[390,844]]) {
  const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:"block",locale:"zh-CN"});
  page.setDefaultTimeout(20000);
  const errors = [], requests = [], played = new Set();
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (["data:","blob:"].includes(url.protocol)) return route.continue();
    if (url.origin !== server.base) { errors.push("external " + url.origin); return route.abort(); }
    if (url.pathname === "/e") return route.fulfill({status:204});
    if (url.pathname.endsWith(".mp4")) requests.push(url.pathname.split("/").pop());
    return route.continue();
  });
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", msg => { if (msg.type()==="error") errors.push(msg.text()); });
  page.on("response", r => { if (r.status()>=400) errors.push(r.url() + ": " + r.status()); });
  const shot = async name => { if (out) await page.screenshot({path:path.join(out,width+"-"+name+".png")}); };
  const app = page.frameLocator("#practice-frame");
  const checkWidth = async () => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.ok(await app.locator("html").evaluate(d => d.scrollWidth <= d.clientWidth + 1));
  };
  const start = async (query="view=class&grade=3") => {
    await page.goto(server.base+"/?practice=1&"+query);
    await app.locator(".classroom, .lesson-head").first().waitFor();
  };
  const grade = n => app.locator(".grade-row button").nth(n-1).click();
  const term = t => app.locator(".term-row button").nth(t==="上"?0:1).click();
  const unit = id => app.locator('[data-directory-unit="'+id+'"]');
  const filter = app.locator(".directory-tools button");
  const verifyPlayback = async (video, name) => {
    await video.evaluate(v => new Promise((resolve,reject) => {
      const timer = setTimeout(() => reject(Error("decode timeout: " + v.readyState + "/" + v.error?.code)), 16000);
      const wait = () => {
        if (!v.paused && v.currentTime > .3 && v.videoWidth && v.videoHeight) {
          clearTimeout(timer); resolve();
        } else requestAnimationFrame(wait);
      };
      wait();
    }));
    const metrics = await video.evaluate(v => [v.currentSrc.split("/").pop(), v.videoWidth, v.videoHeight, Number(v.duration.toFixed(2))]);
    assert.equal(metrics[0],name);
    assert.ok(requests.includes(name));
    console.log(width,"decoded",metrics.join(" "));
    played.add(name);
  };
  const dialog = app.locator(".lesson-spotlight[open]");
  const watch = async (id, screenshot) => {
    const btn = app.locator('[data-lesson-film="'+id+'"]');
    await btn.click();
    const file = LESSON_VIDEOS.find(f => f.id===id).file;
    await verifyPlayback(dialog.locator("video"),file);
    if (screenshot) await shot(screenshot);
    await dialog.getByRole("button",{name:"关闭视频"}).click();
    await dialog.waitFor({state:"detached"});
  };
  try {
    await page.goto(server.base+"/", {waitUntil:"networkidle"});
    const hero = page.locator(".hero [data-play-promo]");
    const position = await hero.boundingBox();
    assert.ok(position.y>=0 && position.y+position.height<=height);
    assert.equal(await page.locator("video").count(),1);
    assert.deepEqual(requests,[]);
    await shot("home");
    if (media) {
      await hero.click();
      await verifyPlayback(page.locator("#promo-film"),files[0]);
      await shot("intro");
      await page.locator("#promo-toggle").click();
      await page.locator("#promo-mute").click();
      await page.waitForFunction(key => localStorage.getItem(key)==="0",VIDEO_MUTE_KEY);
      await page.reload({waitUntil:"networkidle"});
      assert.equal(await page.locator("#promo-film").evaluate(v=>v.muted),false);
    }
    const save = {...emptyPersist(), stats:{answered:29,correct:22}, xp:44};
    const log = {clock:{attempts:7,correct:4,lastAt:1722000000000}};
    await page.evaluate(([key,save,log]) => {
      localStorage.setItem(key,JSON.stringify(save));
      localStorage.setItem("kaiqiao-class-log",JSON.stringify(log));
    },[SAVE_KEY,save,log]);
    await start();
    await app.locator(".math-units").waitFor();
    await shot("directory");
    assert.match(await app.locator(".class-log").innerText(),/4\/7/);
    assert.equal(await app.locator(".field-hub, #promo-film").count(),0);
    let totalUnits=0, totalTopics=0, noFilm=0;
    const filmIds = new Set();
    for (let g=1;g<=6;g++) {
      await grade(g);
      for (const t of ["上","下"]) {
        await term(t);
        const before = requests.length;
        const units = resolveUnits(PEP_MATH,g,t).units;
        const expected = videosForTopics(units.flatMap(u=>topicsByUnit(u.id).map(t=>t.id))).map(v=>v.id).sort();
        await unit(units[0].id).waitFor();
        assert.equal(await app.locator("[data-directory-unit]").count(),units.length);
        assert.equal(await filter.count(),expected.length?1:0);
        const termButton = app.locator('.term-row button[aria-pressed="true"]');
        assert.equal(await termButton.locator("small").count(),expected.length?1:0);
        if (expected.length) assert.ok((await termButton.innerText()).includes(expected.length+" 条讲解"));
        for (const u of units) {
          totalUnits++;
          const card = unit(u.id);
          const ts = topicsByUnit(u.id);
          assert.equal(await card.locator(".unit-summary").count(),ts.length?1:0);
          if (!ts.length) {
            assert.ok(await card.locator(".class-open,.class-practice").count()>0, u.id);
            continue;
          }
          await card.locator(".unit-summary").click();
          const data = await card.locator("[data-directory-topic]").evaluateAll(rows=>rows.map(r=>({
            id:r.dataset.directoryTopic,practices:r.querySelectorAll(".directory-practice").length,
            films:[...r.closest(".directory-group").querySelectorAll(".watch-now")].map(b=>b.dataset.lessonFilm),
          })));
          assert.deepEqual(data.map(r=>r.id).sort(),ts.map(t=>t.id).sort());
          for(const row of data) {
            totalTopics++;
            assert.equal(row.practices,Number(hasTopicQuestions(row.id)),row.id);
            const video = videoForTopic(row.id);
            assert.deepEqual(row.films,video?[video.id]:[],row.id);
            if (!video) { noFilm++; assert.equal(row.practices,1,row.id); }
          }
          await checkWidth();
        }
        assert.equal(requests.length,before,"目录展开不能下载 MP4");
        if (expected.length) {
          await filter.click();
          const visible = await app.locator(".math-units .watch-now").evaluateAll(bs=>bs.map(b=>b.dataset.lessonFilm).sort());
          assert.deepEqual(visible,expected);
          assert.equal(await app.locator(".directory-group:not(:has(.watch-now))").count(),0);
          assert.equal(requests.length,before);
          if (g===3 && t==="上") {
            assert.ok(!(await app.locator('[data-lesson-film="H4"]').isVisible()));
            await shot("videos");
          }
          for (const id of visible) {
            filmIds.add(id);
            if (media && !played.has(LESSON_VIDEOS.find(f=>f.id===id).file)) await watch(id,id==="V6"?"fraction":undefined);
          }
          if (media && g===3 && t==="上") {
            await app.locator(".more-films summary").click();
            await watch("H4");
          }
          await filter.click();
        }
        console.log(width,g+t,units.length,expected.join(",") || "practice only");
      }
    }
    console.log("PASS directory", {width,totalUnits,totalTopics,noFilm,primary:[...filmIds]});
    await term("上");
    const fraction = unit("pep24-6a-2");
    await fraction.locator(".unit-summary").click();
    assert.equal(await fraction.locator("[data-lesson-film]").count(),1);
    assert.equal(await fraction.locator("[data-lesson-film]").getAttribute("data-lesson-film"),"R6");
    const other = fraction.locator('[data-directory-topic="own_g6_002"]');
    assert.equal(await other.locator("..").locator("[data-lesson-film]").count(),0);
    assert.equal(await other.locator(".directory-practice").count(),1);
    const practice = fraction.locator('[data-directory-topic="own_g6_001"]');
    await fraction.evaluate(el => el.scrollIntoView({block:"center"}));
    await shot("mixed-practice");
    await practice.locator(".directory-practice").click();
    const quiz = practice.locator(".quiz");
    await quiz.getByLabel("填写答案").fill("9999");
    await quiz.getByRole("button",{name:"提交"}).click();
    await quiz.locator(".quiz-feedback.is-bad").waitFor();
    assert.doesNotMatch(await quiz.innerText(), /9\/2/);
    await quiz.getByRole("button",{name:"看答案",exact:true}).click();
    assert.match(await quiz.innerText(),/9\/2/);
    await quiz.evaluate(el => el.scrollIntoView({block:"center"}));
    await checkWidth();
    await shot("wrong");
    await quiz.getByRole("button",{name:"下一题"}).click();
    await quiz.getByLabel("填写答案").fill("4/3");
    await practice.getByRole("button",{name:"收起练习：分数乘整数"}).click();
    await quiz.waitFor({state:"hidden"});
    await practice.locator(".directory-practice").click();
    await quiz.waitFor();
    assert.equal(await quiz.getByLabel("填写答案").inputValue(),"4/3");
    assert.match(await quiz.innerText(),/第 2\/4 题/);
    await quiz.getByRole("button",{name:"提交"}).click();
    await quiz.locator(".quiz-feedback.is-ok").waitFor();
    assert.match(await quiz.innerText(),/第 2\/4 题/);
    await shot("continued");
    const collapse = practice.getByRole("button",{name:"收起练习：分数乘整数"});
    await collapse.click();
    await practice.locator(".quiz").waitFor({state:"hidden"});
    await practice.locator(".directory-practice").evaluate(b=>{ if (b!==b.ownerDocument.activeElement) throw Error("practice focus not restored"); });
    await practice.locator(".directory-practice").click();
    await quiz.locator(".quiz-feedback.is-ok").waitFor();
    assert.match(await quiz.innerText(),/本次 1\/2/);
    await other.locator(".directory-practice").click();
    await other.locator(".quiz .quiz-prompt").waitFor();
    assert.match(await other.locator(".quiz").innerText(), /分数乘分数/);
    await grade(2);
    assert.equal(await app.locator(".directory-quiz").count(),0);
    await app.locator(".book-options summary").click();
    await app.locator(".class-edition select").selectOption("bsd-math");
    assert.equal(await app.locator(".math-units").count(),0);
    await app.locator(".class-edition select").selectOption("pep-math-2012");
    await filter.click();
    await app.locator('[data-lesson-film="V8"]').waitFor();
    if (media) await watch("V8");
    await start("lesson=fraction-mul&grade=6&unit=pep24-6a-2");
    await app.locator(".lesson-head h1").waitFor();
    assert.match(await app.locator(".lesson-head h1").innerText(),/分数乘法/);
    await checkWidth();
    await app.getByRole("button",{name:"返回课程目录"}).click();
    await unit("pep24-6a-2").waitFor();
    await start("view=labs&grade=3");
    await app.locator(".field-hub").waitFor();
    assert.equal(await app.locator(".math-units, #promo-film").count(),0);
    await checkWidth();
    await shot("science");
    for (const lab of LESSON_VIDEOS.filter(f=>f.lab)) {
      await app.locator('[data-lab="'+lab.lab+'"]').click();
      await app.locator('[data-lesson-film="'+lab.id+'"]').waitFor();
      if (media) await watch(lab.id);
      await start("view=labs&grade=3");
    }
    await start();
    if (media) {
      await filter.click();
      await app.locator('[data-lesson-film="V6"]').click();
      await dialog.getByRole("button",{name:"静音",exact:true}).click();
      await page.waitForFunction(key=>localStorage.getItem(key)==="1",VIDEO_MUTE_KEY);
      await page.reload();
      await filter.click();
      await app.locator('[data-lesson-film="V6"]').click();
      assert.equal(await dialog.locator("video").evaluate(v=>v.muted),true);
      await dialog.getByRole("button",{name:"关闭视频"}).click();
      assert.deepEqual([...played].sort(),[...files].sort());
    } else await page.reload();
    await app.locator(".class-log").waitFor();
    const persisted = await page.evaluate(key=>[JSON.parse(localStorage.getItem(key)),JSON.parse(localStorage.getItem("kaiqiao-class-log"))],SAVE_KEY);
    assert.deepEqual(persisted[1],log);
    assert.deepEqual(persisted[0].stats,save.stats);
    assert.equal(persisted[0].xp,save.xp);
    assert.match(await app.locator(".class-log").innerText(),/4\/7/);
    assert.deepEqual(errors,[]);
    console.log("PASS",width,height,"12 books, original edition, unknown edition, labs, deep link, wrong → next correct, records, decoded:",played.size,"errors",errors.length);
  } catch(e) {
    console.log("FAIL",width,errors);
    await shot("failure");
    throw e;
  } finally { await page.close(); }
 }
} finally { await browser.close(); await server.close(); }

