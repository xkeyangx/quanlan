// 在线版分别加载课堂、题库、计算和打印；小游戏仍共享课堂资源。
// offline.html 使用 screens.static.ts，把同一批组件打进一个文件。
import { lazy } from "react";

const classroom = () => import("@/components/lesson/classroom");
const printing = () => import("@/components/lesson/print-panels");

export const Classroom = lazy(() => classroom().then((m) => ({ default: m.Classroom })));
export const MicroGameRoom = lazy(() => classroom().then((m) => ({ default: m.MicroGameRoom })));
export const TaxonomyBank = lazy(() => import("@/components/lesson/taxonomy-bank").then((m) => ({ default: m.TaxonomyBank })));
export const CalcDrill = lazy(() => import("@/components/lesson/calc-drill").then((m) => ({ default: m.CalcDrill })));
export const ComposePanel = lazy(() => printing().then((m) => ({ default: m.ComposePanel })));
export const PrintCards = lazy(() => printing().then((m) => ({ default: m.PrintCards })));
export const RetryPanel = lazy(() => printing().then((m) => ({ default: m.RetryPanel })));
export const Learning = lazy(() => import("./learning").then((m) => ({ default: m.Learning })));
export const Report = lazy(() => import("./report").then((m) => ({ default: m.Report })));
