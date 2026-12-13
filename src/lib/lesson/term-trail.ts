/** 分龄拓展。册次是本站建议的体验顺序，不写入教科版目录。
 * 教育部《义务教育科学课程标准（2022年版）》附录 4，正文 P182–184。
 * source = [印刷页, 该学段活动序号]。robot 是编写的待核说法，不是真实模型输出。
 */
import type { Grade } from "../math/types.ts";
import type { Term } from "./curriculum.ts";
import type { LabId } from "./exploration-labs.ts";

type Pair = readonly [string, string];
export type Challenge = {
  id: string; title: string; source: readonly [182|183|184,number];
  link: Exclude<LabId,"float"|"heat"|"contour">;
  robot: string; predict: Pair; prediction: 0|1;
  action: Pair; holds:string; observation: Pair;
  why: Pair; reason: 0|1; hint: string;
  transfer: string; choices: Pair; answer: 0|1; testHint:string; takeaway:string;
};
export const trail = {
 "1上": {
  id:"ribbon",title:"哪条彩带更长？",source:[182,1],link:"shape",
  robot:"黄带的头伸得远，它更长。",predict:["蓝带更长","黄带更长"],prediction:0,
  action:["错开左端","左端对齐"],holds:"只移动，不拉长。",observation:["黄带从更靠右的地方开始。","左端齐了，蓝带的右端更远。"],
  why:["黄带更亮","从同一头比，蓝带更长"],reason:1,hint:"先对齐左边，再看右边。",
  transfer:"两支铅笔摆歪了，先做什么？",choices:["一头对齐，摆直","只看笔尖在哪"],answer:0,testHint:"两支笔要从同一条线出发。",takeaway:"比长短，先把一头对齐。"
 },
 "1下": {
  id:"water",title:"水会换形状吗？",source:[182,3],link:"privacy",
  robot:"把水倒进宽盒子，水会变矮。",predict:["水会变高","水会变矮"],prediction:1,
  action:["倒进窄盒","倒进宽盒"],holds:"同一份水，没有洒出来。",observation:["窄盒里的水又瘦又高。","宽盒里的水又宽又矮。"],
  why:["水会随盒子变形","倒一次，水就变少"],reason:0,hint:"没有洒水，只换了盒子。",
  transfer:"原样倒回窄盒，水面会到哪儿？",choices:["比原来低","回到原来的线"],answer:1,testHint:"看看窄盒里的那条线。",takeaway:"水面低了，水量可能没变。"
 },
 "2上": {
  id:"lens",title:"小点从哪儿来？",source:[182,12],link:"shape",
  robot:"放大以后，卡片上多了几个点。",predict:["真的变多了","只是看清了"],prediction:1,
  action:["看原图","放大同一块"],holds:"同一张卡，圈里有几个点？",observation:["圈里有三个挤在一起的小点。","放大后看得更清楚，还是三个。"],
  why:["只放大了图像","镜头画了新点"],reason:0,hint:"数一数：先左边，再右边。",
  transfer:"把书上的蚂蚁图放大，书上会怎样？",choices:["蚂蚁图变大了","原图没变"],answer:1,testHint:"镜头移开，书还跟刚才一样吗？",takeaway:"图像放大，原物不会跟着长大。"
 },
 "2下": {
  id:"magnet",title:"银色就能吸住吗？",source:[182,6],link:"check",
  robot:"两片都是银色，磁铁都吸得住。",predict:["只吸住铁片","两片都吸住"],prediction:0,
  action:["试一试铁片","换成铝片"],holds:"同一块普通磁铁，贴一下再提起。",observation:["铁片跟着磁铁提起来了。","铝片留在桌上。"],
  why:["看颜色就够了","要看它用什么做的"],reason:1,hint:"两片颜色一样，结果一样吗？",
  transfer:"铁片涂了薄薄的红漆，仍贴近磁铁。",choices:["还能吸住","颜色变了就吸不住"],answer:0,testHint:"薄漆下面还是铁。",takeaway:"普通磁铁能吸起小铁片，不能靠银色来判断。"
 },
 "3上": {
  id:"stir",title:"搅一搅，糖去哪儿了？",source:[182,5],link:"sample",
  robot:"其他条件一样，搅一搅会让糖溶得快。",predict:["搅拌的更快","两杯一样快"],prediction:0,
  action:["刚加糖","过同样一会儿"],holds:"水温、水量、糖粒都相同。只搅右杯。",observation:["两杯底部的糖粒一样多。","同一时刻，右杯没溶的糖粒更少。"],
  why:["右杯能多装糖","搅拌加快了溶解"],reason:1,hint:"比较的是同一时刻还剩多少糖粒。",
  transfer:"想单独研究水温，该怎么改？",choices:["只改水温","热水那杯还要搅拌"],answer:0,testHint:"只改一个条件，才知道是谁起作用。",takeaway:"溶得快，不代表最后能溶得更多。糖粒看不见了，糖还在水里。"
 },
 "3下": {
  id:"shade",title:"让影子缩短",source:[182,11],link:"check",
  robot:"杆子没变，影子就不会变。",predict:["影子一样长","光照得更陡时更短"],prediction:1,
  action:["光从低处来","光从高处来"],holds:"同一根竖杆、同一片水平地面，只改平行光角度。",observation:["光线斜着照，影子伸得远。","光线更陡，影子末端靠近杆脚。"],
  why:["照射角度变了","杆变矮了"],reason:0,hint:"看看杆子的顶端有没有移动。",
  transfer:"光照角度保持不变，换成两倍高的杆。",choices:["影长不变","影长也变成两倍"],answer:1,testHint:"把光线沿原方向延长，画出一个放大两倍的三角形。",takeaway:"影长既和杆高有关，也和光照角度有关。每次只改一个条件。"
 },
 "4上": {
  id:"ruler",title:"钢尺怎么唱高音？",source:[183,14],link:"sample",
  robot:"同一把钢尺，伸出越短，音调越高。",predict:["短的音调高","长的音调高"],prediction:0,
  action:["伸出长一些","伸出短一些"],holds:"同一钢尺，压紧固定，拨动幅度相同。下图是同一段时间的慢放轨迹。",observation:["伸出长，同一段时间内振动次数较少。","伸出短，同一段时间内振动次数较多。"],
  why:["振幅大，所以音调高","振动快，所以音调高"],reason:1,hint:"比较波峰有几个，不是比较波峰有多高。",
  transfer:"两段波的起伏次数一样，只是第二段振幅更大。",choices:["第二段音调更高","两段音调相同"],answer:1,testHint:"同样时间内振动次数才决定这里的音调。",takeaway:"音调高低看频率。振幅大小影响响度。图中只比较快慢，不播放声音。"
 },
 "4下": {
  id:"switch",title:"差一点，灯会亮吗？",source:[182,9],link:"check",
  robot:"只要有电池，灯泡就会亮。",predict:["开关断开也亮","开关闭合才亮"],prediction:1,
  action:["断开开关","合上开关"],holds:"屏幕里的电池、灯泡和导线都完好。只动开关，不做实物接线。",observation:["开关留有缺口，没有连成一圈。","开关接通，电池和灯泡连成闭合回路。"],
  why:["电流有了完整的路","开关自己发了电"],reason:0,hint:"从电池一端出发，能沿着线经过灯泡回到另一端吗？",
  transfer:"开关仍闭合，另一处导线却断了。",choices:["灯不亮","灯还亮"],answer:0,testHint:"那一圈还有别的缺口吗？",takeaway:"只有开关闭合还不够。这个简单回路必须处处接通。"
 },
 "5上": {
  id:"aperture",title:"光能绕过纸板吗？",source:[183,10],link:"parity",
  robot:"每块纸板都有孔，光束就一定能穿过。",predict:["有孔就行","孔还得对准光束"],prediction:1,
  action:["对齐小孔","抬高中间的孔"],holds:"窄光束在均匀空气中向右走。只移动中间的孔，忽略衍射和散射。",observation:["三个孔都对准光束，光能到达屏幕。","中间的孔上移，光束被纸板挡住了。"],
  why:["要看三个孔是否都在光路上","有三个孔，光一定通过"],reason:0,hint:"从左向右沿直线找，先撞上哪里？",
  transfer:"三个孔一起抬高，光源位置和方向不变。",choices:["三孔仍对齐，所以通过","光束先被第一块板挡住"],answer:1,testHint:"孔排成一线，还要跟光线在同一条路上。",takeaway:"在这个模型中，孔需要对准光路。只数孔，遗漏了关键条件。"
 },
 "5下": {
  id:"wrap",title:"保温套也能保冷吗？",source:[184,14],link:"turtle",
  robot:"隔热套能让热水凉得慢。",predict:["套着的凉得慢","两杯一样快"],prediction:0,
  action:["刚倒入热水","放置相同时间"],holds:"两杯带盖，水量、初温和室温相同。只给右杯加隔热套。",observation:["两支温度条一样高，都在室温线上方。","套着的杯子降温更少。图示高低，不是实测温度。"],
  why:["套子一直在发热","套子减慢向外传热"],reason:1,hint:"两杯都在变凉，套着的只是变化得慢。",
  transfer:"换成低于室温的冷水。过同样一会儿，哪杯更冷？",choices:["有隔热套的","没有隔热套的"],answer:0,testHint:"这次周围更暖，热从周围传向冷水。",takeaway:"隔热套让传热变慢。想快点散热，就不要把保温当成优点。"
 },
 "6上": {
  id:"balance",title:"谁能把杠杆压平？",source:[184,17],link:"parity",
  robot:"两边砝码个数不同，就不可能平衡。",predict:["右边移远一点就能平衡","必须再加砝码"],prediction:0,
  action:["右边离支点 1 格","右边离支点 2 格"],holds:"杆重忽略，每个砝码等重。左边两个在 1 格处，右边一个。",observation:["左边 2 × 1，右边 1 × 1，左边更有力。","左边 2 × 1，右边 1 × 2，作用一样，杠杆平衡。"],
  why:["个数相同才行","个数乘格数相同就行"],reason:1,hint:"在这个等重模型里，两边分别算个数乘到支点的格数。",
  transfer:"左边换成 3 个，仍在 1 格处。右边 1 个放在哪？",choices:["2 格","3 格"],answer:1,testHint:"要使 3 × 1 和 1 × 格数相等。",takeaway:"相同砝码放得越远，转动作用越大。同样转角下，远端也要走更长的路。"
 },
 "6下": {
  id:"orbit",title:"月亮真的变小了吗？",source:[184,27],link:"turtle",
  robot:"我们只看到半个月亮，月球就缩小了一半。",predict:["月球变小了","看见的亮面变少了"],prediction:1,
  action:["从亮面正面看","改从侧面看"],holds:"球的大小和光源不动，观察者距离相同。用小球模拟月相，忽略遮挡。",observation:["从朝光的一面看，圆面几乎全亮。","从侧面看，仍是同样大的圆，只见半边亮。"],
  why:["视角改变了亮面占比","光源停止发光"],reason:0,hint:"对照两次圆的外轮廓，比较直径。",
  transfer:"从小球背光的一面正对着看，光源仍在另一侧。",choices:["可见圆面几乎全暗","整个球都没受到光照"],answer:0,testHint:"看不到亮面，不等于另一面没有光。",
  takeaway:"球始终有约一半被照亮。月相表示我们看见多少亮面，不能用来判断月球大小。"
 }
} as const satisfies Record<`${Grade}${Term}`, Challenge>;

export type TrailId = (typeof trail)[keyof typeof trail]["id"];
export function challenge(grade:Grade,term:Term){return trail[(grade+term) as keyof typeof trail];}
export const armMoment = (count:number,arm:number) => count*arm;
export const shadowLength = (height:number,rise:number,run:number) => height*run/rise;
export const widthForWater = (width:number) => 4480/width;
