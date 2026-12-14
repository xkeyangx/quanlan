import { practicePrompt } from "@/lib/lesson/course-step";
import { fruit, questionAid } from "@/lib/lesson/question-aid";

const ink = "#214d3c";
const imageStyle = { display: "block", maxWidth: 270, width: "100%", height: "auto", margin: "0 auto" };
const cell = { color: ink, padding: "6px 2px", textAlign: "center", border: "1px solid #b2cbbc", fontSize: 15, lineHeight: 1.45 } as const;
function FruitTable() {
  return <table style={{ borderCollapse: "collapse", width: "100%", tableLayout: "fixed", background: "#fff" }}>
    <caption style={{ color: ink, fontSize: 15, fontWeight: 600, marginBottom: 5 }}>最喜欢的水果（人数）</caption>
    <thead><tr>{["班级", "苹果", "香蕉", "葡萄"].map((f, i) =>
      <th scope="col" key={f} style={{ ...cell, width: i ? "22%" : "34%", backgroundColor: "#e5f2e9" }}>{f}</th>)}</tr></thead>
    <tbody>{fruit.map(([group, ...values]) => <tr key={group}>
      <th scope="row" style={cell}>{group}</th>
      {values.map((n, i) => <td style={cell} key={i}>{n}</td>)}
    </tr>)}</tbody>
  </table>;
}
function JoinedShape() {
  return <svg role="img" viewBox="0 0 262 92" style={imageStyle} aria-label="长方形长 4 厘米、宽 2 厘米。右边与三角形共用一条长 2 厘米的边，三角形顶点到这条边的垂直距离为 5 厘米。">
    <g stroke={ink} strokeWidth="2" strokeLinejoin="round">
      <rect x="30" y="30" width="96" height="48" fill="#d8efdb" />
      <path d="M126 30 L246 54 L126 78 Z" fill="#fff1c7" />
      <path d="M126 54 H246" fill="none" stroke="#875325" strokeDasharray="5 3"/>
      <path d="M126 46 h8 v8" fill="none" />
    </g>
    <rect x="153" y="44" width="20" height="20" rx="4" fill="#fff1c7" />
    <g fill={ink} fontSize="17" fontWeight="700" textAnchor="middle">
      <text x="78" y="21">4</text><text x="15" y="60">2</text><text x="163" y="60">5</text>
    </g>
  </svg>;
}
function CircleCut({ width, height }: { width: number; height: number }) {
  const square = width === height;
  const w = square ? 120 : 212, h = w * height / width, x = (256 - w) / 2, y = 28;
  const lines: string[] = [];
  // 斜纹由有限线段绘制，避免多个题图使用同一 SVG 图案 ID，黑白打印仍有界线。
  for (let d = 8; d < w + h; d += 8) {
    lines.push(`M${x + Math.max(0, d - h)} ${y + Math.min(h, d)} L${x + Math.min(w, d)} ${y + Math.max(0, d - w)}`);
  }
  return <svg role="img" viewBox={`0 0 256 ${y + h + 9}`} style={imageStyle}
    aria-label={`${square ? "正方形" : "长方形"}长 ${width} 厘米，宽 ${height} 厘米。最大的圆在正中，图形内、圆外均有斜线。`}>
    <rect x={x} y={y} width={w} height={h} fill="#d8efdb" />
    <path d={lines.join(" ")} stroke="#518366" strokeWidth="1.25" fill="none" />
    <rect x={x} y={y} width={w} height={h} stroke={ink} strokeWidth="2" fill="none" />
    <circle cx="128" cy={y + h / 2} r={h / 2} stroke={ink} strokeWidth="2" fill="white" />
    <g fill={ink} fontSize="17" fontWeight="700" textAnchor="middle">
      <text x="128" y="20">{width}</text>
      {!square && <text x="10" y={y + h / 2 + 6}>{height}</text>}
    </g>
  </svg>;
}

export function AidedPrompt({ id, stem, prefix = "" }: { id: string; stem: string; prefix?: string }) {
  const aid = questionAid(id, stem);
  return <>
    <p className={prefix ? "lesson-topic-diag" : "quiz-prompt"}>{prefix}{aid?.text ?? practicePrompt(id, stem)}</p>
    {aid && <div className="question-support" style={{ width: "100%", margin: "4px 0 10px", breakInside: "avoid" }}>
      {aid.kind === "fruit" ? <FruitTable /> : <>
        {aid.kind === "joined" ? <JoinedShape /> : <CircleCut width={aid.width} height={aid.height} />}
        <div aria-hidden="true" style={{ fontSize: 14, textAlign: "center", color: ink }}>图中长度单位：厘米</div>
      </>}
    </div>}
  </>;
}
