---
version: alpha
name: 全览数学网站（现状，从 src/styles.css 的 @theme 和常用色抄）
description: 绿色主色加纸白底的小学数学练习网站。只记录现状。
colors:
  background: "#f7f8f3"
  foreground: "#263e34"
  card: "#ffffff"
  primary: "#285847"
  on-primary: "#ffffff"
  secondary: "#eaf1e9"
  on-secondary: "#285847"
  muted: "#eef1eb"
  muted-foreground: "#616d66"
  destructive: "#aa453b"
  on-destructive: "#ffffff"
  border: "#e3e8df"
  ring: "#3c7961"
  lantern: "#936a24"
  sidebar: "#fcfcf8"
  nav-text: "#67736a"
  nav-active-bg: "#e7efdf"
  brand-sub: "#68765e"
  badge-bg: "#f3e8d9"
  badge-text: "#855921"
  lantern-unlit-bg: "#f1f4ec"
  lantern-unlit-text: "#626d59"
  lantern-lit-bg: "#f0c96d"
  lantern-lit-text: "#6b4c12"
  answer-label: "#69765e"
typography:
  body:
    fontFamily: PingFang SC
    fontSize: 14px
    fontWeight: 400
  brand:
    fontFamily: PingFang SC
    fontSize: 23px
    fontWeight: 750
  nav:
    fontFamily: PingFang SC
    fontSize: 14px
    fontWeight: 550
  badge:
    fontFamily: PingFang SC
    fontSize: 10px
rounded:
  sm: 10px
  md: 14px
  lg: 20px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.on-destructive}"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
  muted-text-on-page:
    backgroundColor: "{colors.background}"
    textColor: "{colors.muted-foreground}"
  muted-text-on-muted:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.muted-foreground}"
  lantern-on-card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.lantern}"
  nav-item:
    backgroundColor: "{colors.sidebar}"
    textColor: "{colors.nav-text}"
    typography: "{typography.nav}"
  nav-item-active:
    backgroundColor: "{colors.nav-active-bg}"
    textColor: "{colors.primary}"
  brand-sub:
    backgroundColor: "{colors.sidebar}"
    textColor: "{colors.brand-sub}"
  nav-count-badge:
    backgroundColor: "{colors.badge-bg}"
    textColor: "{colors.badge-text}"
    typography: "{typography.badge}"
  lantern-unlit:
    backgroundColor: "{colors.lantern-unlit-bg}"
    textColor: "{colors.lantern-unlit-text}"
  lantern-lit:
    backgroundColor: "{colors.lantern-lit-bg}"
    textColor: "{colors.lantern-lit-text}"
  answer-label:
    backgroundColor: "{colors.card}"
    textColor: "{colors.answer-label}"
---

## Overview
全览数学网站：绿色主色、纸白底，只记录现状，用来让 lint 量对比度。
