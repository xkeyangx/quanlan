// 验证已装配候选媒体的本地副本；不使用真实用户会话或线上服务。
import assert from "node:assert/strict";
import path from "node:path";
import { readFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { chromium } from "playwright";
import { homePreview } from "./home-preview.mjs";
import { emptyPersist, SAVE_KEY } from "../src/lib/math/save.ts";
import { CLASS_LOG_KEY } from "../src/lib/lesson/class-log.ts";
import { VIDEO_MUTE_KEY } from "../src/lib/lesson/videos.ts";

const site = path.resolve(process.env.SITE_DIR || "site/www.yanghat.cn");
const out = process.env.SHOT_DIR;
if (out) await mkdir(out, {recursive:true});
const integrity = JSON.parse(await readFile("scripts/film-integrity.json","utf8"));
for (const [name,sha] of Object.entries(integrity)) {
  const data = await readFile(path.join(site,"app/videos",name));
  assert.equal(createHash("sha256").update(data).digest("hex"),sha,name);
}
assert.equal(Object.keys(integrity).length,52);
console.log("52/52 media SHA-256 matched");
const host=await homePreview(site);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
try {
 for (const [width,height] of [[360,800],[390,844]]) {
  const page=await browser.newPage({viewport:{width,height},locale:"zh-CN",hasTouch:true,isMobile:true,serviceWorkers:"block"});
  page.setDefaultTimeout(20000);
  const errors=[],videos=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  page.on("response",r=>{if(r.status()>=400)errors.push(r.url()+":"+r.status());});
  await page.route("**/*",r=>{
    const u=new URL(r.request().url());
    if (["data:","blob:"].includes(u.protocol)) return r.continue();
    if (u.origin!==host.base) {errors.push("external "+u.origin); return r.abort();}
    if (u.pathname==="/e") return r.fulfill({status:204});
    if (u.pathname.endsWith(".mp4")) videos.push(u.pathname);
    return r.continue();
  });
  await page.addInitScript(()=>{
    // 不替代音频输出，只计数真实的振荡器创建。
    const create=AudioContext.prototype.createOscillator;
    window.oscCalls=0;
    AudioContext.prototype.createOscillator=function(...args){window.oscCalls++;return create.apply(this,args);};
  });
  const app=page.frameLocator("#practice-frame");
  const shot=async name=>{if(out){await page.waitForTimeout(400);await page.screenshot({path:path.join(out,width+"-"+name+".png")});}};
  const click=(parent,name)=>parent.getByRole("button",{name,exact:true}).click();
  const modal=app.locator("dialog.lesson-spotlight[open]");
  const lab=modal.locator(".ribbon-lab");
  const video=modal.locator("video");
  const oldData=()=>page.evaluate(([save,log])=>[localStorage.getItem(save),localStorage.getItem(log)],[SAVE_KEY,CLASS_LOG_KEY]);
  const nodeCount=()=>app.locator("body").evaluate(b=>b.ownerDocument.defaultView.oscCalls);
  const fit=async region=>{
    await page.waitForTimeout(80);
    const dimensions=await region.evaluate(el=>{
      const doc=el.ownerDocument;
      const results={doc:doc.documentElement.scrollWidth-doc.documentElement.clientWidth,region:el.scrollWidth-el.clientWidth,
        clipped:[...el.querySelectorAll("button")].filter(b=>b.getClientRects().length && (b.scrollWidth>b.clientWidth+1||b.getBoundingClientRect().height<44)).map(b=>b.innerText)};
      return results;
    });
    assert.ok(dimensions.doc<=1 && dimensions.region<=1,JSON.stringify(dimensions));
    assert.deepEqual(dimensions.clipped,[]);
  };
  try {
    for(const [grade,term,unitId,activity,guess,steps,explain,transfer,finalText] of [
      [3,1,"pep24-3b-3","动手走一圈","8 米",["上边5米","右边3米","下边5米","左边3米"],["说说为什么","只有两条边","两个半圈"],["10 米","21 米","20 米"],"一圈正好 20 米"],
      [4,0,"pep24-4a-1","动手分级","3 次",["个位 0","十位 4","百位 0","千位 0"],["为什么只读一次？","千位","个位"],["六十五万七","六十五万零零零七","六十五万零七"],"65 万和 7"],
      [5,1,"pep-5b-2","动手排一排","能",["每行 4 个"],["看看因数和倍数","4 是 12 的倍数","4 是 12 的因数"],["6 是 18 的倍数","18 是 6 的因数","18 是 6 的倍数"],"6 × 3 = 18"],
    ]) {
      const id="R"+grade;
      await page.goto(host.base+"/?practice=1&view=class&grade="+grade,{waitUntil:"networkidle"});
      const card=app.locator('[data-directory-unit="'+unitId+'"]');
      const open = async () => {
        await app.locator(".term-row button").nth(term).click();
        await card.locator(".unit-summary").click();
        await card.locator('[data-lesson-film="'+id+'"]').click();
        await video.waitFor();
      };
      const act=async label=>{await click(lab,label); await fit(lab);};
      const tryWrong=async label=>{await act(label);assert.equal(await lab.locator(".ribbon-retry").count(),1);};
      await open();
      const savedBefore=await oldData();
      await video.evaluate(v=>new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(Error("decode timeout")),16000);
        const frame=()=>{if(v.currentTime>.5&&!v.paused&&v.videoWidth){clearTimeout(timeout);resolve();}else requestAnimationFrame(frame);};
        frame();
      }));
      assert.deepEqual(await video.evaluate(v=>[v.videoWidth,v.videoHeight,v.duration,v.muted,v.controls]),[1080,1920,26,true,false]);
      await shot(id+"-play");
      await click(modal,"想一想");
      await video.evaluate(v=>new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error("seek timeout")),16000);
        const check=()=>{if(v.paused&&!v.seeking&&Math.floor(v.currentTime*30)===590){clearTimeout(timer);resolve();}else requestAnimationFrame(check);};check();
      }));
      await shot(id+"-think");
      await click(modal,activity);
      await lab.waitFor();
      await fit(lab);
      const n=await nodeCount();
      await act(guess);
      await tryWrong(grade===5?"每行 5 个":steps[1]);
      await shot(id+"-retry");
      for(const [i,label] of steps.entries()) {
        await act(label);
        assert.equal(await lab.locator(".ribbon-retry").count(),0);
        if(i===1 || grade===5)await shot(id+"-gesture");
      }
      await act(explain[0]);
      await tryWrong(explain[1]);
      await act(explain[2]);
      await shot(id+"-transfer");
      await tryWrong(transfer[0]);
      await tryWrong(transfer[1]);
      await act(transfer[2]);
      assert.ok((await lab.innerText()).includes(finalText));
      assert.equal(await nodeCount(),n);
      assert.deepEqual(await oldData(),savedBefore);
      await shot(id+"-done");
      await act("再试一遍");
      await act("打开声音");
      await act(guess);
      assert.equal(await nodeCount(),n+1);
      await act("静音");
      await act(steps[0]);
      assert.equal(await nodeCount(),n+1);
      await click(modal,"关闭视频");
      await page.reload({waitUntil:"networkidle"});
      await open();
      assert.ok(await video.evaluate(v=>v.muted));
      await click(modal,activity);
      assert.equal(await lab.getAttribute("data-phase"),"1");
      assert.ok((await lab.innerText()).includes(grade===3?"走了 5 米":grade===4?"已点亮 1 位":"正好 3 行"));
      await act("重新开始");
      await click(lab,"回看动画");
      await video.waitFor();
      await click(modal,"关闭视频");
      assert.deepEqual(await oldData(),savedBefore);
      assert.deepEqual(errors,[]);
      console.log("PASS",width,height,id,unitId,"1080x1920 26s; f590; wrong -> correct; transfer; muted 0, unmuted 1; reload; saved records unchanged; console 0");
    }
    videos.length=0;
    await page.goto(host.base+"/");
    await page.evaluate(([key,record,log])=>{
      localStorage.setItem(key,JSON.stringify(record));
      localStorage.setItem(log,JSON.stringify({clock:{attempts:7,correct:4,lastAt:1722000000000}}));
    },[SAVE_KEY,{...emptyPersist(),selectedGrade:6,xp:44,stats:{answered:29,correct:22}},CLASS_LOG_KEY]);
    await page.goto(host.base+"/?practice=1&view=class&grade=6",{waitUntil:"networkidle"});
    const unit=app.locator('[data-directory-unit="pep24-6a-2"]');
    await unit.locator(".unit-summary").click();
    await unit.evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
    await shot("entry");
    assert.equal(await unit.locator("[data-lesson-film]").count(),1);
    assert.equal(await unit.locator(".directory-practice").count(),6);
    assert.deepEqual(videos,[]);
    const saved=await oldData();
    await unit.locator('[data-lesson-film="R6"]').click();
    await video.evaluate(v=>new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error("decode timeout")),16000);
      const frame=()=>{if(v.currentTime>.5 && !v.paused && v.videoWidth){clearTimeout(timeout);resolve();}else requestAnimationFrame(frame);};
      frame();
    }));
    assert.deepEqual(await video.evaluate(v=>[v.videoWidth,v.videoHeight,v.duration,v.muted]),[1080,1920,26,true]);
    assert.equal(await video.evaluate(v=>v.controls),false);
    const transport = modal.locator(".ribbon-transport");
    assert.ok((await transport.boundingBox()).y >= (await video.boundingBox()).y + (await video.boundingBox()).height - 1);
    await shot("film");
    await click(transport,"暂停");
    await transport.getByLabel("播放位置（秒）").fill("5.5");
    assert.ok(Math.abs(await video.evaluate(v=>v.currentTime)-5.5)<.1);
    await click(transport,"播放");
    await click(modal,"想一想");
    await video.evaluate(v=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error("seek timeout")),16000);
      const check=()=>{if(v.paused&&!v.seeking&&Math.floor(v.currentTime*30)===607){clearTimeout(timer);resolve();}else requestAnimationFrame(check);};check();
    }));
    await shot("cue607");
    const before=await nodeCount();
    await click(modal,"动手接彩带");
    await lab.waitFor();
    await fit(lab);
    assert.equal(await video.evaluate(v=>v.paused&&v.muted),true);
    await shot("guess");
    await click(lab,"不够 1 米");
    for(const i of [1,2,3]){
      await click(lab,"接上第 "+i+" 段");
      assert.match(await lab.innerText(),new RegExp("接好 "+i+" 段"));
      await fit(lab);
      if(i===2)await shot("connect");
    }
    assert.match(await lab.innerText(),/多 1 格/);
    await shot("six");
    await click(lab,"为什么是五分之六？");
    await click(lab,"格子的总数");
    assert.match(await lab.innerText(),/总数从 2 格变成了 6 格/);
    await shot("explain");
    await click(lab,"每格的长度");
    await click(lab,"二十一分之六升");
    assert.match(await lab.innerText(),/分母不用乘 3/);
    await fit(lab);
    await shot("wrong");
    await click(lab,"七分之五升");
    assert.match(await lab.innerText(),/不是 2 加 3/);
    await click(lab,"七分之六升");
    await fit(lab);
    assert.match(await lab.innerText(),/正好 6 格/);
    await shot("transfer");
    assert.equal(await nodeCount(),before);
    assert.deepEqual(await oldData(),saved);
    await click(lab,"再试一遍");
    await click(lab,"打开声音");
    await click(lab,"够 1 米");
    assert.equal(await nodeCount(),before+1);
    await click(lab,"静音");
    await click(lab,"接上第 1 段");
    assert.equal(await nodeCount(),before+1);
    assert.equal(await video.evaluate(v=>v.muted),true);
    await click(lab,"回看动画");
    await video.waitFor();
    await click(modal,"关闭视频");
    await page.reload({waitUntil:"networkidle"});
    await unit.locator(".unit-summary").click();
    await unit.locator('[data-lesson-film="R6"]').click();
    assert.equal(await video.evaluate(v=>v.muted),true);
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),VIDEO_MUTE_KEY),"1");
    await click(modal,"动手接彩带");
    assert.match(await lab.innerText(),/接好 1 段/);
    await click(lab,"重新开始");
    await click(modal,"关闭视频");
    assert.deepEqual(await oldData(),saved);
    const deep=host.base+"/?practice=1&lesson=fraction-mul&grade=6&unit=pep24-6a-2";
    await page.goto(deep,{waitUntil:"networkidle"});
    await app.locator(".lesson-head h1").waitFor();
    const topics=app.locator(".lesson-topics");
    assert.equal(await topics.getByRole("button",{name:/看讲解/}).count(),1);
    await topics.getByRole("button",{name:/看讲解/}).click();
    const panel=app.locator(".lesson-video");
    await click(panel,"动手接彩带");
    await fit(panel.locator(".ribbon-lab"));
    await click(panel,"够 1 米");
    await click(panel,"接上第 1 段");
    await click(panel,"重新开始");
    await click(panel,"关闭视频");
    await click(app,"返回课程目录");
    await unit.waitFor();
    assert.deepEqual(await oldData(),saved);
    assert.ok(videos.length && videos.every(x=>x==="/app/videos/r6-cab21a3f.mp4"));
    assert.deepEqual(errors,[]);
    console.log("PASS",width,height,"external playback bar, seek, pause and resume; R6 actual playback 26s/1080x1920; thought f607; 4 steps; wrong answers corrected; muted oscillators +0, unmuted +1; checkpoint reload; original saved record bytes unchanged; deep link + close; console errors 0");
  }catch(e){
    console.log("FAIL",width,errors);
    await shot("failure");
    throw e;
  }finally{await page.close();}
 }
} finally {await browser.close();await host.close();}

