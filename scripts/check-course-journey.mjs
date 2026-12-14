// Loopback only. Requires a media-complete SITE_DIR copy. Optionally compare a frozen BEFORE_SITE.
// Run: SITE_DIR=... BEFORE_SITE=... SHOT_DIR=... CHROMIUM_PATH=... node scripts/check-course-journey.mjs
import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import path from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { homePreview } from "./home-preview.mjs";
import { SAVE_KEY, emptyPersist } from "../src/lib/math/save.ts";
import { COURSE_SEAT } from "../src/lib/lesson/course-step.ts";
import { ACTIVITY_KEY } from "../src/lib/activity.ts";
import { VIDEO_MUTE_KEY } from "../src/lib/lesson/videos.ts";
import { CLASS_LOG_KEY } from "../src/lib/lesson/class-log.ts";
const out=path.resolve(process.env.SHOT_DIR||"journey-evidence");
await mkdir(out,{recursive:true});
const results=[];
const browser=await chromium.launch({ executablePath:process.env.CHROMIUM_PATH,
  args:["--disable-gpu","--disable-dev-shm-usage","--no-sandbox"] });
const oldData={clock:{attempts:7,correct:4,lastAt:1722000000000}};
const hash=b=>createHash("sha256").update(b).digest("hex");
const button=(r,n)=>r.getByRole("button",{name:n,exact:true});
const stats=async page=>page.evaluate(key=>Object.values(JSON.parse(localStorage.getItem(key)||"{}"))
  .reduce((a,x)=>[a[0]+x.n,a[1]+x.ok],[0,0]),ACTIVITY_KEY);
const active=b=>b.evaluate(e=>e===e.ownerDocument.activeElement);
const run=async (root,before,width,height)=>{
 const host=await homePreview(root);
 const tag=(before?"before":"after")+"-"+width;
 const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,
   locale:"zh-CN",deviceScaleFactor:1,serviceWorkers:"block",reducedMotion:"no-preference"});
 page.setDefaultTimeout(15000);
 const errors=[], media=[], loaded=new Set();
 page.on("pageerror",e=>errors.push(e.message));
 page.on("response",res=>{if(res.status()>=400)errors.push(res.status()+" "+res.url());});
 page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
 await page.route("**/*",route=>{
   const u=new URL(route.request().url());
   if(["data:","blob:"].includes(u.protocol))return route.continue();
   if(u.origin!==host.base){errors.push("external "+u.origin);return route.abort();}
   if(u.pathname==="/e")return route.fulfill({status:204});
   if(u.pathname.endsWith(".mp4"))media.push(u.pathname);
   if(u.pathname.startsWith("/app/assets/") && /\.(css|js)$/.test(u.pathname))loaded.add(u.pathname);
   return route.continue();
 });
 const stage={tag,viewport:width+"×"+height,errors,decoded:[],checks:[]};
 const mark=t=>{console.log(tag,t);stage.checks.push(t);};
 const snap=async name=>{
   await page.waitForTimeout(240);
   const bytes=await page.screenshot({path:path.join(out,tag+"-"+name+".png"),animations:"disabled"});
   (stage.screens??={})[name]=hash(bytes);
 };
 const app=page.frameLocator("#practice-frame");
 const unit=id=>app.locator('[data-directory-unit="'+id+'"]');
 const point=id=>app.locator('[data-directory-topic="'+id+'"]');
 const modal=app.locator("dialog.lesson-spotlight[open]");
 const lab=modal.locator(".ribbon-lab");
 const quiz=app.locator(".directory-quiz .quiz");
 const fill=quiz.getByLabel("填写答案");
 const submit=async text=>{await fill.fill(text);await fill.press("Enter");};
 const book=async (grade,id)=>{
   await page.goto(host.base+"/?practice=1&view=class&grade="+grade+"&unit="+id);
   await unit(id).locator('.unit-summary[aria-expanded="true"]').waitFor();
 };
 const checkFit=async root=>{
   const issues=await root.evaluate(r=>{
     const doc=r.ownerDocument;
     return {page:Math.max(0,doc.documentElement.scrollWidth-doc.documentElement.clientWidth),
       area:Math.max(0,r.scrollWidth-r.clientWidth),
       targets:[...r.querySelectorAll("button,summary")].filter(b=>b.getClientRects().length &&
         (b.scrollWidth>b.clientWidth+1||b.getBoundingClientRect().height<43.99||b.getBoundingClientRect().width<43.99)).map(b=>b.innerText)};
   });
   assert.ok(issues.page<=1 && issues.area<=1 && !issues.targets.length,JSON.stringify(issues));
 };
 const decode=async () => {
   const v=modal.locator("video");
   const info=await v.evaluate(el=>new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(Error("no video frames")),12000);
     function frame(){
       if(el.videoWidth && el.currentTime>.28 && !el.paused){
         clearTimeout(timeout);resolve([el.currentSrc.split("/").pop(),el.videoWidth,el.videoHeight,el.muted]);
       } else requestAnimationFrame(frame);
     }
     frame();
   }));
   assert.equal(info[3],true);
   stage.decoded.push(info);
 };
 try {
   await page.goto(host.base+"/");
   await page.evaluate(([key,empty,clock,log])=>{
     localStorage.setItem(key,JSON.stringify({...empty,selectedGrade:3,stats:{answered:29,correct:22},xp:44}));
     localStorage.setItem(clock,JSON.stringify(log));
   },[SAVE_KEY,emptyPersist(),CLASS_LOG_KEY,oldData]);
   const promo=page.locator(".hero [data-play-promo]");
   const rect=await promo.boundingBox(); assert.ok(rect.y>=0&&rect.y+rect.height<height);
   await snap("home");await page.locator(".hero .path-link").first().tap();
   await app.locator(".math-units").waitFor();
   await app.locator(".grade-row button").nth(2).tap();
   await app.locator(".term-row button").nth(1).tap();
   await snap("directory");
   const card=unit("pep24-3b-3");
   await card.locator(".unit-summary").tap();
   assert.deepEqual(media,[]);
   await snap("unit");
   if(!before){
     const firstFilm=await card.locator('[data-lesson-film="R3"]').boundingBox();
     assert.ok(firstFilm.y>=0 && firstFilm.y+firstFilm.height<=height-64,"video must be visible after expanding unit");
   }
   const sizes=await Promise.all([...loaded].sort().map(async p=>{
     const b=await readFile(path.join(root,p));return {file:path.basename(p),raw:b.length,gzip:gzipSync(b,{level:9}).length,sha256:hash(b)};
   }));
   stage.directoryScripts={count:sizes.length,gzip:sizes.reduce((a,b)=>a+b.gzip,0),sizes};
   mark("home → 3下 → pep24-3b-3; no mp4 before tap; app js+css gzip "+stage.directoryScripts.gzip);
   await card.locator('[data-lesson-film="R3"]').tap();
   await decode(); await button(modal,"动手走一圈").tap();
   for(const name of ["8 米","上边5米","右边3米"]) await button(lab,name).tap();
   if(!before) {
     await page.reload();
     await app.locator(".course-resume",{hasText:"继续动手"}).tap();
     await lab.locator(".garden .edge.done").first().waitFor();
     assert.equal(await lab.locator(".garden .edge.done").count(),2);
     assert.equal(await modal.locator("video").evaluate(v=>v.paused&&v.muted),true);
     await snap("hands-on");mark("resume perimeter after exactly two edges; no autoplay on return");
   }
   for(const name of ["下边5米","左边3米","说说为什么","两个半圈","20 米"]) await button(lab,name).tap();
   await lab.locator("h3",{hasText:"20 米"}).waitFor();
   await checkFit(lab);await snap("transfer");
   if(before){
     assert.equal(await button(lab,"练一题").count(),0);
     await button(modal,"关闭视频").tap();
     await point("own_g3_035").locator(".directory-practice").tap();
   }else{
     await button(lab,"练一题").tap();
     await modal.waitFor({state:"detached"});
   }
   await fill.waitFor();
   if (!before) assert.ok(await active(app.locator(".directory-quiz")),"focus should stay in the exercise after movie handoff");
   assert.match(await quiz.innerText(), before?/黑板/:/花圃/);
   stage.transferToPracticeActions=before?2:1;
   await submit("23");await quiz.locator(".quiz-feedback.is-bad").waitFor();
   await quiz.evaluate(e=>e.scrollIntoView({block:"center"}));
   await snap("wrong");
   if(before){
     assert.match(await quiz.innerText(),/正确答案[：:]46/);
     assert.equal(await button(quiz,"再试一次").count(),0);
     await page.reload(); await app.locator(".math-units").waitFor();
     assert.match(await app.locator('.term-row [aria-pressed="true"]').innerText(),/上册/);
     await snap("restart");mark("before: answer disclosed; no retry; lower term lost after reload");
   }else{
     await checkFit(quiz);
     assert.doesNotMatch(await quiz.innerText(),/正确答案|46/);
     assert.match(await quiz.innerText(),/沿边走到对角/);
     assert.ok(await active(button(quiz,"再试一次")));
     await page.waitForFunction(k=>Object.values(JSON.parse(localStorage.getItem(k)||"{}")).some(x=>x.n===1),ACTIVITY_KEY);
     assert.deepEqual(await stats(page),[1,0]);
     await page.keyboard.press("Enter");
     await quiz.locator(".course-retry").waitFor();
     assert.ok(await active(fill));assert.equal(await fill.inputValue(),"23");
     await submit("23");await quiz.locator(".quiz-feedback.is-bad").waitFor();
     await button(quiz,"再试一次").tap();await submit("46");
     await quiz.locator(".quiz-feedback.is-ok").waitFor();
     assert.match(await quiz.innerText(),/订正对了/);
     assert.match(await quiz.innerText(),/本次 0\/1/);assert.deepEqual(await stats(page),[1,0]);
     await checkFit(quiz);await snap("fixed");
     await button(quiz,"下一题").tap();
     assert.match(await quiz.innerText(),/菜地/);
     await fill.fill("424242");
     await point("own_g3_035").locator(".directory-practice").tap();
     await point("own_g3_035").locator(".directory-practice").tap();
     assert.equal(await fill.inputValue(),"424242");
     const cursor=await page.evaluate(k=>sessionStorage.getItem(k),COURSE_SEAT);
     assert.doesNotMatch(cursor,/424242|given|draft|answer|prompt/);
     assert.equal(JSON.parse(cursor).step.index,1);
     mark("R3 handoff; keyboard retry; first answer only; unsent input survives collapse, not persisted");
     await page.reload();await app.locator(".course-resume").waitFor();
     assert.match(await app.locator(".course-resume").innerText(),/第 2 题/);
     assert.match(await app.locator('.term-row [aria-pressed="true"]').innerText(),/下册/);
     await checkFit(app.locator(".course-resume")); await snap("restart");
     await app.locator(".course-resume").tap();
     await fill.waitFor();assert.equal(await fill.inputValue(),"");
     await submit("41");await quiz.locator(".quiz-feedback.is-bad").waitFor();
     await page.reload();await app.locator(".course-resume").tap();
     await quiz.locator(".quiz-feedback.is-bad").waitFor();
     assert.match(await quiz.innerText(),/本次 0\/2/);
     assert.doesNotMatch(await quiz.innerText(),/正确答案|82/);
     await button(quiz,"看答案").tap();assert.match(await quiz.innerText(),/正确答案：82/);
     await button(quiz,"再试一次").tap();await submit("82");
     await button(quiz,"下一题").tap();assert.match(await quiz.innerText(),/画框/);
     await submit("24");await button(quiz,"下一题").tap();
     await quiz.locator(".quiz-choices button").nth(3).tap();await button(quiz,"看结果").tap();
     assert.match(await quiz.innerText(),/首答 2\/4/);assert.match(await quiz.innerText(),/订正了 2 道/);
     await page.waitForFunction(k=>Object.values(JSON.parse(localStorage.getItem(k)||"{}")).some(x=>x.n===4),ACTIVITY_KEY);
     assert.deepEqual(await stats(page),[4,2]); await snap("result");
     assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),COURSE_SEAT),null);
     await button(quiz,"完成").tap();
     assert.ok(await active(point("own_g3_035").locator(".directory-practice")));
     mark("same-tab resume after fresh and checked question; 4 attempts, 2 first correct + 2 corrected; finish clears only seat");
     await button(app,"家长 · 学情、打印和设置").tap();
     await app.getByText("愿望与家长设置",{exact:true}).waitFor();
     assert.equal(await app.getByText("题卡打印",{exact:true}).count(),1);
     await snap("family");mark("family opens original report, printing and settings without touching settings");
     await book(5,"pep-5b-2");
     await point("own_g5_035").locator(".directory-practice").tap();
     await quiz.locator(".quiz-choices button").nth(1).tap();
     await quiz.locator(".quiz-feedback.is-bad").waitFor();await checkFit(quiz);
     assert.equal(await quiz.locator(".quiz-choices .is-right").count(),0);
     assert.match(await quiz.innerText(),/余数/);await snap("choice");
     await button(quiz,"再试一次").tap();await quiz.locator(".quiz-choices button").first().tap();
     assert.match(await quiz.innerText(),/订正对了/);
     await book(3,"pep24-3a-8");
     assert.equal(await app.locator(".course-resume").count(),0);
     await app.locator('[data-lesson-film="V6"]').tap();await decode();
     await modal.locator(".film-choices summary").tap();
     await button(modal,"认识几分之几").tap();
     await fill.waitFor();assert.match(await quiz.innerText(),/平均分成 8 份/);
     mark("choice error no green answer; 2012 fallback intact; V6 shared film to exact second point");
     await page.emulateMedia({reducedMotion:"reduce"});
     await book(6,"pep24-6a-2");await page.reload();await unit("pep24-6a-2").locator('.unit-summary[aria-expanded="true"]').waitFor();
     await app.locator('[data-lesson-film="R6"]').press("Enter");
     const v=modal.locator("video");await v.waitFor();
     assert.ok(await v.evaluate(v=>v.muted&&v.paused));
     await button(modal,"下一步").press("Enter");
     await v.evaluate(v=>new Promise((resolve,reject)=>{
       const timer=setTimeout(()=>reject(Error("step frame")),12000);
       function f(){if(v.paused && !v.seeking && v.currentTime>0 && v.readyState>=2){clearTimeout(timer);resolve();} else requestAnimationFrame(f);} f();
     }));
     await button(modal,"打开声音").tap();await button(modal,"静音").tap();
     await page.waitForFunction(k=>localStorage.getItem(k)==="1",VIDEO_MUTE_KEY);
     await snap("step");await page.keyboard.press("Escape");await modal.waitFor({state:"detached"});
     await point("own_g6_001").locator(".directory-practice").tap();await submit("9/50");
     await quiz.locator(".quiz-feedback.is-bad").waitFor();
     assert.match(await quiz.innerText(),/每一小份/);
     assert.doesNotMatch(await quiz.innerText(),/9\/2/);
     await button(quiz,"再试一次").tap();await submit("45/10");
     await quiz.locator(".quiz-feedback.is-ok").waitFor();
     assert.match(await quiz.innerText(),/订正对了/);
     await page.reload();await app.locator(".course-resume").tap();
     await quiz.locator(".quiz-feedback.is-ok").waitFor();assert.match(await quiz.innerText(),/订正对了/);
     await button(quiz,"下一题").tap();await submit("4/3");await quiz.locator(".quiz-feedback.is-ok").waitFor();
     assert.match(await quiz.innerText(),/本次 1\/2/);
     await checkFit(quiz);mark("deep-link reload, reduced-motion paused frame step, mute, Escape, 45/10 equivalent and next 4/3");
     await page.goto(host.base+"/?practice=1&grade=6&view=class&unit=pep24-3b-3");
     await app.locator(".math-units").waitFor();assert.equal(await app.locator("[data-directory-unit] .unit-summary[aria-expanded=true]").count(),0);
     await page.goto(host.base+"/?practice=1&view=labs&grade=6");await app.locator(".field-hub").waitFor();
     assert.equal(await app.locator(".course-resume").count(),0);
     const legacy=await page.evaluate(([s,l])=>[JSON.parse(localStorage.getItem(s)),JSON.parse(localStorage.getItem(l))],[SAVE_KEY,CLASS_LOG_KEY]);
     assert.deepEqual(legacy[1],oldData);assert.equal(legacy[0].xp,44);assert.deepEqual(legacy[0].stats,{answered:29,correct:22});
     await page.addInitScript(()=>Object.defineProperty(window,"sessionStorage",{get:()=>{throw new DOMException("test","SecurityError");}}));
     await book(3,"pep24-3b-3");
     await point("own_g3_035").locator(".directory-practice").tap();
     await submit("23");await button(quiz,"再试一次").tap();await submit("46");
     await quiz.locator(".quiz-feedback.is-ok").waitFor();
     mark("invalid cross-grade unit ignored, labs separated, old save and log unchanged, sessionStorage denied still works");
   }
   assert.deepEqual(errors,[]);
   results.push(stage);
   await writeFile(path.join(out,"journey.json"),JSON.stringify({browser:browser.version(),results},null,2));
 }catch(error){
   console.error(tag,errors,error.message);
   await snap("failure");
   throw error;
 } finally {await page.close();await host.close();}
};
try{
  for(const [w,h] of [[360,800],[390,844]]){
    if(process.env.BEFORE_SITE)await run(path.resolve(process.env.BEFORE_SITE),true,w,h);
    await run(path.resolve(process.env.SITE_DIR||"site/www.yanghat.cn"),false,w,h);
  }
}finally{await browser.close();}
console.log("PASS journey",results.length);
