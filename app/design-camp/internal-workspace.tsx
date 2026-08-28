"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { createRecord, getRecords, uploadFile, type BusinessRecord, type StoredFile } from "@/app/lib/records";
import { INTERNAL_STAGES, LEGACY_AUDIT, PROPOSAL_PAGES, REVIEW_CHECKLIST, TASKS } from "./data";
import type { CampView } from "./types";

type InternalWorkspaceProps = { onNavigate: (view: CampView) => void };

const INITIAL_FORM = {
  projectName: "",
  clientStage: "二级｜高意向客户",
  site: "",
  orientation: "",
  family: "",
  needs: "",
  owner: "",
  due: "",
};

export function InternalWorkspace({ onNavigate }: InternalWorkspaceProps) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [records, setRecords] = useState<BusinessRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadTasks = useCallback(async () => {
    try {
      setRecords(await getRecords("design-camp-task"));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "任务加载失败");
    }
  }, []);

  useEffect(() => {
    let active = true;
    getRecords("design-camp-task")
      .then((nextRecords) => {
        if (active) setRecords(nextRecords);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "任务加载失败");
      });
    return () => {
      active = false;
    };
  }, []);

  const submitTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      let stored: StoredFile | null = null;
      if (attachment) stored = await uploadFile(attachment, { projectKey: "design-camp" });
      await createRecord({
        entityId: "design-camp-task",
        title: form.projectName,
        status: "资料待审",
        data: {
          clientStage: form.clientStage,
          site: form.site,
          orientation: form.orientation,
          family: form.family,
          needs: form.needs,
          owner: form.owner || "待指定",
          due: form.due,
          attachment: stored,
        },
        projectKey: "design-camp",
      });
      setForm(INITIAL_FORM);
      setAttachment(null);
      setShowForm(false);
      setMessage("设计任务已提交，当前进入资料完整性检查。");
      await loadTasks();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "任务提交失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="camp-page">
      <section className="camp-page-hero camp-page-hero--internal">
        <div>
          <p className="camp-kicker">INTERNAL WORKBENCH / 内部设计工作台</p>
          <h1>让每一项设计任务都有入口、负责人、版本和出口</h1>
          <p>销售提交完整资料后进入统一流程；系统汇编 12 页提案，集中评审通过才允许入库和外部展示。</p>
        </div>
        <button className="camp-button camp-button--light" type="button" onClick={() => setShowForm((value) => !value)}>
          {showForm ? "收起任务表" : "＋ 发起设计任务"}
        </button>
      </section>

      {showForm ? (
        <section className="camp-form-panel" aria-labelledby="task-form-title">
          <div className="camp-section-heading">
            <div><p className="camp-kicker">TASK INTAKE / 任务准入</p><h2 id="task-form-title">一次性提交完整设计资料</h2></div>
            <p>缺宅基地、家庭、预算或计划时间的任务只保存为草稿，不进入正式设计 SLA。</p>
          </div>
          <form className="camp-task-form" onSubmit={submitTask}>
            <label><span>项目 / 客户名称 *</span><input required value={form.projectName} onChange={(event) => setForm({ ...form, projectName: event.target.value })} placeholder="例：李先生 · 顺义两层自建房" /></label>
            <label><span>客户阶段 *</span><select value={form.clientStage} onChange={(event) => setForm({ ...form, clientStage: event.target.value })}><option>一级｜普通客户</option><option>二级｜高意向客户</option><option>三级｜准签约客户</option></select></label>
            <label><span>宅基地面宽 × 进深 *</span><input required value={form.site} onChange={(event) => setForm({ ...form, site: event.target.value })} placeholder="例：21m × 15m" /></label>
            <label><span>朝向 / 道路 *</span><input required value={form.orientation} onChange={(event) => setForm({ ...form, orientation: event.target.value })} placeholder="例：坐北朝南，南侧临路" /></label>
            <label><span>家庭结构 *</span><input required value={form.family} onChange={(event) => setForm({ ...form, family: event.target.value })} placeholder="例：老人2、夫妻2、孩子1" /></label>
            <label><span>主设计师</span><input value={form.owner} onChange={(event) => setForm({ ...form, owner: event.target.value })} placeholder="未确定可留空" /></label>
            <label className="camp-field--wide"><span>必须满足 *</span><textarea required rows={3} value={form.needs} onChange={(event) => setForm({ ...form, needs: event.target.value })} placeholder="卧室、厨卫、院落、车位、储藏、老人需求、风格、预算等" /></label>
            <label><span>计划完成日期 *</span><input required type="date" value={form.due} onChange={(event) => setForm({ ...form, due: event.target.value })} /></label>
            <label><span>现场 / 草图附件</span><input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.dwg,.dxf,.zip" onChange={(event) => setAttachment(event.target.files?.[0] ?? null)} /></label>
            <div className="camp-form-actions camp-field--wide">
              <button type="button" className="camp-button camp-button--quiet" onClick={() => setShowForm(false)}>取消</button>
              <button type="submit" className="camp-button" disabled={saving}>{saving ? "正在提交…" : "提交并进入资料检查"}</button>
            </div>
          </form>
        </section>
      ) : null}

      {message ? <p className="camp-success" role="status">✓ {message}</p> : null}
      {error ? <p className="camp-inline-error" role="alert">{error}</p> : null}

      <section className="camp-page-section" aria-labelledby="process-heading">
        <div className="camp-section-heading"><div><p className="camp-kicker">PRODUCTION LINE / 产品生产线</p><h2 id="process-heading">从任务提交到产品入库</h2></div><p>每一步有明确输入、负责人、产物和退回条件。</p></div>
        <ol className="camp-stage-list">
          {INTERNAL_STAGES.map(([number, title, detail], index) => (
            <li key={number}><span>{number}</span><div><h3>{title}</h3><p>{detail}</p></div>{index < INTERNAL_STAGES.length - 1 ? <b aria-hidden="true">→</b> : null}</li>
          ))}
        </ol>
      </section>

      <section className="camp-page-section camp-legacy-audit" aria-labelledby="legacy-audit-heading">
        <div className="camp-section-heading"><div><p className="camp-kicker">LEGACY DECK AUDIT / 原有提报审计</p><h2 id="legacy-audit-heading">不是推倒重来，而是把四类长处重组成一套客户提案</h2></div><p>审计范围：3 份方案 PDF 与 1 份模型 PPT；旧价格、保修和服务年限均不直接沿用。</p></div>
        <div className="camp-audit-grid">{LEGACY_AUDIT.map((item, index) => <article key={item.name}><span>0{index + 1}</span><h3>{item.name}</h3><dl><div><dt>可保留</dt><dd>{item.strength}</dd></div><div><dt>主要缺口</dt><dd>{item.gap}</dd></div><div><dt>进入新母版</dt><dd>{item.reuse}</dd></div></dl></article>)}</div>
      </section>

      <section className="camp-page-section camp-section--paper" aria-labelledby="task-table-heading">
        <div className="camp-section-heading">
          <div><p className="camp-kicker">ACTIVE TASKS / 当前任务</p><h2 id="task-table-heading">产品研发排产</h2></div>
          <button className="camp-text-button" type="button" onClick={() => onNavigate("outcomes")}>查看成果 5–6 ↗</button>
        </div>
        <div className="camp-table-scroll"><table className="camp-data-table"><thead><tr><th>产品 / 任务编号</th><th>基地规格</th><th>家庭模型</th><th>主设计师</th><th>计划版本</th><th>状态</th></tr></thead><tbody>
          {records.map((record) => <tr key={record.id}><td>{record.title}</td><td>{String(record.data.site ?? "待补")}</td><td>{String(record.data.family ?? "待补")}</td><td>{String(record.data.owner ?? "待指定")}</td><td>V0.1-DRAFT</td><td><span className="camp-status">{record.status}</span></td></tr>)}
          {TASKS.map((task, index) => <tr key={`${task.id}-${index}`}><td>{task.id}</td><td>{task.site}</td><td>{task.family}</td><td>{task.owner}</td><td>{index === 0 ? "V0.1-DRAFT" : "待生成"}</td><td><span className="camp-status">{task.status}</span></td></tr>)}
        </tbody></table></div>
      </section>

      <section className="camp-page-section camp-two-column">
        <article className="camp-panel" aria-labelledby="proposal-readiness-heading">
          <div className="camp-panel__heading"><div><p className="camp-kicker">12-PAGE GATE</p><h2 id="proposal-readiness-heading">母版缺项检查</h2></div><strong>{PROPOSAL_PAGES.filter((page) => page.ready).length} / 12</strong></div>
          <ul className="camp-check-rows">{PROPOSAL_PAGES.map((page) => <li key={page.number}><span className={page.ready ? "is-ready" : ""}>{page.ready ? "✓" : "○"}</span><b>{page.number}</b><span>{page.title}</span><small>{page.ready ? "结构已写" : "待专业资料"}</small></li>)}</ul>
        </article>
        <article className="camp-panel" aria-labelledby="review-heading">
          <div className="camp-panel__heading"><div><p className="camp-kicker">REVIEW GATE</p><h2 id="review-heading">母版验收清单</h2></div><strong>0 / 10</strong></div>
          <ul className="camp-review-list">{REVIEW_CHECKLIST.map((item) => <li key={item}><label><input type="checkbox" /> <span>{item}</span></label></li>)}</ul>
          <p className="camp-panel-note">评审勾选仅用于当前会议；冻结版本必须由产品编辑 / 审核人签字确认。</p>
        </article>
      </section>
    </div>
  );
}
