"use client";

import { FormEvent, useState } from "react";
import { createRecord, uploadFile, type StoredFile } from "@/app/lib/records";
import { PRODUCT_DRAFT, PROPOSAL_PAGES } from "./data";
import type { GeneratedBrief } from "./types";

const INITIAL_BRIEF: GeneratedBrief = {
  productId: PRODUCT_DRAFT.id,
  clientName: "",
  clientStage: "二级｜高意向客户",
  site: "",
  orientation: "",
  floors: "2",
  family: "",
  bedrooms: "5",
  bathrooms: "3",
  style: "现代新中式",
  budget: "",
  mustHaves: "",
  notes: "",
};

function permissionFor(stage: string) {
  if (stage.startsWith("一级")) return { title: "只能匹配标准产品", detail: "生成标准产品推荐，不进入设计调整。", tone: "locked" };
  if (stage.startsWith("二级")) return { title: "允许轻调整", detail: "基于现有产品调整卧室、楼梯、厨房、入口等，不从零开始。", tone: "limited" };
  return { title: "允许专项定制", detail: "资料、预算、建房时间与准入动作齐全后，可由系统派单。", tone: "open" };
}

function pageCopy(pageNumber: string, brief: GeneratedBrief) {
  const copies: Record<string, string> = {
    "01": `${brief.clientName || "客户"}住宅提案 · ${brief.site || "宅基地待补"} · ${brief.style}`,
    "02": "主设计师与协同团队由内部任务分配后自动带入。",
    "03": `基地 ${brief.site || "待补"}；${brief.orientation || "朝向 / 道路待补"}。现场退距、周边、入口与高差待踏勘。`,
    "04": `${brief.family || "家庭结构待补"}；目标 ${brief.bedrooms} 卧 / ${brief.bathrooms} 卫。重点需求：${brief.mustHaves || "待补"}。`,
    "05": "以代际可达、共享中心、动静分区、院落关系与成长弹性作为核心命题，具体判断随专业设计更新。",
    "06": "入口礼序、长幼关系、餐厨位置、采光通风与洁污动线以现代空间逻辑解释，不作迷信化承诺。",
    "07": "一层平面待主设计师基于现场与需求完成；正式页需含尺寸、面积、家具与 5 个编号亮点。",
    "08": `${brief.floors} 层住宅的其余楼层待统一深化，表达方式必须与一层一致。`,
    "09": "将补充主人、老人、孩子、访客与家务五类真实动线，以及动静、公私、洁污关系。",
    "10": `${brief.style} 外观方向；正立面、主要侧立面、鸟瞰与材料方向待视觉团队完成。`,
    "11": "客厅、餐厨、主卧、老人房、楼梯厅与庭院效果待生成并由主设计师校核一致性。",
    "12": `适配 ${brief.site || "待确认宅基地"}、${brief.family || "待确认家庭"}；预算 ${brief.budget || "待确认"}。3D 漫游与可调整项待评审后开放。`,
  };
  return copies[pageNumber];
}

export function ProposalGenerator() {
  const [brief, setBrief] = useState(INITIAL_BRIEF);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [generated, setGenerated] = useState<GeneratedBrief | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const permission = permissionFor(brief.clientStage);

  const generateProposal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const snapshot = { ...brief };
    setGenerated(snapshot);
    try {
      let stored: StoredFile | null = null;
      if (attachment) stored = await uploadFile(attachment);
      await createRecord({
        entityId: "design-camp-proposal",
        title: `${brief.clientName} · ${brief.site}`,
        status: brief.clientStage.startsWith("一级") ? "标准匹配" : "待内部评审",
        data: { ...brief, attachment: stored, baseline: PRODUCT_DRAFT.id, baselineVersion: PRODUCT_DRAFT.version },
      });
    } catch (saveError) {
      setError(`${saveError instanceof Error ? saveError.message : "保存失败"}；已在当前页面生成临时预览。`);
    } finally {
      setSaving(false);
      window.setTimeout(() => document.getElementById("generated-proposal")?.scrollIntoView({ behavior: "smooth" }), 0);
    }
  };

  return (
    <div className="camp-page camp-custom-page">
      <section className="camp-page-hero camp-page-hero--custom">
        <div><p className="camp-kicker">CUSTOM PROPOSAL BUILDER / 定制提案生成器</p><h1>先选产品底稿，再把客户差异变成一份可评审提案</h1><p>生成的是销售沟通与内部协同版本，不自动代替专业设计、结构审核、正式报价或施工图。</p></div>
        <div className="camp-builder-steps" aria-label="生成步骤"><span className="is-active">1 需求</span><span>2 准入</span><span>3 生成</span><span>4 评审</span></div>
      </section>

      <section className="camp-builder-layout">
        <form className="camp-builder-form" onSubmit={generateProposal}>
          <div className="camp-builder-form__heading"><div><p className="camp-kicker">CLIENT BRIEF</p><h2>客户与宅基地信息</h2></div><span>带 * 为必填</span></div>
          <label className="camp-field--wide"><span>基准产品</span><select value={brief.productId} onChange={(event) => setBrief({ ...brief, productId: event.target.value })}><option value={PRODUCT_DRAFT.id}>{PRODUCT_DRAFT.id} · {PRODUCT_DRAFT.name}（候选草案）</option><option value="NONE">未匹配标准产品</option></select></label>
          <label><span>客户称呼 *</span><input required value={brief.clientName} onChange={(event) => setBrief({ ...brief, clientName: event.target.value })} placeholder="例：李先生" /></label>
          <label><span>客户阶段 *</span><select value={brief.clientStage} onChange={(event) => setBrief({ ...brief, clientStage: event.target.value })}><option>一级｜普通客户</option><option>二级｜高意向客户</option><option>三级｜准签约客户</option></select></label>
          <label><span>面宽 × 进深 *</span><input required value={brief.site} onChange={(event) => setBrief({ ...brief, site: event.target.value })} placeholder="例：21m × 15m" /></label>
          <label><span>朝向 / 道路 *</span><input required value={brief.orientation} onChange={(event) => setBrief({ ...brief, orientation: event.target.value })} placeholder="例：坐北朝南，南侧临路" /></label>
          <label><span>层数 *</span><select value={brief.floors} onChange={(event) => setBrief({ ...brief, floors: event.target.value })}><option>1</option><option>2</option><option>3</option><option>其他</option></select></label>
          <label><span>家庭结构 *</span><input required value={brief.family} onChange={(event) => setBrief({ ...brief, family: event.target.value })} placeholder="例：5口三代，老人2、孩子1" /></label>
          <label><span>卧室 *</span><input required type="number" min="1" max="12" value={brief.bedrooms} onChange={(event) => setBrief({ ...brief, bedrooms: event.target.value })} /></label>
          <label><span>卫生间 *</span><input required type="number" min="1" max="8" value={brief.bathrooms} onChange={(event) => setBrief({ ...brief, bathrooms: event.target.value })} /></label>
          <label><span>目标风格 *</span><select value={brief.style} onChange={(event) => setBrief({ ...brief, style: event.target.value })}><option>现代新中式</option><option>现代简约</option><option>传统中式</option><option>其他</option></select></label>
          <label><span>预算区间 *</span><input required value={brief.budget} onChange={(event) => setBrief({ ...brief, budget: event.target.value })} placeholder="例：结构主体 25–35 万" /></label>
          <label className="camp-field--wide"><span>必须满足 *</span><textarea required rows={3} value={brief.mustHaves} onChange={(event) => setBrief({ ...brief, mustHaves: event.target.value })} placeholder="老人房、独立厨房、大客厅、车位、储藏、院落等" /></label>
          <label className="camp-field--wide"><span>客户原话 / 其他说明</span><textarea rows={3} value={brief.notes} onChange={(event) => setBrief({ ...brief, notes: event.target.value })} placeholder="记录使用场景与真实顾虑，不要只写功能名" /></label>
          <label className="camp-field--wide"><span>现场、手绘或需求附件</span><input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.dwg,.dxf,.zip" onChange={(event) => setAttachment(event.target.files?.[0] ?? null)} /></label>
          <div className="camp-builder-submit camp-field--wide"><button className="camp-button" type="submit" disabled={saving}>{saving ? "正在生成并保存…" : brief.clientStage.startsWith("一级") ? "生成标准匹配提案" : "生成 12 页提案草稿"}</button><p>系统先生成内容框架；专业图纸、效果图和 3D 入口仍需负责人补齐并审核。</p></div>
        </form>

        <aside className={`camp-permission-card camp-permission-card--${permission.tone}`}>
          <p className="camp-kicker">DESIGN ACCESS / 设计权限</p><span>{brief.clientStage.split("｜")[0]}</span><h2>{permission.title}</h2><p>{permission.detail}</p>
          <dl><div><dt>资料完整</dt><dd>{brief.site && brief.orientation && brief.family && brief.budget ? "基本齐全" : "仍有缺项"}</dd></div><div><dt>基准产品</dt><dd>{brief.productId === "NONE" ? "未匹配" : PRODUCT_DRAFT.id}</dd></div><div><dt>输出版本</dt><dd>V0.1-DRAFT</dd></div></dl>
          <ul><li>不把生成内容称为施工图</li><li>不自动承诺价格与工期</li><li>正式外发前必须内部评审</li></ul>
        </aside>
      </section>

      {error ? <p className="camp-inline-error" role="alert">{error}</p> : null}

      {generated ? (
        <section className="camp-generated" id="generated-proposal" aria-labelledby="generated-heading">
          <div className="camp-section-heading"><div><p className="camp-kicker">GENERATED DRAFT / 已生成工作底稿</p><h2 id="generated-heading">{generated.clientName}住宅设计提案 · V0.1-DRAFT</h2></div><div className="camp-generated-actions"><span>待内部评审</span><button className="camp-button" type="button" onClick={() => window.print()}>打印 / 导出 PDF</button></div></div>
          <div className="camp-generated-summary"><div><span>基准产品</span><strong>{generated.productId}</strong></div><div><span>宅基地</span><strong>{generated.site}</strong></div><div><span>家庭</span><strong>{generated.family}</strong></div><div><span>权限</span><strong>{permissionFor(generated.clientStage).title}</strong></div></div>
          <div className="camp-proposal-pages">{PROPOSAL_PAGES.map((page) => <article key={page.number} className={page.ready ? "is-structured" : "is-missing"}><div><span>{page.number}</span><small>{page.ready ? "内容框架已生成" : "待专业资料"}</small></div><h3>{page.title}</h3><p>{pageCopy(page.number, generated)}</p><footer>{page.redline}</footer></article>)}</div>
          <div className="camp-generated-warning"><strong>系统判断</strong><p>当前版本只完成结构化内容框架。缺平面图、外观、核心空间、团队信息和 3D 漫游，不满足外部正式展示与母版冻结条件。</p></div>
        </section>
      ) : null}
    </div>
  );
}
