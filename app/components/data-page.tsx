"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PageModel } from "@/app/lib/definition";
import {
  createRecord,
  deleteRecord,
  getRecords,
  isStoredFile,
  updateRecord,
  type BusinessRecord,
  type RecordData,
  type RecordValue,
} from "@/app/lib/records";
import { RecordDialog } from "./record-dialog";
import { StatusBadge } from "./status-badge";

type DataPageProps = {
  model: PageModel;
  onDataChanged: () => void;
  onSeed: () => Promise<void>;
};

type DisplayColumn = {
  field: string;
  label: string;
  type?: string;
  component?: string;
};

function downloadCsv(model: PageModel, records: BusinessRecord[], columns: DisplayColumn[]) {
  const escapeCell = (value: unknown) => {
    const rendered = isStoredFile(value) ? value.name : String(value ?? "");
    return `"${rendered.replaceAll('"', '""')}"`;
  };
  const rows = [
    [...columns.map((column) => column.label), "状态", "更新时间"].map(escapeCell),
    ...records.map((record) => [
      ...columns.map((column) => record.data[column.field]),
      record.status,
      record.updatedAt,
    ].map(escapeCell)),
  ];
  const csv = `\ufeff${rows.map((row) => row.join(",")).join("\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${model.title}-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function renderValue(value: RecordValue | undefined, column: DisplayColumn) {
  if (isStoredFile(value)) {
    return (
      <a className="table-link" href={value.url} target="_blank" rel="noreferrer">
        {value.name}
      </a>
    );
  }
  if (value === null || value === undefined || value === "") {
    return <span className="muted-value">—</span>;
  }
  if (
    typeof value === "number" &&
    (column.component?.includes("Currency") || column.label.includes("金额"))
  ) {
    return new Intl.NumberFormat("zh-CN", {
      style: "currency",
      currency: "CNY",
      maximumFractionDigits: 2,
    }).format(value);
  }
  return String(value);
}

function nextWorkflowStatus(status: string) {
  if (status === "待处理" || status === "待审核") return "进行中";
  if (status === "进行中") return "已完成";
  return status;
}

export function DataPage({ model, onDataChanged, onSeed }: DataPageProps) {
  const requestIdRef = useRef(0);
  const [records, setRecords] = useState<BusinessRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("全部状态");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<BusinessRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const loadRecords = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const nextRecords = await getRecords(model.entityId);
      if (requestId === requestIdRef.current) setRecords(nextRecords);
    } catch (loadError) {
      if (requestId === requestIdRef.current) {
        setError(loadError instanceof Error ? loadError.message : "数据加载失败");
      }
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [model.entityId]);

  useEffect(() => {
    const loadTimer = window.setTimeout(() => void loadRecords(), 0);
    return () => {
      window.clearTimeout(loadTimer);
      requestIdRef.current += 1;
    };
  }, [loadRecords]);

  const columns = useMemo<DisplayColumn[]>(() => {
    const fromView = model.columns
      .filter((column) => column.field && column.label)
      .slice(0, 7)
      .map((column) => ({
        field: column.field,
        label: column.label,
        type: column.type,
        component: column.component,
      }));
    if (fromView.length) return fromView;
    return model.fields
      .filter((field) => field.visible)
      .slice(0, 7)
      .map((field) => ({
        field: field.name,
        label: field.title,
        type: field.type,
        component: field.component,
      }));
  }, [model.columns, model.fields]);

  const filteredRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("zh-CN");
    return records.filter((record) => {
      if (statusFilter !== "全部状态" && record.status !== statusFilter) return false;
      if (!normalizedQuery) return true;
      return `${record.title} ${record.status} ${JSON.stringify(record.data)}`
        .toLocaleLowerCase("zh-CN")
        .includes(normalizedQuery);
    });
  }, [query, records, statusFilter]);

  const handleSave = async (payload: {
    title: string;
    status: string;
    data: RecordData;
  }) => {
    setSaving(true);
    try {
      if (editingRecord) {
        await updateRecord(editingRecord.id, payload);
      } else {
        await createRecord({ entityId: model.entityId, ...payload });
      }
      setDialogOpen(false);
      setEditingRecord(null);
      await loadRecords();
      onDataChanged();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record: BusinessRecord) => {
    if (!window.confirm(`确认删除“${record.title}”吗？此操作不能撤销。`)) return;
    try {
      await deleteRecord(record.id);
      await loadRecords();
      onDataChanged();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除失败");
    }
  };

  const advanceWorkflow = async (record: BusinessRecord) => {
    const nextStatus = nextWorkflowStatus(record.status);
    if (nextStatus === record.status) return;
    try {
      await updateRecord(record.id, {
        title: record.title,
        status: nextStatus,
        data: record.data,
      });
      await loadRecords();
      onDataChanged();
    } catch (advanceError) {
      setError(advanceError instanceof Error ? advanceError.message : "流程推进失败");
    }
  };

  return (
    <section className="data-page" aria-labelledby="page-title">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">{model.category}</p>
          <h1 id="page-title">{model.title}</h1>
          <p className="page-description">
            {model.kind === "workflow"
              ? `按导出流程复刻 · ${model.workflowSteps.length || 1} 个办理节点`
              : `按原数据视图复刻 · ${columns.length} 个主要字段`}
          </p>
        </div>
        <button
          className="button button--primary page-primary-action"
          type="button"
          onClick={() => {
            setEditingRecord(null);
            setDialogOpen(true);
          }}
        >
          <span aria-hidden="true">＋</span>
          {model.kind === "workflow" ? "发起申请" : "新增记录"}
        </button>
      </div>

      {model.kind === "workflow" && model.workflowSteps.length ? (
        <ol className="workflow-steps" aria-label="流程节点">
          {model.workflowSteps.slice(0, 6).map((step, index) => (
            <li key={step.id || `${step.name}-${index}`}>
              <span className="workflow-steps__number">{index + 1}</span>
              <span>{step.name || `办理节点 ${index + 1}`}</span>
            </li>
          ))}
        </ol>
      ) : null}

      <div className="data-toolbar" aria-label="列表工具栏">
        <div className="search-control">
          <span aria-hidden="true">⌕</span>
          <label className="sr-only" htmlFor="record-search">搜索当前列表</label>
          <input
            id="record-search"
            type="search"
            value={query}
            placeholder="搜索客户、编号或状态"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <label className="sr-only" htmlFor="status-filter">按状态筛选</label>
        <select
          id="status-filter"
          className="toolbar-select"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          {["全部状态", "待处理", "待审核", "进行中", "已完成"].map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
        <div className="data-toolbar__spacer" />
        <button
          className="button button--secondary"
          type="button"
          onClick={() => void loadRecords()}
        >
          刷新
        </button>
        <button
          className="button button--secondary"
          type="button"
          disabled={!filteredRecords.length}
          onClick={() => downloadCsv(model, filteredRecords, columns)}
        >
          导出
        </button>
      </div>

      <div className="data-surface">
        {loading ? (
          <div className="table-loading" role="status" aria-live="polite">
            <div className="loading-line" />
            <div className="loading-line" />
            <div className="loading-line loading-line--short" />
            <span>正在加载{model.title}…</span>
          </div>
        ) : error ? (
          <div className="state-panel state-panel--error" role="alert">
            <span className="state-panel__icon" aria-hidden="true">!</span>
            <h2>数据暂时无法加载</h2>
            <p>{error}</p>
            <button className="button button--secondary" type="button" onClick={() => void loadRecords()}>
              重新加载
            </button>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="state-panel">
            <span className="state-panel__icon" aria-hidden="true">空</span>
            <h2>{query || statusFilter !== "全部状态" ? "没有匹配结果" : "还没有业务记录"}</h2>
            <p>
              {query || statusFilter !== "全部状态"
                ? "请调整搜索词或筛选条件。"
                : "原导出包不含历史数据，可创建新记录或载入明确标注的演示数据。"}
            </p>
            {!query && statusFilter === "全部状态" ? (
              <div className="state-panel__actions">
                <button
                  className="button button--primary"
                  type="button"
                  onClick={() => {
                    setEditingRecord(null);
                    setDialogOpen(true);
                  }}
                >
                  新增第一条记录
                </button>
                <button
                  className="button button--secondary"
                  type="button"
                  disabled={seeding}
                  onClick={async () => {
                    setSeeding(true);
                    try {
                      await onSeed();
                      await loadRecords();
                    } finally {
                      setSeeding(false);
                    }
                  }}
                >
                  {seeding ? "正在载入…" : "载入演示数据"}
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <caption className="sr-only">{model.title}数据列表</caption>
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th key={`${column.field}-${column.label}`} scope="col">{column.label}</th>
                    ))}
                    <th scope="col">状态</th>
                    <th scope="col" className="actions-column">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((record) => (
                    <tr key={record.id}>
                      {columns.map((column, index) => (
                        <td key={`${record.id}-${column.field}-${index}`}>
                          {index === 0 ? (
                            <button
                              className="row-title-button"
                              type="button"
                              onClick={() => {
                                setEditingRecord(record);
                                setDialogOpen(true);
                              }}
                            >
                              {renderValue(record.data[column.field], column)}
                            </button>
                          ) : (
                            renderValue(record.data[column.field], column)
                          )}
                        </td>
                      ))}
                      <td><StatusBadge status={record.status} /></td>
                      <td>
                        <div className="row-actions">
                          {model.kind === "workflow" && record.status !== "已完成" ? (
                            <button type="button" onClick={() => void advanceWorkflow(record)}>推进</button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRecord(record);
                              setDialogOpen(true);
                            }}
                          >
                            编辑
                          </button>
                          <button className="danger-action" type="button" onClick={() => void handleDelete(record)}>
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-record-list">
              {filteredRecords.map((record) => (
                <article className="mobile-record" key={`mobile-${record.id}`}>
                  <div className="mobile-record__heading">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRecord(record);
                        setDialogOpen(true);
                      }}
                    >
                      {record.title}
                    </button>
                    <StatusBadge status={record.status} />
                  </div>
                  <dl>
                    {columns.slice(0, 4).map((column) => (
                      <div key={`${record.id}-mobile-${column.field}`}>
                        <dt>{column.label}</dt>
                        <dd>{renderValue(record.data[column.field], column)}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mobile-record__actions">
                    {model.kind === "workflow" && record.status !== "已完成" ? (
                      <button type="button" onClick={() => void advanceWorkflow(record)}>推进流程</button>
                    ) : null}
                    <button type="button" onClick={() => void handleDelete(record)}>删除</button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      {!loading && !error && filteredRecords.length ? (
        <footer className="list-footer">
          <span>共 {filteredRecords.length} 条记录</span>
          <span>数据保存在当前应用的专用数据库中</span>
        </footer>
      ) : null}

      <RecordDialog
        open={dialogOpen}
        model={model}
        record={editingRecord}
        saving={saving}
        onClose={() => {
          setDialogOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSave}
      />
    </section>
  );
}
