"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { InternalWorkspace } from "./internal-workspace";
import { OutcomesWorkspace } from "./outcomes-workspace";
import { Overview } from "./overview";
import { ProductLibrary } from "./product-library";
import { ProposalGenerator } from "./proposal-generator";
import { CollaborationWorkspace } from "./collaboration-workspace";
import { ReleaseReadiness } from "./release-readiness";
import type { CampView } from "./types";

const NAVIGATION: Array<[CampView, string, string]> = [
  ["overview", "总览", "成果与资料"],
  ["internal", "内部工作台", "任务 · 评审 · 入库"],
  ["library", "标准户型库", "筛选 · 展示 · 适配"],
  ["custom", "定制提案", "需求 · 准入 · 生成"],
  ["collaboration", "协同权限", "成员 · 项目 · 数据"],
  ["outcomes", "成果 1–6", "模板 · 台账 · 规范"],
  ["release", "发布中心", "试用 · 协同 · 对客"],
];

const PUBLIC_NAVIGATION = NAVIGATION.filter(([id]) => id === "library" || id === "custom");

type SessionState = { authenticated: boolean; displayName?: string; role?: string };

function viewFromHash(): CampView {
  if (typeof window === "undefined") return "overview";
  const value = window.location.hash.replace(/^#\/?/, "") as CampView;
  return NAVIGATION.some(([id]) => id === value) ? value : "overview";
}

export function DesignCamp() {
  const [view, setView] = useState<CampView>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [session, setSession] = useState<SessionState>({ authenticated: false });

  useEffect(() => {
    const sync = () => setView(viewFromHash());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/session", { cache: "no-store" })
      .then(async (response) => response.json() as Promise<SessionState>)
      .then((nextSession) => {
        if (active) setSession(nextSession);
      })
      .catch(() => {
        if (active) setSession({ authenticated: false });
      });
    return () => { active = false; };
  }, []);

  const navigate = (next: CampView) => {
    window.history.pushState(null, "", `#/${next}`);
    setView(next);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const publicMode = session.authenticated === false;
  const activeNavigation = publicMode ? PUBLIC_NAVIGATION : NAVIGATION;
  const safeView = publicMode && view !== "library" && view !== "custom" ? "library" : view;
  const context = activeNavigation.find(([id]) => id === safeView);

  return (
    <main className="camp-shell">
      <header className="camp-topbar">
        <button className="camp-mobile-menu" type="button" aria-label="打开功能导航" onClick={() => setMobileNavOpen((open) => !open)}>☰</button>
        <Link className="camp-brand" href="/" aria-label="返回博笛智家业务管理首页"><span>BD</span><strong>博笛住宅产品研发中心</strong></Link>
        <nav className={mobileNavOpen ? "is-open" : ""} aria-label="造境营功能导航">
          {activeNavigation.map(([id, label]) => <button key={id} type="button" aria-current={safeView === id ? "page" : undefined} onClick={() => navigate(id)}>{label}</button>)}
        </nav>
        <div className="camp-topbar__actions"><span className="camp-version">{publicMode ? "博笛标准住宅 · 正式展示" : "造境营 · 内部工作台"}</span><button type="button" onClick={() => window.print()}>{publicMode ? "导出提案" : "导出评审稿"}</button></div>
      </header>

      <div className="camp-view-context" aria-label="当前模块"><span>{context?.[1]}</span><small>{context?.[2]}</small></div>

      {safeView === "overview" ? <Overview onNavigate={navigate} /> : null}
      {safeView === "internal" ? <InternalWorkspace onNavigate={navigate} /> : null}
      {safeView === "library" ? <ProductLibrary onNavigate={navigate} publicMode={publicMode} /> : null}
      {safeView === "custom" ? <ProposalGenerator publicMode={publicMode} /> : null}
      {safeView === "collaboration" ? <CollaborationWorkspace /> : null}
      {safeView === "outcomes" ? <OutcomesWorkspace /> : null}
      {safeView === "release" ? <ReleaseReadiness onNavigate={navigate} /> : null}

      <footer className="camp-footer"><div><span>BD</span><strong>博笛智家 · 住宅产品研发中心</strong></div><p>所有户型、面积、效果与预算在正式对外使用前，必须经过现场、设计、工程、财务及版本审核。</p>{publicMode ? <button type="button" onClick={() => navigate("custom")}>生成需求提案</button> : <Link href="/operations">返回全链路业务管理</Link>}</footer>
    </main>
  );
}
