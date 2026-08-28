"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  definition,
  findPageById,
  getDefaultPage,
  resolvePageModel,
  type AppPage,
} from "@/app/lib/definition";
import {
  getRecordSummary,
  seedDemoData,
  type RecordSummary,
} from "@/app/lib/records";
import { Dashboard } from "./dashboard";
import { DataPage } from "./data-page";

const MODULE_GLYPHS: Record<string, string> = {
  客户管理: "客",
  销售管理: "销",
  设计管理: "设",
  工程管理: "工",
  材料采购: "采",
  财务管理: "财",
  门店管理: "店",
  产品管理: "品",
  数据分析: "析",
  售后管理: "售",
};

const EMPTY_SUMMARY: RecordSummary = { counts: {}, total: 0, pending: 0 };

function pageFromHash() {
  if (typeof window === "undefined") return null;
  const id = decodeURIComponent(window.location.hash.replace(/^#\/?/, ""));
  return id ? findPageById(id) : null;
}

export function ManufacturingApp() {
  const defaultPage = useMemo(() => getDefaultPage(), []);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [selectedPage, setSelectedPage] = useState<AppPage>(defaultPage);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => {
    const parent = definition.navigation.find((group) =>
      group.pages.some((page) => page.id === defaultPage.id),
    );
    return new Set(parent ? [parent.id] : []);
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navQuery, setNavQuery] = useState("");
  const [summary, setSummary] = useState<RecordSummary>(EMPTY_SUMMARY);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState("");
  const [seeding, setSeeding] = useState(false);
  const model = useMemo(() => resolvePageModel(selectedPage), [selectedPage]);

  const refreshSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError("");
    try {
      setSummary(await getRecordSummary());
    } catch (error) {
      setSummaryError(error instanceof Error ? error.message : "汇总数据加载失败");
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const selectPage = useCallback((page: AppPage) => {
    setSelectedPage(page);
    const parent = definition.navigation.find((group) =>
      group.pages.some((candidate) => candidate.id === page.id),
    );
    if (parent) {
      setExpandedGroups((current) => new Set(current).add(parent.id));
    }
  }, []);

  useEffect(() => {
    const initialLoadTimer = window.setTimeout(() => {
      const fromHash = pageFromHash();
      if (fromHash) selectPage(fromHash);
      void refreshSummary();
    }, 0);

    const onHashChange = () => {
      const page = pageFromHash();
      if (page) selectPage(page);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.clearTimeout(initialLoadTimer);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [refreshSummary, selectPage]);

  useEffect(() => {
    const sidebar = sidebarRef.current;
    const workspace = workspaceRef.current;
    const menuButton = menuButtonRef.current;
    if (!sidebar || !workspace) return;

    workspace.inert = mobileNavOpen;
    if (!mobileNavOpen) return;

    const previouslyFocused = document.activeElement;
    const focusTimer = window.setTimeout(() => {
      sidebar.querySelector<HTMLElement>("button, input, [href], [tabindex]:not([tabindex='-1'])")?.focus();
    }, 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileNavOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = [...sidebar.querySelectorAll<HTMLElement>(
        "button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex='-1'])",
      )].filter((element) => element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      workspace.inert = false;
      if (previouslyFocused instanceof HTMLElement && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      } else {
        menuButton?.focus();
      }
    };
  }, [mobileNavOpen]);

  const navigate = useCallback((pageOrTargetId: string) => {
    const page =
      findPageById(pageOrTargetId) ||
      definition.navigation
        .flatMap((group) => group.pages)
        .find((candidate) => candidate.targetId === pageOrTargetId) ||
      getDefaultPage();
    window.location.hash = `/${encodeURIComponent(page.id)}`;
    selectPage(page);
    setMobileNavOpen(false);
  }, [selectPage]);

  const visibleNavigation = useMemo(() => {
    const query = navQuery.trim().toLocaleLowerCase("zh-CN");
    if (!query) return definition.navigation;
    return definition.navigation
      .map((group) => ({
        ...group,
        pages: group.pages.filter((page) =>
          `${group.name} ${page.name}`.toLocaleLowerCase("zh-CN").includes(query),
        ),
      }))
      .filter((group) => group.pages.length);
  }, [navQuery]);

  const currentGroup = definition.navigation.find((group) =>
    group.pages.some((page) => page.id === selectedPage.id),
  );

  const handleSeed = async () => {
    setSeeding(true);
    setSummaryError("");
    try {
      await seedDemoData();
      await refreshSummary();
    } catch (error) {
      setSummaryError(error instanceof Error ? error.message : "演示数据载入失败");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="app-shell">
      <aside
        ref={sidebarRef}
        className={`sidebar ${mobileNavOpen ? "sidebar--open" : ""}`}
        aria-label="主导航"
      >
        <div className="brand-block">
          <button
            className="brand-mark"
            type="button"
            aria-label="返回首页"
            onClick={() => navigate(getDefaultPage().id)}
          >
            BD
          </button>
          <div>
            <strong>博笛智家</strong>
            <span>全链路业务管理</span>
          </div>
          <button
            className="icon-button sidebar__close"
            type="button"
            aria-label="关闭导航"
            onClick={() => setMobileNavOpen(false)}
          >
            ×
          </button>
        </div>

        <div className="sidebar-search">
          <span aria-hidden="true">⌕</span>
          <label className="sr-only" htmlFor="nav-search">搜索功能</label>
          <input
            id="nav-search"
            type="search"
            value={navQuery}
            placeholder="搜索 51 个功能"
            onChange={(event) => setNavQuery(event.target.value)}
          />
        </div>

        <nav className="module-nav">
          <a className="camp-entry" href="/design-camp">
            <span className="module-glyph" aria-hidden="true">境</span>
            <span>
              <strong>造境营</strong>
              <small>住宅产品研发中心</small>
            </span>
            <span aria-hidden="true">↗</span>
          </a>
          {visibleNavigation.map((group) => {
            const expanded = navQuery ? true : expandedGroups.has(group.id);
            const active = group.pages.some((page) => page.id === selectedPage.id);
            return (
              <section className={`module-group ${active ? "module-group--active" : ""}`} key={group.id}>
                <button
                  className="module-group__toggle"
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => {
                    setExpandedGroups((current) => {
                      const next = new Set(current);
                      if (next.has(group.id)) next.delete(group.id);
                      else next.add(group.id);
                      return next;
                    });
                  }}
                >
                  <span className="module-glyph" aria-hidden="true">
                    {MODULE_GLYPHS[group.name] || group.name.slice(0, 1)}
                  </span>
                  <span>{group.name}</span>
                  <span className="module-chevron" aria-hidden="true">⌄</span>
                </button>
                {expanded ? (
                  <ul>
                    {group.pages.map((page) => (
                      <li key={page.id}>
                        <button
                          type="button"
                          aria-current={page.id === selectedPage.id ? "page" : undefined}
                          onClick={() => navigate(page.id)}
                        >
                          <span className="nav-item-dot" aria-hidden="true" />
                          <span>{page.name}</span>
                          {page.type === "workflow" ? <small>流程</small> : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            );
          })}
          {!visibleNavigation.length ? (
            <p className="sidebar-empty">没有匹配的功能</p>
          ) : null}
        </nav>

        <div className="sidebar-footer">
          <span className="sidebar-footer__status" aria-hidden="true" />
          <div>
            <strong>配置复刻版</strong>
            <span>源自 AWSPaaS build {definition.meta.build}</span>
          </div>
        </div>
      </aside>

      {mobileNavOpen ? (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="关闭导航"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}

      <div className="workspace" ref={workspaceRef}>
        <header className="topbar">
          <button
            ref={menuButtonRef}
            className="icon-button mobile-menu-button"
            type="button"
            aria-label="打开导航"
            onClick={() => setMobileNavOpen(true)}
          >
            ☰
          </button>
          <div className="breadcrumbs" aria-label="面包屑">
            <span>{definition.meta.name}</span>
            <span aria-hidden="true">/</span>
            <strong>{currentGroup?.name || "数据分析"}</strong>
          </div>
          <div className="topbar__spacer" />
          <span className="replica-pill">配置复刻</span>
          <button className="topbar-user" type="button" aria-label="当前用户：系统管理员">
            <span className="topbar-user__avatar" aria-hidden="true">管</span>
            <span className="topbar-user__name">系统管理员</span>
          </button>
        </header>

        {summary.total === 0 && !summaryLoading ? (
          <div className="replica-notice" role="status">
            <div>
              <strong>原导出包不含历史业务数据</strong>
              <span>当前页面结构、字段和流程来自原配置，可载入明确标注的演示记录体验完整交互。</span>
            </div>
            <button className="button button--inverse" type="button" disabled={seeding} onClick={() => void handleSeed()}>
              {seeding ? "正在载入…" : "载入演示数据"}
            </button>
          </div>
        ) : null}

        {summaryError ? (
          <div className="inline-alert" role="alert">
            <span>{summaryError}</span>
            <button type="button" onClick={() => void refreshSummary()}>重试</button>
          </div>
        ) : null}

        <main className="main-content">
          {selectedPage.type === "dashboard" ? (
            <Dashboard
              summary={summary}
              loading={summaryLoading}
              error={summaryError}
              onNavigate={navigate}
            />
          ) : (
            <DataPage
              key={model.sourceId}
              model={model}
              onDataChanged={() => void refreshSummary()}
              onSeed={handleSeed}
            />
          )}
        </main>
      </div>
    </div>
  );
}
