"use client";

import { definition } from "@/app/lib/definition";
import type { RecordSummary } from "@/app/lib/records";

type DashboardProps = {
  summary: RecordSummary;
  loading: boolean;
  error: string;
  onNavigate: (targetId: string) => void;
};

type Stage = {
  label: string;
  entityTitles: string[];
  destinationPage: string;
};

const STAGES: Stage[] = [
  { label: "客户", entityTitles: ["客户信息"], destinationPage: "客户信息" },
  { label: "定金", entityTitles: ["定金"], destinationPage: "定金记录" },
  { label: "签约", entityTitles: ["签约"], destinationPage: "签约记录" },
  { label: "设计", entityTitles: ["全案设计表单"], destinationPage: "设计记录" },
  { label: "工程", entityTitles: ["工程实施计划", "班组"], destinationPage: "项目进度" },
  { label: "采购", entityTitles: ["采购订单"], destinationPage: "采购记录" },
  { label: "交付", entityTitles: ["出库单", "验收申请"], destinationPage: "出库记录" },
  { label: "售后", entityTitles: ["维修申请", "换货申请", "客户回访"], destinationPage: "维修记录" },
];

const TREND = [
  { month: "3月", value: 5 },
  { month: "4月", value: 8 },
  { month: "5月", value: 6 },
  { month: "6月", value: 10 },
  { month: "7月", value: 12 },
  { month: "8月", value: 9 },
];

const allPages = definition.navigation.flatMap((group) => group.pages);

function pageId(name: string) {
  return allPages.find((page) => page.name === name)?.id || allPages[0]?.id || "";
}

function countByEntityTitles(summary: RecordSummary, titles: string[]) {
  return titles.reduce((total, title) => {
    const entity = definition.businessObjects.find((item) => item.title === title);
    return total + (entity ? summary.counts[entity.id] || 0 : 0);
  }, 0);
}

function formatCount(value: number | undefined) {
  return new Intl.NumberFormat("zh-CN").format(value || 0);
}

function DashboardLoading() {
  return (
    <div className="dashboard-loading" role="status" aria-live="polite">
      <span className="sr-only">正在加载经营总览</span>
      <div className="dashboard-loading__row" aria-hidden="true" />
      <div className="dashboard-loading__row" aria-hidden="true" />
      <div className="dashboard-loading__row" aria-hidden="true" />
    </div>
  );
}

export function Dashboard({ summary, loading, error, onNavigate }: DashboardProps) {
  const customerCount = countByEntityTitles(summary, ["客户信息"]);
  const depositCount = countByEntityTitles(summary, ["定金"]);
  const contractCount = countByEntityTitles(summary, ["签约"]);
  const maxTrend = Math.max(...TREND.map((item) => item.value));

  const kpis = [
    {
      label: "客户档案",
      value: customerCount,
      note: "当前数据库记录",
      destination: "客户信息",
    },
    {
      label: "定金记录",
      value: depositCount,
      note: "含待确认记录",
      destination: "定金记录",
    },
    {
      label: "签约记录",
      value: contractCount,
      note: "不含原系统历史数据",
      destination: "签约记录",
    },
    {
      label: "待处理流程",
      value: summary.pending,
      note: "当前复刻系统待办",
      destination: "签约申请",
    },
  ];

  return (
    <section className="dashboard" aria-busy={loading}>
      <header className="dashboard-heading">
        <div>
          <p className="eyebrow">博笛制造 V1</p>
          <h1>经营总览</h1>
          <p className="dashboard-heading__copy">
            客户、签约、设计、采购、交付与售后的全链路工作台。
          </p>
        </div>
        <span className="dashboard-mode">配置复刻 · 历史数据未导入</span>
      </header>

      {error ? (
        <div className="inline-alert" role="alert">
          <span>经营数据加载失败：{error}</span>
        </div>
      ) : null}

      {loading ? (
        <DashboardLoading />
      ) : (
        <>
          <section aria-labelledby="kpi-heading">
            <div className="dashboard-section-title">
              <h2 id="kpi-heading">关键指标</h2>
              <p>仅汇总当前复刻系统中的业务记录</p>
            </div>
            <dl className="kpi-grid">
              {kpis.map((item) => (
                <div className="kpi-card" key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>{formatCount(item.value)}</dd>
                  <div className="kpi-card__footer">
                    <span>{item.note}</span>
                    <button type="button" onClick={() => onNavigate(pageId(item.destination))}>
                      查看
                    </button>
                  </div>
                </div>
              ))}
            </dl>
          </section>

          <section className="dashboard-panel" aria-labelledby="pipeline-heading">
            <div className="dashboard-section-title">
              <div>
                <h2 id="pipeline-heading">业务链路</h2>
                <p>按原应用“客户—签约—交付—售后”顺序复刻</p>
              </div>
              <p>8 个核心阶段</p>
            </div>
            <ol className="pipeline-grid">
              {STAGES.map((stage, index) => (
                <li className="pipeline-stage" key={stage.label}>
                  <button type="button" onClick={() => onNavigate(pageId(stage.destinationPage))}>
                    <span className="pipeline-stage__top">
                      <span className="pipeline-stage__number">{index + 1}</span>
                      <span className="pipeline-stage__count">
                        {formatCount(countByEntityTitles(summary, stage.entityTitles))}
                      </span>
                    </span>
                    <span className="pipeline-stage__label">{stage.label}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>

          <div className="dashboard-two-column">
            <section className="dashboard-panel" aria-labelledby="trend-heading">
              <div className="dashboard-section-title">
                <div>
                  <h2 id="trend-heading">月度签约趋势</h2>
                  <p>保留原看板柱图结构，当前数值为演示数据</p>
                </div>
                <span className="dashboard-mode">演示数据</span>
              </div>
              <figure>
                <div className="trend-chart">
                  {TREND.map((item) => (
                    <div className="trend-bar" key={item.month}>
                      <span className="trend-bar__value">{item.value}</span>
                      <span
                        className="trend-bar__column"
                        style={{ height: `${Math.max(10, (item.value / maxTrend) * 100)}%` }}
                        role="img"
                        aria-label={`${item.month}签约 ${item.value} 份，演示数据`}
                      />
                      <span className="trend-bar__label">{item.month}</span>
                    </div>
                  ))}
                </div>
                <figcaption className="chart-note">
                  原导出包只有图表配置，没有历史经营数据，本图不用于经营判断。
                </figcaption>
              </figure>
            </section>

            <section className="dashboard-panel" aria-labelledby="todo-heading">
              <div className="dashboard-section-title">
                <div>
                  <h2 id="todo-heading">我的待办</h2>
                  <p>快速进入常用流程</p>
                </div>
                <span className="todo-count">{formatCount(summary.pending)} 项</span>
              </div>
              <ul className="todo-list">
                {[
                  ["待处理审批", "查看当前流程待办", "签约申请"],
                  ["设计任务", "跟进设计分配与交付", "设计任务流转"],
                  ["采购与入库", "跟进采购、入库和付款", "采购申请"],
                  ["售后工单", "处理维修、换货与回访", "维修申请"],
                ].map(([title, detail, destination]) => (
                  <li key={title}>
                    <button type="button" onClick={() => onNavigate(pageId(destination))}>
                      <span>
                        <strong>{title}</strong>
                        <span>{detail}</span>
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="dashboard-panel coverage-panel" aria-labelledby="coverage-heading">
            <div className="coverage-layout">
              <div className="coverage-copy">
                <p className="eyebrow">SYSTEM REPLICA</p>
                <h2 id="coverage-heading">系统复刻覆盖</h2>
                <p>
                  页面、字段、数据视图和流程来自 AWSPaaS 导出配置；平台专属皮肤、原历史数据及角色分配不在源包内。
                </p>
                <button className="coverage-action" type="button" onClick={() => onNavigate(pageId("客户信息"))}>
                  开始使用业务模块
                </button>
              </div>
              <dl className="coverage-grid">
                {[
                  ["业务模块", "10", "已读取"],
                  ["业务对象", "40", "已读取"],
                  ["表单", "30", "已读取"],
                  ["数据视图", "37", "已读取"],
                  ["流程定义", "62", "已读取"],
                  ["历史数据", "0", "源包未包含"],
                ].map(([label, value, status]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                    <small>{status}</small>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        </>
      )}
    </section>
  );
}
