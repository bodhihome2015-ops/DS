"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AppField, PageModel } from "@/app/lib/definition";
import {
  isStoredFile,
  uploadFile,
  type BusinessRecord,
  type RecordData,
  type RecordValue,
} from "@/app/lib/records";

type RecordDialogProps = {
  open: boolean;
  model: PageModel;
  record: BusinessRecord | null;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    status: string;
    data: RecordData;
  }) => Promise<void>;
};

const STATUS_OPTIONS = ["待处理", "进行中", "待审核", "已完成"];

function getOptions(field: AppField) {
  const label = field.title;

  if (label.includes("工程类别")) {
    return ["主体工程", "全案设计", "室内装修", "园林工程"];
  }
  if (label.includes("来源")) {
    return ["到店咨询", "老客转介绍", "线上留资", "渠道合作", "自然来访"];
  }
  if (label.includes("发票类型")) {
    return ["增值税普通发票", "增值税专用发票"];
  }
  if (label.includes("维修原因")) {
    return ["产品质量", "施工问题", "使用维护", "其他"];
  }
  if (label.includes("状态") || label.includes("完成")) {
    return STATUS_OPTIONS;
  }
  if (label.startsWith("是否") || label.includes("是否")) {
    return ["是", "否"];
  }
  if (label.includes("收取") || label.includes("确认")) {
    return ["待确认", "已确认", "无需确认"];
  }
  if (field.component.includes("ComboBox") || field.component.includes("Radio")) {
    return ["选项一", "选项二", "选项三"];
  }
  return [];
}

function generatedDefault(field: AppField): RecordValue {
  if (!field.defaultValue) return "";
  if (field.defaultValue.includes("@sequence")) {
    return `AUTO-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}`;
  }
  if (field.defaultValue.includes("@date")) {
    return new Date().toISOString().slice(0, 10);
  }
  return field.defaultValue;
}

function createDefaultData(fields: AppField[]) {
  return Object.fromEntries(
    fields.map((field) => [field.name, generatedDefault(field)]),
  ) as RecordData;
}

function isNumberField(field: AppField) {
  return (
    field.type === "NUMBER" ||
    field.component.includes("Number") ||
    field.component.includes("Currency")
  );
}

function FieldControl({
  field,
  value,
  onChange,
}: {
  field: AppField;
  value: RecordValue | undefined;
  onChange: (value: RecordValue) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const options = getOptions(field);
  const id = `field-${field.name}`;
  const helpId = `${id}-help`;
  const commonProps = {
    id,
    name: field.name,
    required: field.required,
    disabled: !field.editable,
    "aria-describedby": !field.editable ? helpId : undefined,
  };

  if (field.component.includes("File")) {
    const storedFile = isStoredFile(value) ? value : null;
    return (
      <div className="file-field">
        {storedFile ? (
          <div className="file-field__current">
            <span aria-hidden="true">文</span>
            <a href={storedFile.url} target="_blank" rel="noreferrer">
              {storedFile.name}
            </a>
            <button type="button" onClick={() => onChange("")}>移除</button>
          </div>
        ) : null}
        <input
          {...commonProps}
          type="file"
          required={field.required && !storedFile}
          aria-describedby={helpId}
          aria-invalid={uploadError ? true : undefined}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            setUploading(true);
            setUploadError("");
            try {
              onChange(await uploadFile(file));
            } catch (error) {
              setUploadError(error instanceof Error ? error.message : "上传失败");
            } finally {
              setUploading(false);
            }
          }}
        />
        <p className="field-help" id={helpId} aria-live="polite">
          {uploading ? "正在上传…" : uploadError || "单个文件不超过 10 MB"}
        </p>
      </div>
    );
  }

  if (field.component.includes("Textarea") || field.component.includes("AddressSelector")) {
    return (
      <textarea
        {...commonProps}
        rows={field.component.includes("Textarea") ? 4 : 2}
        value={typeof value === "string" ? value : ""}
        placeholder={field.placeholder || `请输入${field.title}`}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  if (options.length) {
    return (
      <select
        {...commonProps}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">请选择</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  }

  let type = "text";
  if (isNumberField(field)) type = "number";
  else if (field.component.includes("DateTime")) type = "datetime-local";
  else if (field.component.includes("Date")) type = "date";
  else if (field.component.includes("Phone")) type = "tel";
  else if (field.component.includes("Mail")) type = "email";

  return (
    <>
      <input
        {...commonProps}
        type={type}
        step={field.component.includes("Currency") ? "0.01" : undefined}
        value={typeof value === "number" || typeof value === "string" ? value : ""}
        placeholder={field.placeholder || `请输入${field.title}`}
        onChange={(event) =>
          onChange(
            isNumberField(field) && event.target.value !== ""
              ? Number(event.target.value)
              : event.target.value,
          )
        }
      />
      {!field.editable ? (
        <span className="field-help" id={helpId}>
          该字段由原系统规则自动生成
        </span>
      ) : null}
    </>
  );
}

export function RecordDialog({
  open,
  model,
  record,
  saving,
  onClose,
  onSave,
}: RecordDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [data, setData] = useState<RecordData>({});
  const [status, setStatus] = useState("待处理");
  const [submitError, setSubmitError] = useState("");

  const fields = useMemo(
    () => model.fields.filter((field) => field.visible).slice(0, 24),
    [model.fields],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    let focusFrame: number | undefined;

    if (open && !dialog.open) {
      openerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setData(record?.data || createDefaultData(fields));
      setStatus(record?.status || (model.kind === "workflow" ? "待审核" : "待处理"));
      setSubmitError("");
      dialog.showModal();
      focusFrame = window.requestAnimationFrame(() => {
        const firstEditableControl = dialog.querySelector<HTMLElement>(
          ".record-dialog__body input:not(:disabled), .record-dialog__body select:not(:disabled), .record-dialog__body textarea:not(:disabled)",
        );
        const fallbackControl = dialog.querySelector<HTMLElement>(
          ".record-dialog__header button:not(:disabled)",
        );
        (firstEditableControl || fallbackControl)?.focus();
      });
    } else if (!open && dialog.open) {
      dialog.close();
    }

    return () => {
      if (focusFrame !== undefined) window.cancelAnimationFrame(focusFrame);
    };
  }, [fields, model.kind, open, record]);

  const updateValue = (field: string, value: RecordValue) => {
    setData((current) => ({ ...current, [field]: value }));
  };

  return (
    <dialog
      ref={dialogRef}
      className="record-dialog"
      aria-labelledby="record-dialog-title"
      aria-busy={saving}
      onCancel={(event) => {
        if (saving) event.preventDefault();
      }}
      onClose={() => {
        onClose();
        const opener = openerRef.current;
        openerRef.current = null;
        window.requestAnimationFrame(() => {
          if (opener?.isConnected) opener.focus();
        });
      }}
    >
      <form
        method="dialog"
        onSubmit={async (event) => {
          event.preventDefault();
          if (saving) return;
          setSubmitError("");
          const firstValue = fields
            .map((field) => data[field.name])
            .find((value) => typeof value === "string" && value.trim());
          const title =
            (typeof firstValue === "string" && firstValue) ||
            `${model.title}-${new Date().toLocaleDateString("zh-CN")}`;

          try {
            await onSave({ title, status, data });
          } catch (error) {
            setSubmitError(error instanceof Error ? error.message : "保存失败");
          }
        }}
      >
        <header className="record-dialog__header">
          <div>
            <p className="eyebrow">{model.category}</p>
            <h2 id="record-dialog-title">
              {record ? `编辑${model.title}` : `新增${model.title}`}
            </h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="关闭表单"
            disabled={saving}
            onClick={() => {
              if (!saving) dialogRef.current?.close();
            }}
          >
            ×
          </button>
        </header>

        <div className="record-dialog__body">
          <div className="form-section-heading">
            <h3>基本信息</h3>
            <p>字段来自原 AWSPaaS 业务对象定义</p>
          </div>
          <div className="form-grid">
            {fields.map((field) => (
              <div
                className={`form-field ${
                  field.component.includes("Textarea") || field.component.includes("File")
                    ? "form-field--wide"
                    : ""
                }`}
                key={field.id || field.name}
              >
                <label htmlFor={`field-${field.name}`}>
                  {field.title}
                  {field.required ? <span className="required-mark">必填</span> : null}
                </label>
                <FieldControl
                  field={field}
                  value={data[field.name]}
                  onChange={(value) => updateValue(field.name, value)}
                />
              </div>
            ))}
            <div className="form-field">
              <label htmlFor="record-status">业务状态</label>
              <select
                id="record-status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {submitError ? (
            <p className="form-error" role="alert">
              {submitError}
            </p>
          ) : null}
        </div>

        <footer className="record-dialog__footer">
          <button
            type="button"
            className="button button--secondary"
            disabled={saving}
            onClick={() => {
              if (!saving) dialogRef.current?.close();
            }}
          >
            取消
          </button>
          <button type="submit" className="button button--primary" disabled={saving}>
            {saving ? "正在保存…" : record ? "保存修改" : "创建记录"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
