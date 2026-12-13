/** 本地课程媒体。顺序就是同册优先级；标题、课号、思考帧与分步帧取自冻结 03 的活动清单。
 * 不按文件名猜教材册次；课程图谱不变。没有知识点号的导引只出现在相应实验。
 * 哈希见 scripts/film-integrity.json。受控原件在站内 /app/videos/，不进代码仓库。
 * 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）
 */
import type { LabId } from "./exploration-labs.ts";

export const VIDEO_MUTE_KEY = "quanlan:motion-muted:v1";
export interface LessonVideo {
  id: string;
  title: string;
  file: string;
  durationSeconds: number;
  grade: number | null;
  topics: readonly string[];
  lab: LabId | null;
  orientation: "portrait";
  cues: { fps: 30; think: number; frames: readonly number[] };
}

export const LESSON_VIDEOS: readonly LessonVideo[] = [
  { id: "V5", title: "满十进一", grade: 1, topics: ["own_g1_032"], lab: null,
    file: "v5-e89fd068.mp4", durationSeconds: 18, orientation: "portrait",
    cues: { fps: 30, think: 260, frames: [16, 55, 88, 151, 172, 216, 260, 318, 370, 392, 426, 497] } },
  { id: "V6", title: "分数纸条", grade: 3, topics: ["own_g3_037", "own_g3_038"], lab: null,
    file: "v6-d0d9f883.mp4", durationSeconds: 21, orientation: "portrait",
    cues: { fps: 30, think: 520, frames: [22, 73, 113, 158, 201, 248, 306, 374, 460, 520, 558, 584] } },
  { id: "V7", title: "经过时间", grade: 2, topics: ["own_g2_034"], lab: null,
    file: "v7-1763ea69.mp4", durationSeconds: 22, orientation: "portrait",
    cues: { fps: 30, think: 352, frames: [16, 55, 105, 148, 178, 216, 260, 302, 352, 424, 516, 612] } },
  { id: "V8", title: "进位加法竖式", grade: 2, topics: ["own_g2_007"], lab: null,
    file: "v8-6049710f.mp4", durationSeconds: 22, orientation: "portrait",
    cues: { fps: 30, think: 319, frames: [16, 55, 88, 130, 168, 205, 255, 319, 403, 467, 530, 618] } },
  { id: "N1", title: "小数乘小数", grade: 5, topics: ["own_g5_002"], lab: null,
    file: "n1-cd550264.mp4", durationSeconds: 22, orientation: "portrait",
    cues: { fps: 30, think: 371, frames: [24, 78, 122, 148, 215, 249, 304, 380, 460, 484, 531, 598] } },
  { id: "N2", title: "27 加 5，先凑整十", grade: 1, topics: ["own_g1_058"], lab: null,
    file: "n2-a6b0d559.mp4", durationSeconds: 22, orientation: "portrait",
    cues: { fps: 30, think: 319, frames: [16, 55, 96, 134, 159, 203, 254, 319, 414, 463, 529, 628] } },
  { id: "N3", title: "三角形的面积", grade: 5, topics: ["own_g5_024"], lab: null,
    file: "n3-9932c4b2.mp4", durationSeconds: 24, orientation: "portrait",
    cues: { fps: 30, think: 421, frames: [24, 76, 126, 189, 252, 298, 367, 458, 513, 568, 613, 680] } },
  { id: "N4", title: "一层层叠出圆柱的体积", grade: 6, topics: ["own_g6_049"], lab: null,
    file: "n4-583f7475.mp4", durationSeconds: 25, orientation: "portrait",
    cues: { fps: 30, think: 432, frames: [21, 95, 159, 227, 299, 369, 445, 525, 562, 583, 674, 718] } },
  { id: "S2", title: "三角形的三个角", grade: 4, topics: ["own_g4_063"], lab: null,
    file: "s2-b9f34692.mp4", durationSeconds: 22, orientation: "portrait",
    cues: { fps: 30, think: 384, frames: [19, 69, 98, 138, 190, 248, 319, 393, 431, 479, 567, 619] } },
  { id: "S4", title: "一块小饼和分数条", grade: 3, topics: ["own_g3_039"], lab: null,
    file: "s4-64ac1dde.mp4", durationSeconds: 21, orientation: "portrait",
    cues: { fps: 30, think: 474, frames: [23, 86, 126, 157, 186, 232, 271, 351, 414, 474, 515, 589] } },
  { id: "H1", title: "破十法", grade: 1, topics: ["own_g1_042"], lab: null,
    file: "h1-d722a5ec.mp4", durationSeconds: 22, orientation: "portrait",
    cues: { fps: 30, think: 390, frames: [16, 55, 88, 124, 173, 225, 313, 390, 441, 482, 542, 616] } },
  { id: "H2", title: "凑十法", grade: 1, topics: ["own_g1_033"], lab: null,
    file: "h2-4e696707.mp4", durationSeconds: 22, orientation: "portrait",
    cues: { fps: 30, think: 401, frames: [16, 55, 86, 116, 168, 225, 309, 401, 447, 483, 533, 602] } },
  { id: "H3", title: "乘法的含义", grade: 2, topics: ["own_g2_017"], lab: null,
    file: "h3-e5263f5d.mp4", durationSeconds: 26, orientation: "portrait",
    cues: { fps: 30, think: 586, frames: [16, 55, 105, 164, 238, 304, 386, 460, 529, 586, 657, 725] } },
  { id: "H4", title: "分数 · 纸条一样长吗？", grade: 3, topics: ["own_g3_037", "own_g3_038"], lab: null,
    file: "h4-1ca6d3c6.mp4", durationSeconds: 21, orientation: "portrait",
    cues: { fps: 30, think: 516, frames: [23, 82, 136, 166, 208, 274, 360, 418, 472, 516, 555, 599] } },
  { id: "H5", title: "鸡兔同笼", grade: 4, topics: ["own_g4_077"], lab: null,
    file: "h5-edc399c9.mp4", durationSeconds: 30, orientation: "portrait",
    cues: { fps: 30, think: 523, frames: [27, 96, 161, 229, 289, 342, 395, 460, 540, 621, 718, 818] } },
  { id: "S1", title: "图形小教练", grade: null, topics: [], lab: "shape",
    file: "s1-3ba64747.mp4", durationSeconds: 27, orientation: "portrait",
    cues: { fps: 30, think: 636, frames: [30, 147, 254, 273, 296, 321, 391, 459, 509, 552, 636, 745] } },
  { id: "S3", title: "秘密不能说", grade: null, topics: [], lab: "privacy",
    file: "s3-90b24da0.mp4", durationSeconds: 27, orientation: "portrait",
    cues: { fps: 30, think: 550, frames: [30, 96, 113, 151, 210, 286, 372, 418, 466, 550, 655, 753] } },
];

export function videosForTopics(ids: readonly string[]): LessonVideo[] {
  const available = new Set(ids);
  return LESSON_VIDEOS.filter(video => video.topics.some(id => available.has(id)));
}

export function videoForTopic(id: string) {
  return LESSON_VIDEOS.find(video => video.topics.includes(id));
}

export function videoForLab(id: LabId) {
  return LESSON_VIDEOS.find(video => video.lab === id);
}

export function cueTime(video: LessonVideo, seconds: number, move: "next" | "back" | "think") {
  const { fps, frames, think } = video.cues;
  const now = seconds * fps;
  const frame = move === "think" ? think : move === "next"
    ? frames.find(f => f > now + .5) ?? frames[0]
    : [...frames].reverse().find(f => f < now - .5) ?? frames[0];
  return frame / fps + .002; // 指向帧内，避免浮点截断落到上一帧。
}

/** 视频在站内的播放地址。注意：构建产物同步到 site/www.yanghat.cn/app/
 *  （见 scripts/sync-app-to-site.mjs），所以视频在生产站的真实路径是
 *  /app/videos/…，不是 /videos/…；写成根路径会在生产站 404。 */
export function videoUrl(video: LessonVideo): string {
  return embeddedMedia(video.file) ?? `/app/videos/${video.file}`;
}

/** 封面帧：从视频第 1 秒截取，540 宽，随视频一起部署。 */
export function videoPoster(video: LessonVideo): string {
  return embeddedMedia(video.file.replace(/\.mp4$/, ".jpg")) ?? `/app/videos/${video.file.replace(/\.mp4$/, ".jpg")}`;
}

/** Only a standalone file preview may supply packed media. Keep the HTTP path untouched. */
function embeddedMedia(file: string): string | undefined {
  if (typeof document === "undefined" || document.location.protocol !== "file:") return;
  const payload = document.getElementById(file)?.textContent;
  return payload?.startsWith("data:") ? payload : undefined;
}
