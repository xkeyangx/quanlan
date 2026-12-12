/**
 * 讲解视频清单：知识点号 → 站内视频（public/videos/，随站部署）。
 *
 * 加一条视频只改这张清单，不用改播放逻辑。视频不进 GitHub 同步清单，
 * 只随 Cloudflare 部署走；Service Worker 不缓存视频（public/sw.js
 * 目前不做任何缓存，只走网络），离线时点「看讲解」会提示联网后观看。
 *
 * 注意：V5–V8 是竖屏 9:16（1080×1920），杨哥 2026-12-07 亲口定直接挂站；
 * 原方案「只挂横屏、竖屏不上站」本次不适用。播放器按竖屏处理
 * （窄幅居中、手机可全屏、控制条够大）。
 *
 * 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）
 */

export interface LessonVideo {
  /** 图谱知识点号（src/lib/lesson/own/own-grade*-points.json） */
  topicId: string;
  /** public/videos/ 下的文件名 */
  file: string;
  /** 视频标题（片名） */
  title: string;
  grade: number;
  /** 时长（秒，ffprobe 实测） */
  durationSeconds: number;
  /** 画幅：目前 4 条全是竖屏 */
  orientation: "portrait" | "landscape";
}

export const LESSON_VIDEOS: LessonVideo[] = [
  {
    topicId: "own_g1_032",
    file: "v5-manshijinyi.mp4",
    title: "满十进一",
    grade: 1,
    durationSeconds: 29,
    orientation: "portrait",
  },
  {
    topicId: "own_g3_037",
    file: "v6-fenshizhitiao-v2.mp4",
    title: "分数纸条",
    grade: 3,
    durationSeconds: 28.1,
    orientation: "portrait",
  },
  {
    topicId: "own_g3_038",
    file: "v6-fenshizhitiao-v2.mp4",
    title: "分数纸条",
    grade: 3,
    durationSeconds: 28.1,
    orientation: "portrait",
  },
  {
    topicId: "own_g2_034",
    file: "v7-jingguoshijian.mp4",
    title: "经过时间",
    grade: 2,
    durationSeconds: 24,
    orientation: "portrait",
  },
  {
    topicId: "own_g2_007",
    file: "v8-jinweijiashushushi.mp4",
    title: "进位加法竖式",
    grade: 2,
    durationSeconds: 24,
    orientation: "portrait",
  },
];

/** 某知识点对应的讲解视频；没有的不渲染「看讲解」按钮。 */
export function videoForTopic(topicId: string): LessonVideo | undefined {
  return LESSON_VIDEOS.find((v) => v.topicId === topicId);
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
