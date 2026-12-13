import { Suspense, useState } from "react";
import { ArrowRight, ChevronRight, Download, Flame, Lightbulb, Star, Target, Timer, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadActivity, weekSummary } from "@/lib/activity";
import { downloadText } from "@/lib/download";
import { safeLocalStorage } from "@/lib/safe-storage";
import { classSummary } from "@/lib/lesson/today";
import { loadClassLog } from "@/lib/lesson/class-log";
import { CHAPTERS, GRADE_LABEL, LEVELS_PER_CHAPTER, chapterById } from "@/lib/math/chapters";
import { chapterStarSum, clearedLevels, currentStreak, todayStamp, totalStars } from "@/lib/math/progress";
import { attemptSummary, oralPace, skillRows, weakSkills } from "@/lib/math/skills";
import { useMath } from "@/store/math";
import { Backup } from "./backup";
import { UnitProgress } from "./learning";
import { PrintCards } from "./screens";
import { Meter, Metric, PageHeading } from "./shell";
import { WeekCard } from "./week-card";
import { WishCard } from "./wish-zone";

export function Report() {
  const [showPrint, setShowPrint] = useState(false);
  const s = useMath();
  const acc = s.stats.answered ? Math.round(s.stats.correct / s.stats.answered * 100) : null;
  const rows = skillRows(s.skillStats);
  const weak = weakSkills(s.skillStats);
  const pace = oralPace(s.skillStats);
  const wrong = s.wrong.filter((w) => chapterById(w.chapterId).grade === s.selectedGrade);
  const streak = currentStreak(s.streak, s.lastPlayDate);
  const recommendation = wrong.length ? `先把${GRADE_LABEL[s.selectedGrade]}的 ${wrong.length} 道错题想明白，再接着向前。` : `练一组${GRADE_LABEL[s.selectedGrade]}的题目，慢慢积累自己的学习记录。`;
  const exportReport = () => {
    const store = safeLocalStorage();
    const now = new Date();
    const week = weekSummary(loadActivity(store), now);
    const cls = classSummary(loadClassLog(store), now);
    downloadText(`全览数学-学情-${todayStamp()}.txt`, [
      `全览数学学情 · ${todayStamp()}`,
      "范围：本浏览器所有年级，包含复习和未完成练习中的已答题。",
      `普通练习累计 ${s.stats.answered} 题，正确率 ${acc === null ? '暂无' : `${acc}%`}`,
      `连续练习 ${streak} 天`,
      `最近 7 天：${week.n} 题，学习 ${week.activeDays} 天，正确率 ${week.rate === null ? "暂无" : `${week.rate}%`}`,
      `课堂练习：${cls.attempts} 题，答对 ${cls.correct} 题`,
      recommendation,
      "分列统计从 v0.13.4 开始；首答为普通练习初始题，巩固为错后追加、错题回炉和对症练。旧记录仅保留在累计中。",
      ...rows.map(row => `${row.label}：${attemptSummary(s.skillStats[row.id])}`),
      ...weak.slice(0, 4).map((row) => `${row.label} ${Math.round(row.acc * 100)}% · ${row.seen} 题`),
      "只跟自己比，不排名。图谱和课堂练习计入最近 7 天，单独于普通练习累计。",
    ].join('\n'));
  };
  return <div className="page-enter">
    <PageHeading eyebrow="看见自己的每一步" title="学习小结" description="汇总当前浏览器内所有年级的练习记录，只和自己比。" action={<Button variant="outline" onClick={exportReport}><Download />导出学情</Button>} />
    <details className="home-more family-print" onToggle={event => { if (event.currentTarget.open) setShowPrint(true); }}>
      <summary>题卡打印</summary>
      {showPrint && <Suspense fallback={<p role="status">正在加载题卡…</p>}><PrintCards key={s.selectedGrade} grade={s.selectedGrade} /></Suspense>}
    </details>
    <details className="home-more family-settings"><summary>愿望与家长设置</summary><WishCard /></details>
    <Backup />
    <div className="report-overview">
      <section className="accuracy-card"><div className="accuracy-ring" style={{ '--accuracy': `${acc ?? 0}%` } as import('react').CSSProperties}><div><strong>{acc === null ? '—' : acc}<small>{acc === null ? '' : '%'}</small></strong><span>{acc === null ? '等待第一次练习' : '普通练习正确率'}</span></div></div><p>{s.stats.answered ? `答对 ${s.stats.correct} / ${s.stats.answered} 题` : '还没有普通练习记录。'}</p></section>
      <div className="report-metrics"><Metric icon={Target} label="普通练习累计" value={String(s.stats.answered)} /><Metric icon={Flame} tone="peach" label="连续练习 · 天" value={String(streak)} /><Metric icon={Star} tone="gold" label="闯关星星" value={String(totalStars(s.stars))} /><Metric icon={Lightbulb} tone="lavender" label="成长积分" value={String(s.xp)} /></div>
    </div>
    <section className="surface-card mt-5"><h2>首答与巩固</h2><p className="footnote">分列统计从 v0.13.4 开始；首答为普通练习初始题，巩固为错后追加、错题回炉和对症练。旧记录仅保留在累计中。</p>{rows.length ? <ul className="skill-list">{rows.map(row => <li key={row.id}><strong>{row.label}</strong><p>{attemptSummary(s.skillStats[row.id])}</p></li>)}</ul> : <p className="muted-copy">完成练习后显示首答与巩固记录。</p>}</section>
    <div className="section-heading"><h2>最近 7 天</h2><span>含普通、图谱和课堂练习</span></div>
    <WeekCard />
    <div className="report-columns mt-5"><div>
      <section className="recommend-card"><span className="section-kicker"><Lightbulb size={18} />接下来，练什么？</span><h2>{wrong.length ? '把错题变成拿手题。' : '保持练习，慢慢积累。'}</h2><p>{recommendation}</p><Button onClick={wrong.length ? s.startReview : s.startDaily}>{wrong.length ? '重做本年级错题' : '练一组本年级题目'}<ArrowRight /></Button></section>
      <section className="surface-card mt-5"><div className="section-heading mt-0"><h2>值得再巩固的地方</h2><span>所有年级</span></div>{weak.length ? <ul className="skill-list">{weak.slice(0, 4).map((row) => <li key={row.id}><div className="progress-caption"><strong>{row.label}</strong><span>{Math.round(row.acc * 100)}% · {row.seen} 次作答</span></div><Meter value={row.acc * 100} max={100} label={`${row.label}正确率`} /></li>)}</ul> : <p className="muted-copy leading-relaxed">{s.stats.answered ? '暂未发现有足够记录的薄弱项。继续练习，让小结更清楚。' : '完成练习后，这里会显示需要巩固的考点。'}</p>}<p className="footnote">每个考点至少有 3 次作答，才会纳入分析。</p>{pace ? <p className="pace-note"><Timer size={16} />{pace.line}</p> : null}{s.sprintBest ? <p className="pace-note"><Trophy size={16} />限时最好成绩：{s.sprintBest} 题（所有年级）</p> : null}</section>
    </div><div>
      <section className="surface-card"><div className="section-heading mt-0"><h2>闯关进度</h2><span>按年级查看</span></div><div className="grade-progress">{([1, 2, 3, 4, 5, 6] as const).map((grade) => {
        const chapters = CHAPTERS.filter((c) => c.grade === grade);
        const done = chapters.reduce((sum, c) => sum + clearedLevels(s.stars, c.id), 0);
        return <details key={grade} open={grade === s.selectedGrade}><summary><span>{GRADE_LABEL[grade]}</span><small>{done}/{chapters.length * LEVELS_PER_CHAPTER} 关</small><ChevronRight size={16} /></summary><ul>{chapters.map((c) => <li key={c.id}><span>{c.name}</span><span>{clearedLevels(s.stars, c.id)}/{LEVELS_PER_CHAPTER} <Star size={12} />{chapterStarSum(s.stars, c.id)}</span></li>)}</ul></details>;
      })}</div></section>
      <UnitProgress />
    </div></div>
    <p className="gentle-note">已提交的答案会计入统计；未完成的练习不计通关和连续练习。</p>
  </div>;
}
