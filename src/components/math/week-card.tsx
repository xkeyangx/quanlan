import { useEffect, useState } from "react";
import { loadActivity, weekSummary, type Activity } from "@/lib/activity";
import { safeLocalStorage } from "@/lib/safe-storage";
import { cn } from "@/lib/utils";
import { useMath } from "@/store/math";

export function WeekCard() {
  const now = useNow();
  const revision = useMath((state) => state.revision);
  const [act, setAct] = useState<Activity>({});
  useEffect(() => { setAct(loadActivity(safeLocalStorage())); }, [revision]);
  const w = weekSummary(act, now);
  const top = Math.max(10, ...w.days.map((d) => d.n));
  return <section className="week-card" aria-label="最近 7 天学习记录">
    <div className="week-copy">
      <strong>{w.n ? `${w.n} 题` : "还没开始"}</strong>
      <span>{w.n ? `最近 7 天学了 ${w.activeDays} 天${w.rate === null ? "" : ` · 答对 ${w.rate}%`}` : "最近 7 天的答题会画在这里"}</span>
    </div>
    <ol className="week-bars">{w.days.map((d) => <li key={d.stamp} className={cn(d.today && "is-today", d.n > 0 && "has-data")}>
      <span className="week-bar" role="img" aria-label={`${d.label}，${d.n} 题，答对 ${d.ok} 题`} title={`${d.label}：${d.n} 题，答对 ${d.ok} 题`}><i style={{ height: `${Math.max(d.n ? 8 : 0, Math.round((d.n / top) * 100))}%` }} /></span>
      <small>{d.label}</small><b>{d.n || ""}</b>
    </li>)}</ol>
  </section>;
}

export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 60_000); return () => window.clearInterval(t); }, []);
  return now;
}
