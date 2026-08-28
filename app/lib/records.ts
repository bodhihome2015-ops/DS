export type StoredFile = {
  key: string;
  name: string;
  size: number;
  type: string;
  url: string;
};

export type RecordValue = string | number | boolean | null | StoredFile;
export type RecordData = Record<string, RecordValue>;

export type BusinessRecord = {
  id: string;
  entityId: string;
  title: string;
  status: string;
  data: RecordData;
  projectKey: string;
  ownerUserId: string;
  visibility: "project" | "private";
  createdAt: string;
  updatedAt: string;
};

export type RecordSummary = {
  counts: Record<string, number>;
  total: number;
  pending: number;
};

type ApiErrorBody = { error?: string };

async function requestJson<T>(input: RequestInfo | URL, init?: RequestInit) {
  const response = await fetch(input, {
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
    throw new Error(body.error || `请求失败（${response.status}）`);
  }

  return (await response.json()) as T;
}

export async function getRecords(entityId: string) {
  const params = new URLSearchParams({ entityId });
  const result = await requestJson<{ records: BusinessRecord[] }>(
    `/api/records?${params.toString()}`,
  );
  return result.records;
}

export async function getPublicProducts() {
  const result = await requestJson<{ records: BusinessRecord[] }>("/api/public-products");
  return result.records;
}

export async function getRecordSummary() {
  return requestJson<RecordSummary>("/api/records?summary=1");
}

export async function createRecord(payload: {
  entityId: string;
  title: string;
  status: string;
  data: RecordData;
  projectKey?: string;
  visibility?: "project" | "private";
}) {
  const result = await requestJson<{ record: BusinessRecord }>("/api/records", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return result.record;
}

export async function updateRecord(
  id: string,
  payload: { title: string; status: string; data: RecordData },
) {
  const result = await requestJson<{ record: BusinessRecord }>("/api/records", {
    method: "PATCH",
    body: JSON.stringify({ id, ...payload }),
  });
  return result.record;
}

export async function deleteRecord(id: string) {
  const params = new URLSearchParams({ id });
  await requestJson<{ ok: true }>(`/api/records?${params.toString()}`, {
    method: "DELETE",
  });
}

export async function seedDemoData() {
  return requestJson<{ inserted: number }>("/api/records", {
    method: "POST",
    body: JSON.stringify({ action: "seed" }),
  });
}

export async function uploadFile(
  file: File,
  options: { projectKey?: string; visibility?: "project" | "private" } = {},
): Promise<StoredFile> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("projectKey", options.projectKey ?? "business-operations");
  formData.append("visibility", options.visibility ?? "project");

  const response = await fetch("/api/files", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
    throw new Error(body.error || `上传失败（${response.status}）`);
  }

  const result = (await response.json()) as { file: StoredFile };
  return result.file;
}

export function isStoredFile(value: unknown): value is StoredFile {
  return Boolean(
    value &&
      typeof value === "object" &&
      "key" in value &&
      "name" in value &&
      "url" in value,
  );
}
