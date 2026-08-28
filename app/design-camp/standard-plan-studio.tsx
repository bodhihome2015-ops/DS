"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createRecord,
  getRecords,
  isStoredFile,
  uploadFile,
  type BusinessRecord,
} from "@/app/lib/records";
import { PROPOSAL_PAGES } from "./data";

type SourceCategory =
  | "base"
  | "site"
  | "plan"
  | "logic"
  | "exterior"
  | "interior"
  | "technical"
  | "model"
  | "team"
  | "commercial";

type CopyAnalysis = {
  headline: string;
  positioning: string;
  narrative: string;
  targetCustomer: string;
  designHighlights: string[];
  evidenceSummary: string;
  adjustmentBoundary: string;
  riskNotes: string[];
};

export type StandardPlanDraft = {
  productId: string;
  productName: string;
  version: string;
  width: string;
  depth: string;
  floors: string;
  area: string;
  family: string;
  style: string;
  region: string;
  orientation: string;
  road: string;
  designIntent: string;
  keyNeeds: string;
  highlights: string;
  materials: string;
  fit: string;
  adjustable: string;
  team: string;
  modelLink: string;
  priceBoundary: string;
  deliveryBoundary: string;
};

type StandardPlanStudioProps = {
  onProductCreated?: () => void;
};

const SOURCE_GUIDE: Array<{
  id: SourceCategory;
  label: string;
  minimum: string;
  formats: string;
  analysis: string;
  pages: string;
}> = [
  { id: "base", label: "01 产品基础", minimum: "编号、版本、宅基地尺寸、层数、建面、地区、家庭模型", formats: "任务书 / Excel / PDF", analysis: "校对产品定位、参数一致性与命名", pages: "01 / 04 / 12" },
  { id: "site", label: "02 基地证据", minimum: "红线、朝向、道路、入口、四邻、退界及现场照片", formats: "测绘 PDF / CAD / 照片", analysis: "识别已核验条件与仍需踏勘内容", pages: "03" },
  { id: "plan", label: "03 平面图纸", minimum: "各层尺寸平面、面积、房间名、家具、门窗和楼梯", formats: "CAD / PDF / PNG", analysis: "提炼功能关系、动线与可讲解亮点", pages: "07 / 08 / 09" },
  { id: "logic", label: "04 设计逻辑", minimum: "家庭画像、关键需求、设计命题、取舍与场景说明", formats: "Word / PPT / 文字摘要", analysis: "把设计判断改写为客户能理解的生活语言", pages: "04 / 05 / 06 / 09" },
  { id: "exterior", label: "05 建筑外观", minimum: "主视觉、正立面、主要侧立面、鸟瞰及材料方向", formats: "JPG / PNG / PDF", analysis: "形成风格、比例、入口与材料叙述", pages: "01 / 10" },
  { id: "interior", label: "06 核心空间", minimum: "客厅、餐厨、主卧、老人房、楼梯厅或庭院 4–6 张", formats: "JPG / PNG / PDF", analysis: "统一内外设计语言与生活场景说明", pages: "11" },
  { id: "technical", label: "07 技术依据", minimum: "结构体系、节能、设备、材料和当地规范适用边界", formats: "说明书 / 图纸 / PDF", analysis: "区分设计主张、专业结论和待审核事项", pages: "全案背书" },
  { id: "model", label: "08 3D / 漫游", minimum: "可访问模型、漫游链接或二维码，并完成销售端实测", formats: "SU / MP4 / URL / 二维码", analysis: "生成观看引导和讲解顺序", pages: "12" },
  { id: "team", label: "09 团队信息", minimum: "主设计师、协同角色、擅长领域、代表项目和设计主张", formats: "Word / PDF / 图片", analysis: "突出解决问题的能力，不堆砌空洞头衔", pages: "02" },
  { id: "commercial", label: "10 商务边界", minimum: "适配条件、可调整项、价格口径、工期条件、交付和质保", formats: "正式口径 / 合同模板", analysis: "删除过度承诺，形成明确下一步动作", pages: "12" },
];

const INITIAL_DRAFT: StandardPlanDraft = {
  productId: "BD-2115-01",
  productName: "合院序厅 · 多代共居",
  version: "V0.1-DRAFT",
  width: "21",
  depth: "15",
  floors: "2",
  area: "250",
  family: "5–7 人三代共居家庭",
  style: "现代新中式",
  region: "待核验",
  orientation: "待现场确认",
  road: "待踏勘确认",
  designIntent: "",
  keyNeeds: "首层长辈生活、独立餐厨、家庭共享、会客礼序、成长弹性",
  highlights: "",
  materials: "",
  fit: "接近 21×15m 的宅基地；三代共居；需要首层老人房",
  adjustable: "卧室数量、厨房开合、入口、局部院落与材料方向",
  team: "",
  modelLink: "",
  priceBoundary: "待财务与工程确认正式口径",
  deliveryBoundary: "提案用于产品匹配；施工前必须完成现场、建筑、结构、设备与当地规范审核",
};

const HIGH_RISK_CLAIMS = ["最好", "最优", "绝对", "永久", "零甲醛", "百分百", "100%", "无风险", "一定能"];

function splitList(value: string) {
  return value
    .split(/[；;、\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function sourceCategory(record: BusinessRecord) {
  const category = record.data.category;
  return typeof category === "string" ? category : "";
}

function sourceSummary(record: BusinessRecord) {
  const summary = record.data.summary;
  return typeof summary === "string" ? summary : "";
}

function buildAnalysis(draft: StandardPlanDraft, sources: BusinessRecord[]): CopyAnalysis {
  const needs = splitList(draft.keyNeeds);
  const suppliedHighlights = splitList(draft.highlights);
  const designHighlights = suppliedHighlights.slice(0, 4);
  while (designHighlights.length < 4) designHighlights.push(`待用图纸与场景证据补充亮点 ${designHighlights.length + 1}`);

  const sourceNotes = sources.map(sourceSummary).filter(Boolean);
  const allCopy = [draft.designIntent, draft.keyNeeds, draft.highlights, draft.priceBoundary, draft.deliveryBoundary, ...sourceNotes].join(" ");
  const flagged = HIGH_RISK_CLAIMS.filter((claim) => allCopy.includes(claim));
  const riskNotes = [
    ...(flagged.length ? [`发现高风险承诺词：${flagged.join("、")}；正式对外前应删除或补充可核验证据。`] : []),
    ...(!draft.designIntent.trim() ? ["核心设计命题尚未填写，当前文案不能代替主设计师判断。"] : []),
    ...(!draft.team.trim() ? ["主设计师与协同团队未确认，团队页不可正式发布。"] : []),
    ...(!draft.modelLink.trim() ? ["3D / 漫游入口未提供，销售现场讲解链路不完整。"] : []),
  ];

  return {
    headline: `${draft.productName || "待命名产品"}｜为${draft.family || "目标家庭"}组织日常与相聚`,
    positioning: `${draft.width || "待补"}×${draft.depth || "待补"}m 宅基地 · ${draft.floors || "待补"}层 · 约${draft.area || "待补"}㎡ · ${draft.style || "风格待补"}`,
    narrative: draft.designIntent.trim()
      ? draft.designIntent.trim()
      : `当前已记录${needs.length ? needs.join("、") : "家庭需求"}，但尚缺主设计师确认的核心设计命题。提案应先讲生活问题，再用平面、动线和空间证据回答。`,
    targetCustomer: `适合：${draft.fit || "待补充适配宅基地、家庭与预算条件"}。`,
    designHighlights,
    evidenceSummary: sourceNotes.length
      ? `已归集 ${sources.length} 份资料；可用于文案的摘要包括：${sourceNotes.slice(0, 4).join("；")}`
      : `已归集 ${sources.length} 份资料，但尚未提供可引用摘要。图纸与图片内容需要设计师确认后再写成事实。`,
    adjustmentBoundary: `可评估调整：${draft.adjustable || "待定义"}。${draft.deliveryBoundary || "重大变更必须升级版本并重新审核。"}`,
    riskNotes: riskNotes.length ? riskNotes : ["未发现明显绝对化承诺；仍需逐项核验尺寸、图片版权、商务口径与专业结论。"],
  };
}

function pageCopy(number: string, draft: StandardPlanDraft, analysis: CopyAnalysis) {
  const highlights = analysis.designHighlights;
  const copy: Record<string, string> = {
    "01": `${analysis.headline}。${analysis.positioning}。版本 ${draft.version || "待补"}。`,
    "02": draft.team ? `${draft.team}。团队介绍必须说明各自负责解决的问题与审核责任。` : "主设计师与协同团队待确认；未确认前不使用泛化头衔占位。",
    "03": `适配 ${draft.width || "待补"}×${draft.depth || "待补"}m 宅基地；地区：${draft.region || "待补"}；朝向：${draft.orientation || "待补"}；道路与入口：${draft.road || "待补"}。所有条件以测绘、审批和踏勘为准。`,
    "04": `目标家庭：${draft.family || "待补"}。重点生活需求：${draft.keyNeeds || "待补"}。`,
    "05": `${analysis.narrative} 核心亮点：${highlights.join("；")}。`,
    "06": "从入口礼序、长幼关系、动静、公私、洁污、采光和通风七个维度解释空间；传统经验只作设计参考，不作绝对化承诺。",
    "07": `一层平面应回答首层高频生活：${draft.keyNeeds || "待补"}。必须配尺寸、面积、家具和编号亮点。`,
    "08": `其余楼层承接私密休息与成长弹性。总层数 ${draft.floors || "待补"} 层，总建面约 ${draft.area || "待补"}㎡，以正式设计复核为准。`,
    "09": "分别说明主人、老人、孩子、访客与家务动线；每条分析必须能在平面图上定位，并对应真实生活场景。",
    "10": `${draft.style || "待补风格"}的外观表达应统一入口、比例、门窗与材料。材料方向：${draft.materials || "待效果与工程资料确认"}。`,
    "11": "用客厅、餐厨、主卧、老人房、楼梯厅与庭院 4–6 张图证明空间体验；禁止用无关参考图冒充项目成果。",
    "12": `${analysis.targetCustomer} ${analysis.adjustmentBoundary} 3D / 漫游：${draft.modelLink || "待上传"}。价格：${draft.priceBoundary || "待正式确认"}。`,
  };
  return copy[number] ?? "待补充。";
}

function formatBytes(size: number) {
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function parseJson<T>(value: unknown): T | null {
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function ExternalPlanProposal({ record }: { record: BusinessRecord }) {
  const draft = parseJson<StandardPlanDraft>(record.data.draftJson);
  const analysis = parseJson<CopyAnalysis>(record.data.analysisJson);
  if (!draft || !analysis) return null;

  return (
    <section className="camp-external-proposal" aria-labelledby={`external-plan-${record.id}`}>
      <header className="camp-external-proposal__cover">
        <div><p className="camp-kicker">BODHI STANDARD HOME / 标准住宅提案</p><h2 id={`external-plan-${record.id}`}>{draft.productName}</h2><p>{analysis.headline}</p></div>
        <dl><div><dt>产品编号</dt><dd>{draft.productId}</dd></div><div><dt>版本</dt><dd>{draft.version}</dd></div><div><dt>宅基地</dt><dd>{draft.width}×{draft.depth}m</dd></div><div><dt>建面 / 层数</dt><dd>约 {draft.area}㎡ / {draft.floors} 层</dd></div></dl>
      </header>
      <div className="camp-external-proposal__summary"><article><span>01</span><h3>为谁设计</h3><p>{analysis.targetCustomer}</p></article><article><span>02</span><h3>如何解决</h3><p>{analysis.narrative}</p></article><article><span>03</span><h3>可调整边界</h3><p>{analysis.adjustmentBoundary}</p></article></div>
      <div className="camp-proposal-pages camp-proposal-pages--external">
        {PROPOSAL_PAGES.map((page) => <article className="is-structured" key={page.number}><div><span>{page.number}</span><small>对外展示页</small></div><h3>{page.title}</h3><p>{pageCopy(page.number, draft, analysis)}</p><footer><strong>证据要求</strong>{page.redline}</footer></article>)}
      </div>
      <footer className="camp-external-proposal__footer"><strong>使用边界</strong><p>{draft.deliveryBoundary}；最终面积、造价、工期与施工范围以现场、正式图纸、报价和合同为准。</p><button className="camp-button camp-button--light" type="button" onClick={() => window.print()}>打印 / 导出完整提案</button></footer>
    </section>
  );
}

export function StandardPlanStudio({ onProductCreated }: StandardPlanStudioProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<StandardPlanDraft>(INITIAL_DRAFT);
  const [sources, setSources] = useState<BusinessRecord[]>([]);
  const [products, setProducts] = useState<BusinessRecord[]>([]);
  const [category, setCategory] = useState<SourceCategory>("base");
  const [files, setFiles] = useState<File[]>([]);
  const [summary, setSummary] = useState("");
  const [analysis, setAnalysis] = useState<CopyAnalysis | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<BusinessRecord | null>(null);
  const [reviewer, setReviewer] = useState("");
  const [jointApproval, setJointApproval] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadWorkspace = useCallback(async () => {
    const [nextSources, nextProducts] = await Promise.all([
      getRecords("design-camp-standard-source"),
      getRecords("design-camp-standard-product"),
    ]);
    setSources(nextSources);
    setProducts(nextProducts);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getRecords("design-camp-standard-source"),
      getRecords("design-camp-standard-product"),
    ])
      .then(([nextSources, nextProducts]) => {
        if (!active) return;
        setSources(nextSources);
        setProducts(nextProducts);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "标准户型工作区加载失败");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const covered = useMemo(() => new Set(sources.map(sourceCategory).filter(Boolean)), [sources]);
  const missing = SOURCE_GUIDE.filter((item) => !covered.has(item.id));
  const criticalFieldsReady = Boolean(draft.productId && draft.productName && draft.width && draft.depth && draft.floors && draft.area && draft.family && draft.designIntent && draft.team && draft.modelLink);
  const publishable = missing.length === 0 && criticalFieldsReady && Boolean(analysis);

  const updateDraft = (key: keyof StandardPlanDraft, value: string) => setDraft((current) => ({ ...current, [key]: value }));

  const handleUpload = async () => {
    if (!files.length) {
      setError("请先选择至少一个资料文件。");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      for (const file of files) {
        const stored = await uploadFile(file, { projectKey: "design-camp" });
        const plainText = /\.(txt|md|csv|json)$/i.test(file.name) ? (await file.text()).slice(0, 12000) : "";
        await createRecord({
          entityId: "design-camp-standard-source",
          title: file.name,
          status: "已归类",
          projectKey: "design-camp",
          data: {
            file: stored,
            category,
            summary: summary.trim() || plainText || "未提供文字摘要，待设计师阅读原文件后补录",
            textExtraction: plainText ? "已读取纯文本" : "需人工阅读图纸 / 图片 / PDF / Office 内容",
          },
        });
      }
      await loadWorkspace();
      setFiles([]);
      setSummary("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setMessage(`已上传并归类 ${files.length} 个文件；请继续补齐缺项或生成文案分析。`);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "标准户型资料上传失败");
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyze = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const nextAnalysis = buildAnalysis(draft, sources);
      await createRecord({
        entityId: "design-camp-standard-analysis",
        title: `${draft.productId || "待编号"} 标准户型文案分析`,
        status: "文案待评审",
        projectKey: "design-camp",
        data: {
          productId: draft.productId,
          version: draft.version,
          coverage: `${covered.size}/${SOURCE_GUIDE.length}`,
          missing: missing.map((item) => item.label).join("；") || "无",
          draftJson: JSON.stringify(draft),
          analysisJson: JSON.stringify(nextAnalysis),
        },
      });
      setAnalysis(nextAnalysis);
      setSelectedProduct(null);
      setMessage("已生成证据约束下的文案分析与 12 页提案草稿；未核验内容仍明确标记为待补。 ");
    } catch (analysisError) {
      setError(analysisError instanceof Error ? analysisError.message : "文案分析保存失败");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (freeze: boolean) => {
    if (!analysis) {
      setError("请先生成文案分析。");
      return;
    }
    if (freeze && (!publishable || !jointApproval || !reviewer.trim())) {
      setError("冻结入库前必须补齐全部资料、关键字段、联合评审确认和评审人。");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await createRecord({
        entityId: "design-camp-standard-product",
        title: `${draft.productId} ${draft.productName}`,
        status: freeze ? "已冻结" : "待集中评审",
        projectKey: "design-camp",
        data: {
          productId: draft.productId,
          version: draft.version,
          reviewer: reviewer.trim() || "待指定",
          sourceCount: sources.length,
          coverage: `${covered.size}/${SOURCE_GUIDE.length}`,
          missing: missing.map((item) => item.label).join("；") || "无",
          draftJson: JSON.stringify(draft),
          analysisJson: JSON.stringify(analysis),
        },
      });
      await loadWorkspace();
      onProductCreated?.();
      setMessage(freeze ? "联合评审记录已确认，产品已冻结入库并进入客户展示库。" : "提案草稿已提交集中评审；未冻结前不会进入客户展示库。");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "提案提交失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="camp-standard-studio">
      <section className="camp-studio-status" aria-labelledby="studio-status-heading">
        <div><p className="camp-kicker">STANDARD PRODUCT STUDIO / 标准产品工作室</p><h2 id="studio-status-heading">从资料证据到完整对外提案</h2><p>上传后先判断证据覆盖，再生成客户文案与 12 页提案。系统不会把未读取的图纸、图片或未确认参数写成事实。</p></div>
        <div className="camp-studio-score"><strong>{covered.size}<small> / {SOURCE_GUIDE.length}</small></strong><span>资料类别已覆盖</span><small>{publishable ? "具备入库条件" : `仍缺 ${missing.length} 类资料或关键字段`}</small></div>
      </section>

      <section className="camp-studio-flow" aria-label="标准户型生产流程"><ol><li className="is-active"><b>01</b><span>资料归集</span></li><li><b>02</b><span>文案分析</span></li><li><b>03</b><span>12 页提案</span></li><li><b>04</b><span>联合评审</span></li><li><b>05</b><span>冻结入库</span></li></ol></section>

      <section className="camp-page-section" aria-labelledby="source-guide-heading">
        <div className="camp-section-heading"><div><p className="camp-kicker">UPLOAD GUIDE / 上传资料指引</p><h2 id="source-guide-heading">十类资料，对应十二页提案</h2></div><p>文件名建议：产品编号_资料类别_内容_日期_版本，例如 BD-2115-01_平面_一层_20260828_V03.pdf。</p></div>
        <div className="camp-source-guide">{SOURCE_GUIDE.map((item) => <article className={covered.has(item.id) ? "is-covered" : ""} key={item.id}><header><span>{covered.has(item.id) ? "✓" : "○"}</span><h3>{item.label}</h3><small>{covered.has(item.id) ? "已有资料" : "待上传"}</small></header><dl><div><dt>最低内容</dt><dd>{item.minimum}</dd></div><div><dt>推荐格式</dt><dd>{item.formats}</dd></div><div><dt>文案分析</dt><dd>{item.analysis}</dd></div><div><dt>用于提案</dt><dd>{item.pages}</dd></div></dl></article>)}</div>
      </section>

      <section className="camp-page-section camp-section--paper camp-studio-upload" aria-labelledby="studio-upload-heading">
        <div><p className="camp-kicker">EVIDENCE INTAKE / 资料入库</p><h2 id="studio-upload-heading">上传并告诉系统“这份资料证明什么”</h2><p>纯文本、CSV、Markdown 可直接读取前 12,000 字；PDF、PPT、Word、CAD 与图片请同时填写关键标注或摘要，避免系统凭文件名猜内容。</p></div>
        <div className="camp-studio-upload__form">
          <label><span>资料类别</span><select value={category} onChange={(event) => setCategory(event.target.value as SourceCategory)}>{SOURCE_GUIDE.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
          <label><span>选择资料文件 <em>单个不超过 10 MB</em></span><input ref={fileInputRef} type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.json,.jpg,.jpeg,.png,.webp,.dwg,.dxf,.skp,.zip,.mp4" onChange={(event) => setFiles(Array.from(event.target.files ?? []))} /><small>{files.length ? `已选择 ${files.length} 个文件` : "支持多选；大模型、视频或成套文件建议压缩后分批上传"}</small></label>
          <label className="camp-field--wide"><span>资料摘要 / 可引用文字 <em>强烈建议填写</em></span><textarea rows={5} value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="例如：一层平面已标注轴线尺寸；老人房位于东南侧，距公卫约 3m；该结论已由主设计师 2026-08-28 确认。" /></label>
          <div className="camp-field--wide camp-form-actions"><button className="camp-button" type="button" disabled={busy} onClick={() => void handleUpload()}>{busy ? "处理中…" : "上传并归入证据库"}</button></div>
        </div>
      </section>

      {error ? <p className="camp-inline-error" role="alert">{error}</p> : null}
      {message ? <p className="camp-success" role="status">{message}</p> : null}

      <section className="camp-page-section camp-studio-evidence" aria-labelledby="evidence-list-heading">
        <div className="camp-section-heading"><div><p className="camp-kicker">SOURCE REGISTER / 资料台账</p><h2 id="evidence-list-heading">已上传资料与分析边界</h2></div><p>{loading ? "正在读取…" : `${sources.length} 份文件 · ${covered.size} 类证据`}</p></div>
        {!loading && sources.length === 0 ? <div className="camp-library-empty camp-library-empty--compact"><span>＋</span><h3>还没有标准户型资料</h3><p>按上方十类清单上传第一批文件。</p></div> : <div className="camp-evidence-list">{sources.map((record) => { const file = record.data.file; const guide = SOURCE_GUIDE.find((item) => item.id === sourceCategory(record)); return <article key={record.id}><span>{guide?.label ?? "未分类"}</span><strong>{isStoredFile(file) ? file.name : record.title}</strong><p>{sourceSummary(record)}</p>{isStoredFile(file) ? <a href={file.url} target="_blank" rel="noreferrer">查看原文件 · {formatBytes(file.size)}</a> : null}</article>; })}</div>}
      </section>

      <section className="camp-page-section camp-section--paper" aria-labelledby="copy-input-heading">
        <div className="camp-section-heading"><div><p className="camp-kicker">COPY BRIEF / 文案分析输入</p><h2 id="copy-input-heading">先写可证明的事实，再生成客户语言</h2></div><p>带“待确认”的内容可以保留，但冻结入库前必须清零。</p></div>
        <div className="camp-studio-brief">
          <fieldset><legend>产品身份与适配</legend><div className="camp-studio-fields"><label><span>产品编号</span><input value={draft.productId} onChange={(event) => updateDraft("productId", event.target.value)} /></label><label><span>产品名称</span><input value={draft.productName} onChange={(event) => updateDraft("productName", event.target.value)} /></label><label><span>版本号</span><input value={draft.version} onChange={(event) => updateDraft("version", event.target.value)} /></label><label><span>适用地区</span><input value={draft.region} onChange={(event) => updateDraft("region", event.target.value)} /></label><label><span>面宽（m）</span><input inputMode="decimal" value={draft.width} onChange={(event) => updateDraft("width", event.target.value)} /></label><label><span>进深（m）</span><input inputMode="decimal" value={draft.depth} onChange={(event) => updateDraft("depth", event.target.value)} /></label><label><span>层数</span><input inputMode="numeric" value={draft.floors} onChange={(event) => updateDraft("floors", event.target.value)} /></label><label><span>目标建面（㎡）</span><input inputMode="decimal" value={draft.area} onChange={(event) => updateDraft("area", event.target.value)} /></label><label><span>家庭模型</span><input value={draft.family} onChange={(event) => updateDraft("family", event.target.value)} /></label><label><span>风格方向</span><input value={draft.style} onChange={(event) => updateDraft("style", event.target.value)} /></label><label><span>朝向</span><input value={draft.orientation} onChange={(event) => updateDraft("orientation", event.target.value)} /></label><label><span>道路 / 入口</span><input value={draft.road} onChange={(event) => updateDraft("road", event.target.value)} /></label></div></fieldset>
          <fieldset><legend>设计判断与客户语言</legend><div className="camp-studio-fields"><label className="camp-field--wide"><span>核心设计命题 <em>由主设计师确认</em></span><textarea rows={4} value={draft.designIntent} onChange={(event) => updateDraft("designIntent", event.target.value)} placeholder="不是描述有什么房间，而是说明这个家庭最需要解决什么，以及平面如何回答。" /></label><label className="camp-field--wide"><span>关键生活需求</span><textarea rows={3} value={draft.keyNeeds} onChange={(event) => updateDraft("keyNeeds", event.target.value)} /></label><label className="camp-field--wide"><span>四个可讲解亮点</span><textarea rows={3} value={draft.highlights} onChange={(event) => updateDraft("highlights", event.target.value)} placeholder="用分号分隔；每条都应能被图纸、图片或场景证明。" /></label><label><span>适合谁</span><textarea rows={4} value={draft.fit} onChange={(event) => updateDraft("fit", event.target.value)} /></label><label><span>可调整项</span><textarea rows={4} value={draft.adjustable} onChange={(event) => updateDraft("adjustable", event.target.value)} /></label><label><span>材料方向</span><textarea rows={4} value={draft.materials} onChange={(event) => updateDraft("materials", event.target.value)} /></label><label><span>设计与协同团队</span><textarea rows={4} value={draft.team} onChange={(event) => updateDraft("team", event.target.value)} /></label><label><span>3D / 漫游链接</span><input value={draft.modelLink} onChange={(event) => updateDraft("modelLink", event.target.value)} placeholder="https://…" /></label><label><span>价格口径</span><input value={draft.priceBoundary} onChange={(event) => updateDraft("priceBoundary", event.target.value)} /></label><label className="camp-field--wide"><span>交付与专业边界</span><textarea rows={3} value={draft.deliveryBoundary} onChange={(event) => updateDraft("deliveryBoundary", event.target.value)} /></label></div></fieldset>
          <div className="camp-studio-analyze"><div><strong>文案生成原则</strong><p>只使用结构化输入与资料摘要；检测绝对化承诺；将事实、推断、待核验项分开表达。</p></div><button className="camp-button" type="button" disabled={busy} onClick={() => void handleAnalyze()}>{busy ? "处理中…" : "生成文案分析与 12 页提案"}</button></div>
        </div>
      </section>

      {analysis ? <section className="camp-page-section camp-copy-analysis" aria-labelledby="copy-analysis-heading"><div className="camp-section-heading"><div><p className="camp-kicker">COPY ANALYSIS / 文案分析</p><h2 id="copy-analysis-heading">客户看到价值，团队看到证据与风险</h2></div><p>这是工作底稿，不自动等于专业审核结论。</p></div><div className="camp-copy-analysis__grid"><article className="is-primary"><span>对外主张</span><h3>{analysis.headline}</h3><p>{analysis.positioning}</p></article><article><span>核心叙述</span><p>{analysis.narrative}</p></article><article><span>证据摘要</span><p>{analysis.evidenceSummary}</p></article><article><span>适配边界</span><p>{analysis.targetCustomer} {analysis.adjustmentBoundary}</p></article><article className="is-risk"><span>文案风险</span><ul>{analysis.riskNotes.map((note) => <li key={note}>{note}</li>)}</ul></article></div></section> : null}

      {analysis ? <section className="camp-page-section camp-section--paper" aria-labelledby="proposal-preview-heading"><div className="camp-section-heading"><div><p className="camp-kicker">12-PAGE PROPOSAL / 对外提案预览</p><h2 id="proposal-preview-heading">一套产品，一套完整叙事</h2></div><button className="camp-button camp-button--quiet" type="button" onClick={() => window.print()}>打印 / 导出 PDF</button></div><div className="camp-proposal-pages">{PROPOSAL_PAGES.map((page) => { const requirementMap: Partial<Record<string, SourceCategory[]>> = { "01": ["base", "exterior"], "02": ["team"], "03": ["site"], "04": ["base", "logic"], "05": ["logic"], "06": ["logic", "technical"], "07": ["plan"], "08": ["plan"], "09": ["plan", "logic"], "10": ["exterior"], "11": ["interior"], "12": ["model", "commercial"] }; const ready = (requirementMap[page.number] ?? []).every((item) => covered.has(item)); return <article key={page.number} className={ready ? "is-structured" : "is-missing"}><div><span>{page.number}</span><small>{ready ? "资料已覆盖" : "仍缺证据"}</small></div><h3>{page.title}</h3><p>{pageCopy(page.number, draft, analysis)}</p><footer><strong>发布红线</strong>{page.redline}</footer></article>; })}</div></section> : null}

      <section className="camp-page-section camp-studio-review" aria-labelledby="studio-review-heading"><div><p className="camp-kicker">REVIEW & FREEZE / 评审与入库</p><h2 id="studio-review-heading">草稿可以评审，只有证据齐全才能对外</h2><p>{publishable ? "资料与关键字段已满足系统门槛；完成联合评审记录后可冻结入库。" : `当前阻塞：${missing.map((item) => item.label).join("、") || "关键字段或文案分析未完成"}。`}</p><div className="camp-review-confirm"><label><span>联合评审人</span><input value={reviewer} onChange={(event) => setReviewer(event.target.value)} placeholder="设计 / 工程 / 商务负责人" /></label><label><input type="checkbox" checked={jointApproval} onChange={(event) => setJointApproval(event.target.checked)} /><span>已核对图纸、效果、图片版权、专业边界、商务口径与版本号</span></label></div></div><div><button className="camp-button camp-button--quiet" type="button" disabled={busy || !analysis} onClick={() => void handleSubmit(false)}>提交集中评审</button><button className="camp-button camp-button--light" type="button" disabled={busy || !publishable || !jointApproval || !reviewer.trim()} onClick={() => void handleSubmit(true)}>冻结并进入客户展示库</button></div></section>

      <section className="camp-page-section" aria-labelledby="product-register-heading"><div className="camp-section-heading"><div><p className="camp-kicker">PRODUCT REGISTER / 产品台账</p><h2 id="product-register-heading">已生成的标准户型版本</h2></div><p>{products.filter((item) => item.status === "已冻结").length} 套已冻结 · {products.filter((item) => item.status !== "已冻结").length} 套待评审</p></div>{products.length === 0 ? <div className="camp-library-empty camp-library-empty--compact"><h3>尚未生成产品版本</h3><p>完成文案分析后可先提交评审。</p></div> : <div className="camp-product-register">{products.map((record) => <button type="button" key={record.id} onClick={() => setSelectedProduct(record)}><span className={record.status === "已冻结" ? "is-frozen" : ""}>{record.status}</span><strong>{record.title}</strong><small>{String(record.data.version || "版本待补")} · {String(record.data.coverage || "覆盖待统计")}</small><b>打开提案 ↗</b></button>)}</div>}</section>

      {selectedProduct ? <ExternalPlanProposal record={selectedProduct} /> : null}
    </div>
  );
}
