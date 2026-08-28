"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { getPublicProducts, getRecords, type BusinessRecord } from "@/app/lib/records";
import { FAQS, PRODUCT_DRAFT } from "./data";
import { ExternalPlanProposal, StandardPlanStudio } from "./standard-plan-studio";
import type { CampView } from "./types";

type ProductLibraryProps = { onNavigate: (view: CampView) => void; publicMode?: boolean };
type MediaTab = "一层平面" | "二层平面" | "建筑外观" | "核心空间" | "结构体系";

const MEDIA_TABS: MediaTab[] = ["一层平面", "二层平面", "建筑外观", "核心空间", "结构体系"];

function SchematicPlan({ floor }: { floor: 1 | 2 }) {
  const rooms = floor === 1
    ? [["前厅", "礼序入口"], ["老人套房", "少跨层"], ["客厅", "望向院落"], ["餐厅", "家庭中心"], ["独立厨房", "洁污分流"], ["客房 / 弹性房", "临时照护"]]
    : [["起居厅", "家庭共享"], ["主卧套房", "安静侧"], ["孩子房", "邻近书房"], ["书房", "可转客房"], ["家庭储藏", "集中收纳"], ["露台 / 屋面", "待深化"]];
  return (
    <div className={`camp-plan camp-plan--${floor}`} role="img" aria-label={`${floor === 1 ? "一" : "二"}层空间关系示意，非施工图`}>
      {rooms.map(([room, note], index) => <div key={room} className={`camp-plan__room camp-plan__room--${index + 1}`}><strong>{room}</strong><span>{note}</span></div>)}
      <p>空间关系示意 · 非施工图 · 尺寸待专业设计</p>
    </div>
  );
}

function MediaStage({ tab }: { tab: MediaTab }) {
  if (tab === "一层平面") return <SchematicPlan floor={1} />;
  if (tab === "二层平面") return <SchematicPlan floor={2} />;
  if (tab === "结构体系") return <div className="camp-product-image"><Image src="/camp-structure.png" alt="砖混两层结构分解示意" fill sizes="(max-width: 1120px) 100vw, 56vw" /><span>现有砖混结构产品资料 · 用于结构说明，不代表本户型已完成设计</span></div>;
  if (tab === "建筑外观") return <div className="camp-media-placeholder"><span>10</span><strong>建筑外观待主设计师完成</strong><p>需要正立面、主要侧立面、鸟瞰和一张销售级主视觉。</p></div>;
  return <div className="camp-media-placeholder"><span>11</span><strong>核心空间效果待视觉团队完成</strong><p>需要客厅、餐厨、主卧、老人房、楼梯厅与庭院 4–6 张同语言效果图。</p></div>;
}

export function ProductLibrary({ onNavigate, publicMode = false }: ProductLibraryProps) {
  const [mediaTab, setMediaTab] = useState<MediaTab>("一层平面");
  const [showDrafts, setShowDrafts] = useState(false);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"showcase" | "studio">("showcase");
  const [productRefresh, setProductRefresh] = useState(0);
  const [publishedProducts, setPublishedProducts] = useState<BusinessRecord[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<BusinessRecord | null>(null);
  const [libraryError, setLibraryError] = useState("");
  const visible = showDrafts && `${PRODUCT_DRAFT.id} ${PRODUCT_DRAFT.name} ${PRODUCT_DRAFT.site} ${PRODUCT_DRAFT.style}`.includes(query.trim());

  useEffect(() => {
    let active = true;
    (publicMode ? getPublicProducts() : getRecords("design-camp-standard-product"))
      .then((records) => {
        if (!active) return;
        const frozen = records.filter((record) => record.status === "已冻结");
        setPublishedProducts(frozen);
        setSelectedProduct((current) => current ?? frozen[0] ?? null);
      })
      .catch((loadError) => {
        if (active) setLibraryError(loadError instanceof Error ? loadError.message : "标准户型库加载失败");
      });
    return () => { active = false; };
  }, [productRefresh, publicMode]);

  return (
    <div className="camp-product-page">
      <section className="camp-library-head">
        <div><p className="camp-kicker">STANDARD HOME LIBRARY / 标准户型方案库</p><h1>{mode === "showcase" ? "先匹配成熟产品，再决定是否调整" : "把零散资料做成可对外的标准产品"}</h1><p>{mode === "showcase" ? "用宅基地规格与家庭需求筛选，让销售不用先找设计师画图，也能把方案讲清楚。" : "资料归集、文案分析、12 页提案、联合评审与冻结入库在同一个工作区完成。"}</p>{!publicMode ? <div className="camp-library-modes" role="tablist" aria-label="标准户型库模式"><button type="button" role="tab" aria-selected={mode === "showcase"} onClick={() => setMode("showcase")}>客户展示库</button><button type="button" role="tab" aria-selected={mode === "studio"} onClick={() => setMode("studio")}>内部产品工作室</button></div> : null}</div>
        <div className="camp-library-count"><strong>{publishedProducts.length}</strong><span>已审核入库</span><small>{publicMode ? "仅展示已冻结正式版本" : "1 套候选母版可内部预览"}</small></div>
      </section>

      {!publicMode && mode === "studio" ? <StandardPlanStudio onProductCreated={() => setProductRefresh((value) => value + 1)} /> : null}

      {mode === "showcase" ? <section className="camp-library-filter" aria-label="户型筛选">
        <label><span>搜索产品</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="编号、规格、家庭或风格" /></label>
        <label><span>面宽</span><select><option>全部</option><option>21m（候选）</option></select></label>
        <label><span>层数</span><select><option>全部</option><option>二层</option></select></label>
        <label><span>家庭模型</span><select><option>全部</option><option>三代共居</option></select></label>
        {!publicMode ? <label className="camp-switch"><input type="checkbox" checked={showDrafts} onChange={(event) => setShowDrafts(event.target.checked)} /><span>显示内部草案</span></label> : <button className="camp-button" type="button" onClick={() => onNavigate("custom")}>生成定制提案</button>}
      </section> : null}

      {mode === "showcase" && libraryError ? <p className="camp-inline-error" role="alert">{libraryError}</p> : null}

      {mode === "showcase" && publishedProducts.length > 0 && !showDrafts ? <>
        <section className="camp-published-library" aria-labelledby="published-library-heading">
          <div className="camp-section-heading"><div><p className="camp-kicker">APPROVED PRODUCTS / 已冻结产品</p><h2 id="published-library-heading">客户可查看的标准户型</h2></div><p>这里只出现已完成资料门槛与联合评审的版本。</p></div>
          <div className="camp-published-library__cards">{publishedProducts.map((record) => <button type="button" className={selectedProduct?.id === record.id ? "is-active" : ""} key={record.id} onClick={() => setSelectedProduct(record)}><span>{record.status}</span><strong>{record.title}</strong><small>{String(record.data.version || "版本待补")} · 证据覆盖 {String(record.data.coverage || "待统计")}</small><b>查看完整提案 ↗</b></button>)}</div>
        </section>
        {selectedProduct ? <ExternalPlanProposal record={selectedProduct} /> : null}
      </> : null}

      {mode === "showcase" && publishedProducts.length === 0 && !visible ? (
        <section className="camp-library-empty"><span>⌂</span><h2>标准户型正在审核入库</h2><p>{publicMode ? "正式产品完成图纸、视觉、商务和联合评审后会在这里发布。你可以先生成一份需求提案。" : "当前仍在建立母版。调整筛选，或先补齐高频宅基地数据。"}</p>{publicMode ? <button className="camp-button" type="button" onClick={() => onNavigate("custom")}>生成我的需求提案</button> : <button className="camp-button" type="button" onClick={() => { setQuery(""); setShowDrafts(true); }}>查看候选母版</button>}</section>
      ) : mode === "showcase" && visible ? (
        <>
          <section className="camp-product-hero">
            <div className="camp-product-copy">
              <div className="camp-product-badges"><span>内部候选</span><span>{PRODUCT_DRAFT.version}</span></div>
              <p className="camp-kicker">{PRODUCT_DRAFT.id}</p>
              <h1>{PRODUCT_DRAFT.name}</h1>
              <p className="camp-product-spec-line">{PRODUCT_DRAFT.area}㎡ 目标建面 · {PRODUCT_DRAFT.bedrooms} 卧 · {PRODUCT_DRAFT.bathrooms} 卫 · {PRODUCT_DRAFT.floors} 层</p>
              <p>{PRODUCT_DRAFT.summary}</p>
              <dl className="camp-product-facts">
                <div><dt>宅基地</dt><dd>{PRODUCT_DRAFT.site}</dd></div><div><dt>家庭</dt><dd>{PRODUCT_DRAFT.family}</dd></div><div><dt>风格</dt><dd>{PRODUCT_DRAFT.style}</dd></div><div><dt>状态</dt><dd>{PRODUCT_DRAFT.status}</dd></div>
              </dl>
              <div className="camp-product-actions"><button className="camp-button" type="button" onClick={() => onNavigate("custom")}>基于此方案生成提案</button><button className="camp-button camp-button--quiet" type="button" onClick={() => window.print()}>打印产品页</button></div>
              <p className="camp-evidence-note">证据说明：{PRODUCT_DRAFT.evidence}</p>
            </div>
            <div className="camp-product-media">
              <div className="camp-media-tabs" role="tablist" aria-label="方案媒体">
                {MEDIA_TABS.map((tab) => <button key={tab} type="button" role="tab" aria-selected={tab === mediaTab} onClick={() => setMediaTab(tab)}>{tab}</button>)}
              </div>
              <MediaStage tab={mediaTab} />
            </div>
          </section>

          <section className="camp-included-band" aria-labelledby="included-heading">
            <div><p className="camp-kicker">PRODUCT SCOPE / 产品呈现范围</p><h2 id="included-heading">一套标准户型必须能完整解释</h2></div>
            <ul><li><b>01</b><span>设计逻辑</span></li><li><b>02</b><span>展示级平面</span></li><li><b>03</b><span>外观与空间</span></li><li><b>04</b><span>适配与调整</span></li><li><b>05</b><span>3D 与下一步</span></li></ul>
          </section>

          <section className="camp-product-section camp-product-intro">
            <div><p className="camp-kicker">PLAN DESCRIPTION / 方案说明</p><h2>不是多塞房间，而是先安排一家人的关系</h2></div>
            <div><p>{PRODUCT_DRAFT.summary}</p><blockquote>设计师提示：首层老人房必须优先验证采光、卫生间可达与夜间动线；这比形式上的“套房”更重要。</blockquote></div>
          </section>

          <section className="camp-product-section" aria-labelledby="ideas-heading">
            <div className="camp-section-heading"><div><p className="camp-kicker">KEY FEATURES / 核心设计亮点</p><h2 id="ideas-heading">销售可以直接讲的四个“为什么”</h2></div><p>把设计判断翻译成客户能感知的生活场景。</p></div>
            <div className="camp-feature-grid">{PRODUCT_DRAFT.designIdeas.map((idea, index) => <article key={idea.title}><span>0{index + 1}</span><h3>{idea.title}</h3><p>{idea.description}</p></article>)}</div>
          </section>

          <section className="camp-product-section camp-adjustment-section">
            <div><p className="camp-kicker">FIT & ADJUST / 适配与可调整</p><h2>先判断适不适合，再讨论怎么改</h2><ul>{PRODUCT_DRAFT.suitedFor.map((item) => <li key={item}>✓ {item}</li>)}</ul></div>
            <div><h3>可评估轻调整</h3><div className="camp-chip-list">{PRODUCT_DRAFT.adjustable.map((item) => <span key={item}>{item}</span>)}</div><p>重大布局、结构、层数或面积变化必须升级主版本，并重新经过专业审核。</p><button className="camp-button" type="button" onClick={() => onNavigate("custom")}>进入需求诊断</button></div>
          </section>

          <section className="camp-product-section camp-process-section" aria-labelledby="customer-path-heading">
            <div className="camp-section-heading"><div><p className="camp-kicker">FROM PLAN TO PROJECT / 从方案到项目</p><h2 id="customer-path-heading">客户下一步怎么走</h2></div></div>
            <ol><li><b>1</b><h3>需求诊断</h3><p>确认宅基地、家庭、预算与建房计划。</p></li><li><b>2</b><h3>方案匹配</h3><p>从标准库筛选 1–3 套合适产品。</p></li><li><b>3</b><h3>轻调整 / 定制</h3><p>按客户阶段和准入条件安排设计。</p></li><li><b>4</b><h3>踏勘与评审</h3><p>现场、设计、工程和财务共同确认。</p></li></ol>
          </section>

          <section className="camp-product-section camp-vr-section"><div><p className="camp-kicker">VIEW IN 3D</p><h2>3D 漫游入口将在母版评审前接入</h2><p>销售现场必须能打开并知道如何讲解；当前版本尚无可核验的模型链接。</p></div><button className="camp-button camp-button--light" type="button" disabled>待上传模型 / 漫游</button></section>

          <section className="camp-product-section camp-faq" aria-labelledby="faq-heading"><div><p className="camp-kicker">FAQ / 常见问题</p><h2 id="faq-heading">展示前先把边界讲清楚</h2></div><div>{FAQS.map(([question, answer], index) => <details key={question} open={index === 0}><summary>{question}<span aria-hidden="true">＋</span></summary><p>{answer}</p></details>)}</div></section>
        </>
      ) : null}
    </div>
  );
}
