"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { createRecord, getRecords, isStoredFile, uploadFile, type BusinessRecord } from "@/app/lib/records";
import { OUTCOMES } from "./data";
import type { CampView } from "./types";

type OverviewProps = { onNavigate: (view: CampView) => void };

function formatBytes(size: number) {
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

export function Overview({ onNavigate }: OverviewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sources, setSources] = useState<BusinessRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const loadSources = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setSources(await getRecords("design-camp-source"));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "资料清单加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getRecords("design-camp-source")
      .then((nextSources) => {
        if (active) setSources(nextSources);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "资料清单加载失败");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const addSources = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    setError("");
    try {
      for (const file of Array.from(files)) {
        const stored = await uploadFile(file, { projectKey: "design-camp" });
        await createRecord({
          entityId: "design-camp-source",
          title: file.name,
          status: "待归类",
          data: { file: stored, sourceType: "用户上传", note: "待识别并映射到成果 1–6" },
          projectKey: "design-camp",
        });
      }
      await loadSources();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "资料上传失败");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <>
      <section className="camp-hero" aria-labelledby="camp-title">
        <div className="camp-hero__copy">
          <p className="camp-kicker">RESIDENTIAL PRODUCT LAB / 住宅产品化集中攻坚</p>
          <h1 id="camp-title">把一次次画图，变成可复制、可销售、可迭代的住宅产品</h1>
          <p className="camp-lead">统一模板 → 做出母版 → 冻结标准 → 批量生产 → 入库调用 → 用成交数据迭代</p>
          <div className="camp-hero__actions">
            <button type="button" onClick={() => onNavigate("internal")}>发起内部设计任务</button>
            <button type="button" className="camp-button--ghost" onClick={() => onNavigate("library")}>查看标准户型</button>
          </div>
          <div className="camp-hero__meta" aria-label="当前工作状态">
            <span><b>6</b> 项成果统一管理</span>
            <span><b>12</b> 页提案固定结构</span>
            <span><b>0</b> 条宅基地尺寸已核验</span>
          </div>
        </div>
        <div className="camp-hero__visual">
          <Image src="/camp-structure.png" alt="砖混两层住宅结构分解示意" fill sizes="(max-width: 960px) 100vw, 46vw" priority />
          <span>博笛结构产品资料 · 非户型效果图</span>
        </div>
      </section>

      <section className="camp-gap" aria-labelledby="gap-title">
        <div>
          <span className="camp-gap__signal" aria-hidden="true">!</span>
          <div>
            <p className="camp-kicker">DATA GATE / 数据闸门</p>
            <h2 id="gap-title">先补历史宅基地尺寸，再冻结“高频规格”结论</h2>
            <p>老板文件中的 21×15m 是候选母题，不是已验证的 TOP1。当前资料缺少面宽、进深、出现次数与占比。</p>
          </div>
        </div>
        <button type="button" onClick={() => onNavigate("outcomes")}>查看成果 1</button>
      </section>

      <section className="camp-paths" aria-labelledby="paths-title">
        <div className="camp-section-heading">
          <div>
            <p className="camp-kicker">THREE WORK MODES / 三类使用场景</p>
            <h2 id="paths-title">同一套产品数据，服务内部研发与外部成交</h2>
          </div>
          <p>内部先把任务、版本和审核做扎实；外部再把标准方案讲清楚，并允许合格客户发起定制。</p>
        </div>
        <div className="camp-path-grid">
          <button type="button" onClick={() => onNavigate("internal")}>
            <span>01 / INTERNAL</span><h3>内部设计工作台</h3>
            <p>提交宅基地与家庭资料，分配设计任务，汇总 12 页提案，评审后冻结版本。</p><b>进入研发流程 ↗</b>
          </button>
          <button type="button" onClick={() => onNavigate("library")}>
            <span>02 / STANDARD</span><h3>标准户型方案库</h3>
            <p>按面宽、进深、层数、家庭模型筛选，查看平面、外观、空间亮点与可调整项。</p><b>浏览标准产品 ↗</b>
          </button>
          <button type="button" onClick={() => onNavigate("custom")}>
            <span>03 / CUSTOM</span><h3>定制提案生成器</h3>
            <p>在标准产品上收集客户差异，生成带产品编号、适配说明与下一步动作的汇报方案。</p><b>创建客户提案 ↗</b>
          </button>
        </div>
      </section>

      <section className="camp-source-section" aria-labelledby="source-title">
        <div className="camp-section-heading">
          <div>
            <p className="camp-kicker">SOURCE INBOX / 零散资料入口</p>
            <h2 id="source-title">把微信和个人电脑里的资料集中进来</h2>
          </div>
          <input ref={fileInputRef} className="sr-only" id="camp-source-upload" type="file" multiple onChange={(event) => void addSources(event.target.files)} />
          <button type="button" className="camp-button" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
            {uploading ? "正在上传…" : "上传零散资料"}
          </button>
        </div>
        {error ? <p className="camp-inline-error" role="alert">{error}</p> : null}
        <div className="camp-source-list">
          <article className="camp-source-item camp-source-item--fixed">
            <span>老板文件</span><strong>首日作战指令与标准模板.pdf</strong><small>已解析 · 成果 1–6 验收来源</small>
          </article>
          {loading ? <div className="camp-source-loading" role="status">正在读取资料清单…</div> : null}
          {!loading && sources.length === 0 ? (
            <button className="camp-source-empty" type="button" onClick={() => fileInputRef.current?.click()}>
              <span aria-hidden="true">＋</span><strong>还没有上传新的零散资料</strong><small>支持 PDF、Word、Excel、PPT、图片与图纸文件</small>
            </button>
          ) : null}
          {sources.slice(0, 5).map((record) => {
            const file = record.data.file;
            return isStoredFile(file) ? (
              <a className="camp-source-item" href={file.url} target="_blank" rel="noreferrer" key={record.id}>
                <span>{record.status}</span><strong>{file.name}</strong><small>{formatBytes(file.size)} · 待映射到成果</small>
              </a>
            ) : null;
          })}
        </div>
      </section>

      <section className="camp-outcomes" aria-labelledby="outcomes-title">
        <div className="camp-section-heading">
          <div><p className="camp-kicker">TODAY&apos;S OUTPUTS / 今日交付</p><h2 id="outcomes-title">六项成果，一处推进</h2></div>
          <p>每项成果都带来源、版本、责任人、缺项与验收状态。</p>
        </div>
        <div className="camp-outcome-grid">
          {OUTCOMES.map((outcome, index) => (
            <article className="camp-outcome-card" key={outcome.id}>
              <div className="camp-outcome-card__top"><span className="camp-outcome-card__index">{String(index + 1).padStart(2, "0")}</span><span className="camp-outcome-card__status">{outcome.status}</span></div>
              <p>{outcome.category}</p><h3>{outcome.title}</h3>
              <div className="camp-progress" aria-label={`完成度 ${outcome.completion}%`}><span style={{ width: `${outcome.completion}%` }} /></div>
              <button type="button" onClick={() => onNavigate("outcomes")}>打开成果 <span aria-hidden="true">↗</span></button>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
