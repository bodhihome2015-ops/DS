"use client";

import { FormEvent, useState } from "react";
import { createRecord, uploadFile, type StoredFile } from "@/app/lib/records";
import { PRODUCT_DRAFT, PROPOSAL_PAGES } from "./data";
import type { GeneratedBrief } from "./types";

const INITIAL_BRIEF: GeneratedBrief = {
  productId: PRODUCT_DRAFT.id,
  clientName: "",
  clientStage: "二级｜高意向客户",
  contact: "",
  projectAddress: "",
  site: "",
  siteUsable: "",
  orientation: "",
  targetArea: "",
  targetStart: "",
  floors: "2",
  family: "",
  lifestyle: "",
  bedrooms: "5",
  bathrooms: "3",
  style: "现代新中式",
  budget: "",
  budgetScope: "",
  decisionStatus: "家庭意见待统一",
  structureStandard: "",
  packageStandard: "",
  finishStandard: "",
  floor1Needs: "",
  floor2Needs: "",
  otherFloorNeeds: "",
  siteExisting: "",
  siteContext: "",
  siteAccess: "",
  siteUtilities: "",
  approvalStatus: "尚未确认",
  redlineSetback: "",
  neighborCoordination: "",
  constructionScope: "",
  changeNotes: "",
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
    "03": `${brief.projectAddress || "项目地址待补"}；基地 ${brief.site || "待补"}，可用范围 ${brief.siteUsable || "待测绘"}；${brief.orientation || "朝向 / 道路待补"}。周边、现状、退界与入口以专业核验结果为准。`,
    "04": `${brief.family || "家庭结构待补"}；目标 ${brief.bedrooms} 卧 / ${brief.bathrooms} 卫，建筑面积 ${brief.targetArea || "待确认"}。重点需求：${brief.mustHaves || "待补"}。${brief.lifestyle ? `生活方式：${brief.lifestyle}。` : ""}`,
    "05": "以代际可达、共享中心、动静分区、院落关系与成长弹性作为核心命题，具体判断随专业设计更新。",
    "06": "入口礼序、长幼关系、餐厨位置、采光通风与洁污动线以现代空间逻辑解释，不作迷信化承诺。",
    "07": "一层平面待主设计师基于现场与需求完成；正式页需含尺寸、面积、家具与 5 个编号亮点。",
    "08": `${brief.floors} 层住宅的其余楼层待统一深化。首层：${brief.floor1Needs || "空间清单待补"}；二层：${brief.floor2Needs || "空间清单待补"}。`,
    "09": "将补充主人、老人、孩子、访客与家务五类真实动线，以及动静、公私、洁污关系。",
    "10": `${brief.style} 外观方向；正立面、主要侧立面、鸟瞰与材料方向待视觉团队完成。`,
    "11": "客厅、餐厨、主卧、老人房、楼梯厅与庭院效果待生成并由主设计师校核一致性。",
    "12": `适配 ${brief.site || "待确认宅基地"}、${brief.family || "待确认家庭"}；预算 ${brief.budget || "待确认"}${brief.budgetScope ? `（${brief.budgetScope}）` : ""}。报建状态：${brief.approvalStatus}；3D 漫游与可调整项待评审后开放。`,
  };
  return copies[pageNumber];
}

export function ProposalGenerator({ publicMode = false }: { publicMode?: boolean }) {
  const [brief, setBrief] = useState(INITIAL_BRIEF);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [generated, setGenerated] = useState<GeneratedBrief | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const permission = permissionFor(brief.clientStage);
  const baseReady = Boolean(brief.site && brief.orientation && brief.family && brief.budget);
  const spaceReady = Boolean(brief.floor1Needs || brief.floor2Needs || brief.otherFloorNeeds);
  const siteReady = Boolean(brief.siteUsable && brief.siteContext && brief.approvalStatus !== "尚未确认");

  const generateProposal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const snapshot = { ...brief };
    setGenerated(snapshot);
    try {
      if (!publicMode) {
        let stored: StoredFile | null = null;
        if (attachment) stored = await uploadFile(attachment, { projectKey: "design-camp" });
        await createRecord({
          entityId: "design-camp-proposal",
          title: `${brief.clientName} · ${brief.site}`,
          status: brief.clientStage.startsWith("一级") ? "标准匹配" : "待内部评审",
          data: { ...brief, attachment: stored, baseline: PRODUCT_DRAFT.id, baselineVersion: PRODUCT_DRAFT.version },
          projectKey: "design-camp",
        });
      }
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
        <div><p className="camp-kicker">CUSTOM PROPOSAL BUILDER / 定制提案生成器</p><h1>先选产品底稿，再把客户差异变成一份可评审提案</h1><p>{publicMode ? "公开模式只在当前浏览器生成预览，不上传联系方式、地址或需求；刷新页面后内容不会保留。" : "生成的是销售沟通与内部协同版本，不自动代替专业设计、结构审核、正式报价或施工图。"}</p></div>
        <div className="camp-builder-steps" aria-label="生成步骤"><span className="is-active">1 需求</span><span>2 准入</span><span>3 生成</span><span>4 评审</span></div>
      </section>

      <section className="camp-builder-layout">
        <form className="camp-builder-form" onSubmit={generateProposal}>
          <div className="camp-builder-form__heading"><div><p className="camp-kicker">CLIENT BRIEF</p><h2>客户与宅基地信息</h2></div><span>带 * 为必填</span></div>
          <fieldset className="camp-brief-section camp-field--wide">
            <legend><span>01</span><strong>基础需求</strong><small>保留现有字段，并补充联系、地址、面积、时间与标准</small></legend>
            <div className="camp-brief-grid">
              <label className="camp-field--wide"><span>基准产品</span><select value={brief.productId} onChange={(event) => setBrief({ ...brief, productId: event.target.value })}><option value={PRODUCT_DRAFT.id}>{PRODUCT_DRAFT.id} · {PRODUCT_DRAFT.name}（候选草案）</option><option value="NONE">未匹配标准产品</option></select></label>
              <label><span>客户称呼 *</span><input required value={brief.clientName} onChange={(event) => setBrief({ ...brief, clientName: event.target.value })} placeholder="例：李先生" /></label>
              <label><span>客户阶段 *</span><select value={brief.clientStage} onChange={(event) => setBrief({ ...brief, clientStage: event.target.value })}><option>一级｜普通客户</option><option>二级｜高意向客户</option><option>三级｜准签约客户</option></select></label>
              <label><span>联系方式 <em>建议补充</em></span><input value={brief.contact} onChange={(event) => setBrief({ ...brief, contact: event.target.value })} placeholder="手机号 / 微信，按内部权限保存" /></label>
              <label><span>项目地址 <em>建议补充</em></span><input value={brief.projectAddress} onChange={(event) => setBrief({ ...brief, projectAddress: event.target.value })} placeholder="区县、镇、村；门牌可后补" /></label>
              <label><span>面宽 × 进深 *</span><input required value={brief.site} onChange={(event) => setBrief({ ...brief, site: event.target.value })} placeholder="例：东西 21m × 南北 15m" /></label>
              <label><span>朝向 / 道路 *</span><input required value={brief.orientation} onChange={(event) => setBrief({ ...brief, orientation: event.target.value })} placeholder="例：坐北朝南，南侧临路" /></label>
              <label><span>需求层数 *</span><select value={brief.floors} onChange={(event) => setBrief({ ...brief, floors: event.target.value })}><option>1</option><option>2</option><option>3</option><option>其他</option></select></label>
              <label><span>需求建筑面积 <em>建议补充</em></span><input value={brief.targetArea} onChange={(event) => setBrief({ ...brief, targetArea: event.target.value })} placeholder="例：约 280㎡，以审批为准" /></label>
              <label><span>家庭结构 *</span><input required value={brief.family} onChange={(event) => setBrief({ ...brief, family: event.target.value })} placeholder="例：5口三代，老人2、孩子1" /></label>
              <label><span>计划开工时间 <em>建议补充</em></span><input value={brief.targetStart} onChange={(event) => setBrief({ ...brief, targetStart: event.target.value })} placeholder="例：2027 年春季 / 未确定" /></label>
              <label><span>卧室 *</span><input required type="number" min="1" max="12" value={brief.bedrooms} onChange={(event) => setBrief({ ...brief, bedrooms: event.target.value })} /></label>
              <label><span>卫生间 *</span><input required type="number" min="1" max="8" value={brief.bathrooms} onChange={(event) => setBrief({ ...brief, bathrooms: event.target.value })} /></label>
              <label><span>目标风格 *</span><select value={brief.style} onChange={(event) => setBrief({ ...brief, style: event.target.value })}><option>现代新中式</option><option>现代简约</option><option>传统中式</option><option>其他</option></select></label>
              <label><span>预算区间 *</span><input required value={brief.budget} onChange={(event) => setBrief({ ...brief, budget: event.target.value })} placeholder="例：总投入 150–180 万" /></label>
              <label><span>预算包含范围 <em>建议补充</em></span><input value={brief.budgetScope} onChange={(event) => setBrief({ ...brief, budgetScope: event.target.value })} placeholder="主体 / 门窗 / 机电 / 精装 / 庭院 / 家具" /></label>
              <label><span>家庭决策状态 <em>建议补充</em></span><select value={brief.decisionStatus} onChange={(event) => setBrief({ ...brief, decisionStatus: event.target.value })}><option>家庭意见待统一</option><option>核心家庭已统一</option><option>产权人已确认</option><option>决策人与出资人均已确认</option></select></label>
              <label><span>结构标准 <em>建议补充</em></span><input value={brief.structureStandard} onChange={(event) => setBrief({ ...brief, structureStandard: event.target.value })} placeholder="例：砖混 / 框架 / 待技术判断" /></label>
              <label><span>套餐 / 交付标准 <em>建议补充</em></span><input value={brief.packageStandard} onChange={(event) => setBrief({ ...brief, packageStandard: event.target.value })} placeholder="例：主体交付 / 整体交付 / 待沟通" /></label>
              <label><span>装修标准 <em>建议补充</em></span><input value={brief.finishStandard} onChange={(event) => setBrief({ ...brief, finishStandard: event.target.value })} placeholder="毛坯 / 基础装修 / 精装 / 自装" /></label>
              <label className="camp-field--wide"><span>必须满足 *</span><textarea required rows={3} value={brief.mustHaves} onChange={(event) => setBrief({ ...brief, mustHaves: event.target.value })} placeholder="老人房、独立厨房、大客厅、车位、储藏、院落等" /></label>
            </div>
          </fieldset>

          <details className="camp-brief-section camp-field--wide" open>
            <summary><span>02</span><strong>家庭与分层空间</strong><small>建议补充 · 把房间名称写成真实使用场景</small></summary>
            <div className="camp-brief-grid">
              <label className="camp-field--wide"><span>家庭生活方式 / 关键习惯</span><textarea rows={3} value={brief.lifestyle} onChange={(event) => setBrief({ ...brief, lifestyle: event.target.value })} placeholder="例：三代同住；老人不跨层；常有 8–10 人聚餐；女主人重视中西厨分工" /></label>
              <label><span>一层空间清单</span><textarea rows={5} value={brief.floor1Needs} onChange={(event) => setBrief({ ...brief, floor1Needs: event.target.value })} placeholder="卧室、餐厅、客厅、玄关、公卫、套卫、厨房、茶室、衣帽间、车库、商用或出租等；请写数量和关系" /></label>
              <label><span>二层空间清单</span><textarea rows={5} value={brief.floor2Needs} onChange={(event) => setBrief({ ...brief, floor2Needs: event.target.value })} placeholder="卧室、儿童房、书房、储藏、露台、衣帽间、家庭厅、影音、健身、休闲等；请写数量和关系" /></label>
              <label className="camp-field--wide"><span>其他楼层 / 院落 / 商住需求</span><textarea rows={3} value={brief.otherFloorNeeds} onChange={(event) => setBrief({ ...brief, otherFloorNeeds: event.target.value })} placeholder="地下室、三层、屋面露台、前后院、停车、经营、出租、无障碍等" /></label>
            </div>
          </details>

          <details className="camp-brief-section camp-brief-section--verify camp-field--wide">
            <summary><span>03</span><strong>宅基地与周边条件</strong><small>专业核验 · 未测量或未审批时只记录线索，不写“已确认”</small></summary>
            <div className="camp-brief-grid">
              <label><span>可用建设范围 <em>专业核验</em></span><input value={brief.siteUsable} onChange={(event) => setBrief({ ...brief, siteUsable: event.target.value })} placeholder="东西 × 南北；测绘/审批来源待注明" /></label>
              <label><span>现有房屋处置 <em>专业核验</em></span><input value={brief.siteExisting} onChange={(event) => setBrief({ ...brief, siteExisting: event.target.value })} placeholder="拆除 / 保留；位置、尺寸、层数、结构" /></label>
              <label className="camp-field--wide"><span>四邻、采光、高差与周边限制 <em>专业核验</em></span><textarea rows={3} value={brief.siteContext} onChange={(event) => setBrief({ ...brief, siteContext: event.target.value })} placeholder="东南西北分别是什么；邻房高度与开窗；高差、水沟、电线、树木、坟地等" /></label>
              <label><span>现场交通与材料堆放 <em>专业核验</em></span><textarea rows={3} value={brief.siteAccess} onChange={(event) => setBrief({ ...brief, siteAccess: event.target.value })} placeholder="车辆能否进入、道路宽度、建筑垃圾与材料堆放位置" /></label>
              <label><span>给排水 / 供电 / 燃气 <em>专业核验</em></span><textarea rows={3} value={brief.siteUtilities} onChange={(event) => setBrief({ ...brief, siteUtilities: event.target.value })} placeholder="接入点、排水方向、化粪池、井、线杆或其他设施" /></label>
              <label><span>审批与手续状态 <em>专业核验</em></span><select value={brief.approvalStatus} onChange={(event) => setBrief({ ...brief, approvalStatus: event.target.value })}><option>尚未确认</option><option>正在咨询村镇</option><option>已有宅基地批准资料</option><option>已取得乡村建设规划许可</option><option>其他手续状态</option></select></label>
              <label><span>红线 / 退界 / 滴水要求 <em>专业核验</em></span><input value={brief.redlineSetback} onChange={(event) => setBrief({ ...brief, redlineSetback: event.target.value })} placeholder="仅记录主管部门、测绘或现场证据" /></label>
              <label className="camp-field--wide"><span>邻里协调与村镇特殊要求 <em>专业核验</em></span><textarea rows={3} value={brief.neighborCoordination} onChange={(event) => setBrief({ ...brief, neighborCoordination: event.target.value })} placeholder="口头承诺、通行、采光、排水、共墙等均需写清来源与待确认事项" /></label>
            </div>
          </details>

          <details className="camp-brief-section camp-field--wide">
            <summary><span>04</span><strong>实施边界与补充资料</strong><small>建议补充 · 让方案、报价与施工范围保持一致</small></summary>
            <div className="camp-brief-grid">
              <label className="camp-field--wide"><span>建造内容 / 服务范围</span><textarea rows={3} value={brief.constructionScope} onChange={(event) => setBrief({ ...brief, constructionScope: event.target.value })} placeholder="设计、报建配合、主体、门窗、机电、精装、庭院、软装分别由谁负责" /></label>
              <label className="camp-field--wide"><span>方案修改记录 / 设计约定</span><textarea rows={3} value={brief.changeNotes} onChange={(event) => setBrief({ ...brief, changeNotes: event.target.value })} placeholder="记录已确认的取舍、版本、修改原因与确认人；避免口头需求丢失" /></label>
              <label className="camp-field--wide"><span>客户原话 / 其他说明</span><textarea rows={3} value={brief.notes} onChange={(event) => setBrief({ ...brief, notes: event.target.value })} placeholder="记录使用场景与真实顾虑，不要只写功能名" /></label>
              {!publicMode ? <label className="camp-field--wide"><span>现场照片、测绘、手绘或需求附件</span><input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.dwg,.dxf,.zip" onChange={(event) => setAttachment(event.target.files?.[0] ?? null)} /><small className="camp-field-help">建议含：四邻照片、入口道路、现状房屋、尺寸草图、审批资料；单次先上传一个打包文件。</small></label> : <div className="camp-public-privacy camp-field--wide"><strong>公开预览不接收附件</strong><p>需要设计团队分析现场照片、测绘、CAD 或审批资料时，请通过博笛顾问建立受权限保护的项目后再上传。</p></div>}
            </div>
          </details>
          <div className="camp-builder-submit camp-field--wide"><button className="camp-button" type="submit" disabled={saving}>{saving ? (publicMode ? "正在生成…" : "正在生成并保存…") : brief.clientStage.startsWith("一级") ? "生成标准匹配提案" : "生成 12 页提案草稿"}</button><p>{publicMode ? "内容仅在本页生成；不会上传或保存你填写的信息。" : "系统先生成内容框架；专业图纸、效果图和 3D 入口仍需负责人补齐并审核。"}</p></div>
        </form>

        <aside className={`camp-permission-card camp-permission-card--${permission.tone}`}>
          <p className="camp-kicker">DESIGN ACCESS / 设计权限</p><span>{brief.clientStage.split("｜")[0]}</span><h2>{permission.title}</h2><p>{permission.detail}</p>
          <dl><div><dt>基础资料</dt><dd>{baseReady ? "基本齐全" : "仍有缺项"}</dd></div><div><dt>分层空间</dt><dd>{spaceReady ? "已有记录" : "建议补充"}</dd></div><div><dt>现场核验</dt><dd>{siteReady ? "已有依据" : "待专业核验"}</dd></div><div><dt>基准产品</dt><dd>{brief.productId === "NONE" ? "未匹配" : PRODUCT_DRAFT.id}</dd></div><div><dt>输出版本</dt><dd>V0.1-DRAFT</dd></div></dl>
          <ul><li>不把生成内容称为施工图</li><li>不自动承诺价格与工期</li><li>正式外发前必须内部评审</li></ul>
        </aside>
      </section>

      {error ? <p className="camp-inline-error" role="alert">{error}</p> : null}

      {generated ? (
        <section className="camp-generated" id="generated-proposal" aria-labelledby="generated-heading">
          <div className="camp-section-heading"><div><p className="camp-kicker">GENERATED DRAFT / 已生成工作底稿</p><h2 id="generated-heading">{generated.clientName}住宅设计提案 · V0.1-DRAFT</h2></div><div className="camp-generated-actions"><span>{publicMode ? "本地临时预览" : "待内部评审"}</span><button className="camp-button" type="button" onClick={() => window.print()}>打印 / 导出 PDF</button></div></div>
          <div className="camp-generated-summary"><div><span>基准产品</span><strong>{generated.productId}</strong></div><div><span>宅基地</span><strong>{generated.site}</strong></div><div><span>家庭</span><strong>{generated.family}</strong></div><div><span>权限</span><strong>{permissionFor(generated.clientStage).title}</strong></div></div>
          <div className="camp-proposal-pages">{PROPOSAL_PAGES.map((page) => <article key={page.number} className={page.ready ? "is-structured" : "is-missing"}><div><span>{page.number}</span><small>{page.ready ? "内容框架已生成" : "待专业资料"}</small></div><h3>{page.title}</h3><p>{pageCopy(page.number, generated)}</p><footer>{page.redline}</footer></article>)}</div>
          <div className="camp-generated-warning"><strong>系统判断</strong><p>当前版本只完成结构化内容框架。缺平面图、外观、核心空间、团队信息和 3D 漫游，不满足外部正式展示与母版冻结条件。</p></div>
        </section>
      ) : null}
    </div>
  );
}
