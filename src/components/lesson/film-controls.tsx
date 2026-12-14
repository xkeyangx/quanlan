import { useCallback, useEffect, useRef, useState } from "react";
import { cueTime, videoPoster, videoUrl, VIDEO_MUTE_KEY, type LessonVideo } from "@/lib/lesson/videos";

const motionQuery = "(prefers-reduced-motion: reduce)";
const unableToPlay = "视频暂时无法播放。联网后可重试，也可以关闭视频继续练习。";
function readMute() {
  try { return localStorage.getItem(VIDEO_MUTE_KEY) !== "0"; } catch { return true; }
}

function release(el: HTMLVideoElement | null) {
  if (!el) return;
  el.pause();
  el.removeAttribute("src");
  el.removeAttribute("poster");
  el.preload = "none";
  el.load();
}

/** 一个播放器实例只负责当前一段。选课、点开折叠列表和音量按钮都不会下载 MP4。 */
export function useFilmControls(video: LessonVideo | undefined) {
  const player = useRef<HTMLVideoElement>(null);
  const pendingCue = useRef<number | null>(null);
  const attempt = useRef(0);
  const [muted, setMuted] = useState(readMute);
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(motionQuery).matches);
  // 带动手活动的短片下沿有数学图解；原生悬浮控制条会挡住内容，改放在画面外。
  const externalBar = video?.activity !== undefined;
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [holding, setHolding] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const bind = useCallback((el: HTMLVideoElement | null) => {
    const previous = player.current;
    player.current = el;
    if (previous && previous !== el) {
      previous.pause();
      // StrictMode 重绑时保留已在文档中的同一个实例。
      queueMicrotask(() => { if (!previous.isConnected) release(previous); });
    }
  }, []);

  useEffect(() => {
    const pref = window.matchMedia?.(motionQuery);
    function adapt() {
      setReduced(!!pref?.matches);
      if (pref?.matches) player.current?.pause();
    }
    function hide() { if (document.hidden) player.current?.pause(); }
    document.addEventListener("visibilitychange", hide);
    pref?.addEventListener?.("change", adapt);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      pref?.removeEventListener?.("change", adapt);
    };
  }, []);

  function remember() {
    const el = player.current;
    if (!el?.hasAttribute("src")) return;
    setMuted(el.muted);
    try { localStorage.setItem(VIDEO_MUTE_KEY, el.muted ? "1" : "0"); } catch { /* 仅本次 */ }
  }
  function playbackFailed() {
    pendingCue.current = null;
    setPlaying(false);
    setHolding(false);
    setFailed(true);
    setMessage(unableToPlay);
  }
  function resume() {
    const el = player.current;
    if (!el || !el.hasAttribute("src")) return;
    const id = attempt.current;
    setMessage("");
    void el.play().catch(error => {
      if (attempt.current !== id || player.current !== el || !el.hasAttribute("src") || error?.name === "AbortError") return;
      setHolding(false);
      if (error?.name === "NotAllowedError") setMessage("轻点画面播放。");
      else playbackFailed();
    });
  }
  function open(forcePlay = false, paused = false) {
    const el = player.current;
    if (!el || !video) return;
    // 绑定和播放保持在同一次用户手势中；每次重开/重试是从头开始的新播放。
    attempt.current++;
    pendingCue.current = null;
    setFailed(false);
    setMessage("");
    setHolding(false);
    setPlaying(false);
    el.muted = readMute();
    setMuted(el.muted);
    el.poster = videoPoster(video);
    el.src = videoUrl(video);
    el.currentTime = 0;
    if (externalBar) setPosition(0);
    if (!paused && (!reduced || forcePlay)) resume();
  }
  function jump(move: "think" | "next" | "back") {
    const el = player.current;
    if (!el || !video || failed || el.error || !el.hasAttribute("src")) return;
    const target = cueTime(video, pendingCue.current ?? el.currentTime, move);
    el.pause();
    setPlaying(false);
    setHolding(true);
    if (el.readyState < 1) {
      // 未读到元数据时不要写活跃播放位置，否则坏资源的目标帧可能污染下次重试。
      pendingCue.current = target;
      if (el.preload !== "auto") {
        el.preload = "auto";
        el.load();
      }
    } else {
      pendingCue.current = null;
      el.currentTime = target;
    }
  }
  const playback = {
    ref: bind,
    muted, playsInline: true, preload: "none" as const, controls: !externalBar && !holding && !failed,
    onTimeUpdate: externalBar ? () => setPosition(player.current?.currentTime ?? 0) : undefined,
    onVolumeChange: remember,
    onPlay: () => { setPlaying(true); setHolding(false); setFailed(false); setMessage(""); },
    onLoadedMetadata: () => {
      const el = player.current;
      if (!el || pendingCue.current === null || el.error) return;
      const target = pendingCue.current;
      pendingCue.current = null;
      el.currentTime = target;
    },
    onPause: () => setPlaying(false),
    onError: () => {
      if (player.current?.hasAttribute("src") && player.current.error) playbackFailed();
    },
  };
  function toggleMute() {
    if (!player.current) return;
    player.current.muted = !player.current.muted;
    remember();
  }
  const controls = <>
    {externalBar && !failed && <div className="ribbon-transport">
      {!reduced && !holding && <button type="button" onClick={playing ? () => player.current?.pause() : resume}>
        {playing ? "暂停" : position >= video.durationSeconds ? "重播" : "播放"}
      </button>}
      <input type="range" min="0" max={video.durationSeconds} step="0.05" aria-label="播放位置（秒）"
        value={position} onChange={event => {
          const el = player.current;
          if (!el || !el.hasAttribute("src")) return;
          const time = Number(event.currentTarget.value);
          setPosition(time);
          if (el.readyState < 1) {
            pendingCue.current = time;
            if (el.preload !== "auto") { el.preload = "auto"; el.load(); }
          } else {
            pendingCue.current = null;
            el.currentTime = time;
          }
        }}/>
      <span>{Math.floor(position)}/{video.durationSeconds}</span>
    </div>}
    <div className="film-controls" data-step={reduced || undefined}>
      {failed ? <button type="button" onClick={() => open(true)}>重试播放</button> : reduced ? <>
        <button type="button" onClick={() => jump("back")}>上一步</button>
        <button type="button" onClick={() => jump("next")}>下一步</button>
        <button type="button" onClick={playing ? () => player.current?.pause() : resume}>{playing ? "暂停" : "播放"}</button>
      </> : <button type="button" onClick={holding ? resume : () => jump("think")}>{holding ? "接着看" : "想一想"}</button>}
      <button type="button" aria-pressed={!muted} onClick={toggleMute}>{muted ? "打开声音" : "静音"}</button>
    </div>
    {message && <p role="status">{message}</p>}
  </>;
  return { playback, controls, toggleMute, prepare: () => open(false, true), pause: () => player.current?.pause(), open: () => open(), close: () => {
    attempt.current++;
    pendingCue.current = null;
    release(player.current);
  } };
}
