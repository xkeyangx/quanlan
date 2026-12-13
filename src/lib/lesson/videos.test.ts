import assert from "node:assert/strict";
import { it } from "node:test";
import { readFileSync } from "node:fs";
import { EDITIONS, resolveUnits } from "./curriculum.ts";
import { topicById, topicsByUnit } from "./taxonomy.ts";
import { LESSON_VIDEOS, videoForLab, videoForTopic, videosForTopics, videoUrl, videoPoster, cueTime } from "./videos.ts";

it("所有课程、实验、宣传和历史媒体必须有独立校验值，不误挂旧资源", () => {
  const files = JSON.parse(readFileSync(new URL("../../../scripts/film-integrity.json", import.meta.url), "utf8"));
  assert.equal(Object.keys(files).length, 44);
  assert.equal(LESSON_VIDEOS.length, 17);
  assert.equal(new Set(LESSON_VIDEOS.map(v => v.file)).size, 17);
  assert.equal(new Set(LESSON_VIDEOS.map(v => v.id)).size, 17);
  for (const video of LESSON_VIDEOS) {
    assert.ok(video.file.includes(files[video.file].slice(0,8)));
    assert.equal(videoUrl(video), "/app/videos/" + video.file);
    assert.equal(videoPoster(video), videoUrl(video).replace(/mp4$/, "jpg"));
    assert.match(files[video.file.replace(/mp4$/, "jpg")], /^[a-f0-9]{64}$/);
    assert.equal(video.lab !== null, video.topics.length === 0);
    for (const id of video.topics) assert.ok(topicById(id));
  }
  assert.match(files["intro-9eea864d.mp4"], /^9eea864d/);
  for (const f of ["v5-manshijinyi","v6-fenshizhitiao-v2","v7-jingguoshijian","v8-jinweijiashushushi"]) {
    assert.ok(files[f+".mp4"] && files[f+".jpg"]);
    assert.ok(!LESSON_VIDEOS.some(v => v.file === f+".mp4"));
  }
});

it("实验用独立入口，分数两个知识点主片和第二讲法不互相覆盖", () => {
  assert.equal(videoForLab("shape")?.id, "S1");
  assert.equal(videoForLab("privacy")?.id, "S3");
  assert.equal(videoForTopic("unknown"), undefined);
  for (const id of ["own_g3_037", "own_g3_038"]) {
    assert.equal(videoForTopic(id)?.id, "V6");
    assert.deepEqual(videosForTopics([id,id]).map(v=>v.id), ["V6","H4"]);
  }
});

it("两个版本 24 册按原知识点找片，不把 V8 挂到新教材二上", () => {
  const checked = new Set<string>();
  for (const ed of EDITIONS.filter(e => ["pep-math","pep-math-2012"].includes(e.id))) {
    for (const grade of [1,2,3,4,5,6] as const) for (const term of ["上","下"] as const) {
      const topics = resolveUnits(ed,grade,term).units.flatMap(u=>topicsByUnit(u.id)).map(t=>t.id);
      const films = videosForTopics(topics);
      assert.ok(films.every(v=>v.grade === grade && !v.lab));
      assert.equal(new Set(films).size, films.length);
      if (grade === 2 && term === "上") assert.deepEqual(films.map(v=>v.id), ed.id === "pep-math" ? ["H3"] : ["V7","V8","H3"]);
      if (grade === 3 && term === "上") assert.deepEqual(films.map(v=>v.id), ["V6","S4","H4"]);
      checked.add(ed.id+grade+term);
    }
  }
  assert.equal(checked.size,24);
});

it("204 个分步帧双向移动，17 个思考点均落在有效时长内", () => {
  for (const v of LESSON_VIDEOS) {
    const { frames,think,fps } = v.cues;
    assert.equal(frames.length,12);
    assert.equal(Math.floor(cueTime(v,0,"think")*fps),think);
    assert.ok(think >= 0 && think < v.durationSeconds*fps);
    for (const [i,f] of frames.entries()) {
      assert.ok(f > (frames[i-1] ?? -1) && f < v.durationSeconds*fps);
      assert.equal(Math.floor(cueTime(v,f/fps,"back")*fps),frames[Math.max(i-1,0)]);
      assert.equal(Math.floor(cueTime(v,f/fps,"next")*fps),frames[(i+1)%frames.length]);
    }
  }
});
