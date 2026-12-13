import { useState } from "react";
import type { TaxonomyTopic } from "@/lib/lesson/taxonomy";
import type { UpperOffer } from "@/lib/lesson/upper-related";
import "./upper-related.css";

function LandGrid({ convert }: { convert: boolean }) {
  return <div className="land-grid">
    <svg viewBox="0 0 100 100" width="136" height="136" role="img"
      aria-label={"十行十列，每格一公顷，" + (convert ? "亮起一行，共十公顷" : "亮起整块，共一百公顷")}>
      <rect width="100" height="100" fill="#dbe6e1" />
      <rect width="100" height={convert ? 10 : 100} fill="#266e61" />
      {Array.from({length:9}, (_, i) => {
        const n = 10 * (i+1);
        return <path key={n} d={"M0 "+n+"H100 M"+n+" 0V100"} stroke="#fff" fill="none" />;
      })}
    </svg>
    <div aria-live="polite">
      <p>每格边长 100 米。</p>
      <p>1 格＝1 公顷＝10000 平方米</p>
      {convert ? <><p>看一行，10 格就是 10 公顷。</p><strong>10 公顷＝100000 平方米</strong></> :
        <><p>整块边长 1 千米。</p><p>10 行 × 每行 10 格，共 100 格。</p><strong>1 平方千米＝100 公顷</strong></>}
    </div>
  </div>;
}

export function UpperRelatedPractice({ offer, onPause, onPractice }: {
  offer: UpperOffer; onPause: () => void; onPractice: (t: TaxonomyTopic & { landSizeOnly?: true }) => void;
}) {
  const [convert, setConvert] = useState(false);
  const topic = offer.kind === "pair" ? offer.pair : convert ? offer.convert : offer.size;
  const sizeOnly = offer.kind === "land" && !convert;
  const count = sizeOnly ? 3 : 4;
  return <details className="upper-related" onToggle={e => { if (e.currentTarget.open) onPause(); }}>
    <summary>{offer.kind === "pair" ? "试一试：把位置写成数对" : "放大看：一平方千米有多大？"}</summary>
    {offer.kind === "pair" ? <div>
      <p>先写列，再写行。</p>
      <p>第 {offer.column} 列、第 {offer.row} 行 <strong>→（{offer.column}，{offer.row}）</strong></p>
    </div> :
      <>
        <div className="theme-tabs" role="group" aria-label="土地面积模型">
          <button type="button" onClick={() => setConvert(false)} aria-pressed={!convert}>看整块</button>
          <button type="button" onClick={() => setConvert(true)} aria-pressed={convert}>换算一行</button>
        </div>
        <LandGrid convert={convert} />
      </>}
    <button type="button" className="topic-practice-btn" data-related-topic={topic.id}
      aria-label={"同主题练习 · "+topic.name+" · "+count+" 题"}
      onClick={() => onPractice(sizeOnly ? { ...topic, landSizeOnly: true } : topic)}>同主题练习 · {count} 题</button>
  </details>;
}
