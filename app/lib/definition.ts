import rawDefinition from "../data/app-definition.json";

export type AppPageKind = "dataView" | "workflow" | "dashboard";

export type AppMeta = {
  name: string;
  version: string;
  build: string;
  description: string;
  details: string;
  releaseDate: string;
  sourceFile: string;
  sourceSha256: string;
  generatedAt: string;
  requirements: string[];
};

export type AppPage = {
  id: string;
  name: string;
  type: AppPageKind;
  command: string;
  targetId: string;
  order: number;
  icon: string;
};

export type AppNavigationGroup = {
  id: string;
  name: string;
  order: number;
  icon: string;
  pages: AppPage[];
};

export type AppField = {
  id: string;
  name: string;
  title: string;
  type: string;
  length: string;
  required: boolean;
  editable: boolean;
  visible: boolean;
  component: string;
  defaultValue: string;
  placeholder: string;
  settingLabel: string;
  dataSourceType: string;
};

export type AppBusinessObject = {
  id: string;
  name: string;
  title: string;
  category: string;
  collection: boolean;
  entityType: string;
  fields: AppField[];
};

export type AppFormItem = {
  id: string;
  title: string;
  grid: boolean;
  boModelId: string;
  parentItemId: string;
  templates: Record<string, string>;
  fieldNames: string[];
  sections: string[];
};

export type AppForm = {
  id: string;
  title: string;
  category: string;
  items: AppFormItem[];
};

export type AppColumn = {
  field: string;
  label: string;
  type: string;
  component: string;
  width: string;
  align: string;
  table: string;
  sortable: boolean;
  exportable: boolean;
};

export type AppDataViewTab = {
  id: string;
  name: string;
  show: boolean;
  sourceTable: string;
  pageSize: number;
  searchable: boolean;
  columns: AppColumn[];
  buttons: string[];
};

export type AppDataView = {
  id: string;
  title: string;
  category: string;
  views: AppDataViewTab[];
};

export type AppWorkflowStep = {
  id: string;
  name: string;
  forms: string[];
};

export type AppProcess = {
  id: string;
  name: string;
  groupId: string;
  groupName: string;
  category: string;
  version: string;
  mobileStart: boolean;
  tasks: AppWorkflowStep[];
};

export type AppDashboardWidget = {
  id: string;
  name: string;
  type: string;
  show: boolean;
};

export type AppDashboard = {
  id: string;
  name: string;
  category: string;
  theme: string;
  widgets: AppDashboardWidget[];
};

export type AppAudit = {
  archiveEntries: number;
  businessObjectCount: number;
  formCount: number;
  dataViewCount: number;
  processCount: number;
  dashboardCount: number;
  containsBusinessData: boolean;
  mode: string;
};

export type AppDefinition = {
  meta: AppMeta;
  navigation: AppNavigationGroup[];
  businessObjects: AppBusinessObject[];
  forms: AppForm[];
  dataViews: AppDataView[];
  processes: AppProcess[];
  dashboards: AppDashboard[];
  audit: AppAudit;
};

export type PageModel = {
  kind: AppPageKind;
  entityId: string;
  title: string;
  category: string;
  fields: AppField[];
  columns: AppColumn[];
  workflowSteps: AppWorkflowStep[];
  sourceId: string;
};

export const definition = rawDefinition as unknown as AppDefinition;

const pages = definition.navigation.flatMap((group) => group.pages);
const pagesById = new Map(pages.map((page) => [page.id, page]));
const pageCategories = new Map(
  definition.navigation.flatMap((group) =>
    group.pages.map((page) => [page.id, group.name] as const),
  ),
);
const businessObjectsById = new Map(
  definition.businessObjects.map((businessObject) => [businessObject.id, businessObject]),
);
const businessObjectsByName = new Map(
  definition.businessObjects.map((businessObject) => [businessObject.name, businessObject]),
);
const formsById = new Map(definition.forms.map((form) => [form.id, form]));
const dataViewsById = new Map(
  definition.dataViews.map((dataView) => [dataView.id, dataView]),
);
const dashboardsById = new Map(
  definition.dashboards.map((dashboard) => [dashboard.id, dashboard]),
);

function inferredComponent(type: string) {
  switch (type.toUpperCase()) {
    case "DATE":
      return "AWSUI.Date";
    case "DATETIME":
    case "TIMESTAMP":
      return "AWSUI.DateTime";
    case "NUMBER":
    case "DECIMAL":
    case "INTEGER":
      return "AWSUI.Number";
    default:
      return "AWSUI.Text";
  }
}

function fieldFromColumn(column: AppColumn, index: number): AppField {
  const name = column.field || `FIELD_${index + 1}`;
  const title = column.label || name;

  return {
    id: `column:${name}:${index}`,
    name,
    title,
    type: column.type || "TEXT",
    length: "",
    required: false,
    editable: true,
    visible: true,
    component: column.component || inferredComponent(column.type || "TEXT"),
    defaultValue: "",
    placeholder: "",
    settingLabel: title,
    dataSourceType: "",
  };
}

function columnFromField(field: AppField): AppColumn {
  return {
    field: field.name,
    label: field.title || field.settingLabel || field.name,
    type: field.type,
    component: field.component,
    width: "",
    align: field.type === "NUMBER" ? "right" : "left",
    table: "",
    sortable: true,
    exportable: true,
  };
}

function fallbackFields(page: AppPage, fieldNames: string[] = []): AppField[] {
  const names = fieldNames.length ? fieldNames : ["NAME", "MEMO"];

  return names.map((name, index) => {
    const isMemo = name === "MEMO";
    const title = fieldNames.length
      ? name
      : isMemo
        ? "备注"
        : `${page.name}名称`;

    return {
      id: `fallback:${page.id}:${name}`,
      name,
      title,
      type: "TEXT",
      length: isMemo ? "512" : "128",
      required: index === 0,
      editable: true,
      visible: true,
      component: isMemo ? "AWSUI.Textarea" : "AWSUI.Text",
      defaultValue: "",
      placeholder: "",
      settingLabel: title,
      dataSourceType: "",
    };
  });
}

function activeDataViewTab(dataView: AppDataView | undefined) {
  if (!dataView) return undefined;
  return (
    dataView.views.find((view) => view.show && view.sourceTable) ??
    dataView.views.find((view) => view.sourceTable) ??
    dataView.views.find((view) => view.show) ??
    dataView.views[0]
  );
}

function processVersion(process: AppProcess) {
  const version = Number.parseFloat(process.version);
  return Number.isFinite(version) ? version : 0;
}

function latestProcess(groupId: string) {
  return definition.processes
    .filter((process) => process.groupId === groupId)
    .reduce<AppProcess | undefined>((latest, process) => {
      if (!latest || processVersion(process) > processVersion(latest)) return process;
      return latest;
    }, undefined);
}

type WorkflowFormMatch = {
  form: AppForm;
  item: AppFormItem;
  businessObject?: AppBusinessObject;
  order: number;
};

function workflowFormMatches(process: AppProcess | undefined) {
  if (!process) return [];

  const formIds = process.tasks.flatMap((task) => task.forms);
  const uniqueFormIds = [...new Set(formIds)];
  const matches: WorkflowFormMatch[] = [];

  for (const [formOrder, formId] of uniqueFormIds.entries()) {
    const form = formsById.get(formId);
    if (!form) continue;

    for (const [itemOrder, item] of form.items.entries()) {
      matches.push({
        form,
        item,
        businessObject: businessObjectsById.get(item.boModelId),
        order: formOrder * 100 + itemOrder,
      });
    }
  }

  return matches;
}

function normalizedLabel(value: string) {
  return value
    .replace(/\s+/g, "")
    .replace(/(?:新增|填写|确认|申请|记录|流程|管理)+$/g, "");
}

function labelsRelate(left: string, right: string) {
  const normalizedLeft = normalizedLabel(left);
  const normalizedRight = normalizedLabel(right);
  if (!normalizedLeft || !normalizedRight) return false;
  return (
    normalizedLeft === normalizedRight ||
    normalizedLeft.includes(normalizedRight) ||
    normalizedRight.includes(normalizedLeft)
  );
}

function primaryWorkflowMatch(page: AppPage, matches: WorkflowFormMatch[]) {
  return matches
    .filter((match) => match.businessObject)
    .reduce<WorkflowFormMatch | undefined>((best, match) => {
      const score =
        (match.item.grid ? 0 : 100) +
        (labelsRelate(page.name, match.businessObject?.title || "") ? 40 : 0) +
        (labelsRelate(page.name, match.form.title) ? 20 : 0) +
        (match.item.fieldNames.length ? 10 : 0);
      if (!best) return match;

      const bestScore =
        (best.item.grid ? 0 : 100) +
        (labelsRelate(page.name, best.businessObject?.title || "") ? 40 : 0) +
        (labelsRelate(page.name, best.form.title) ? 20 : 0) +
        (best.item.fieldNames.length ? 10 : 0);
      return score > bestScore || (score === bestScore && match.order < best.order)
        ? match
        : best;
    }, undefined);
}

function workflowFields(
  page: AppPage,
  match: WorkflowFormMatch | undefined,
  allMatches: WorkflowFormMatch[],
) {
  const businessObject = match?.businessObject;
  if (businessObject) {
    const fieldsByName = new Map(
      businessObject.fields.map((field) => [field.name, field]),
    );
    const formFields = match.item.fieldNames
      .map((name) => fieldsByName.get(name))
      .filter((field): field is AppField => Boolean(field));
    return formFields.length ? formFields : businessObject.fields;
  }

  const exportedFieldNames = allMatches.flatMap(({ item }) => item.fieldNames);
  return fallbackFields(page, [...new Set(exportedFieldNames)]);
}

function resolveDataView(page: AppPage): PageModel {
  const dataView = dataViewsById.get(page.targetId);
  const view = activeDataViewTab(dataView);
  const businessObject = view?.sourceTable
    ? businessObjectsByName.get(view.sourceTable)
    : undefined;
  const exportedColumns = view?.columns ?? [];
  const fields = businessObject?.fields.length
    ? businessObject.fields
    : exportedColumns.length
      ? exportedColumns.map(fieldFromColumn)
      : fallbackFields(page);
  const fieldsByName = new Map(fields.map((field) => [field.name, field]));
  const columns = exportedColumns.length
    ? exportedColumns.map((column) => {
        const field = fieldsByName.get(column.field);
        return {
          ...column,
          type: column.type || field?.type || "TEXT",
          component:
            column.component || field?.component || inferredComponent(column.type || "TEXT"),
        };
      })
    : fields.filter((field) => field.visible).map(columnFromField);

  return {
    kind: "dataView",
    entityId: businessObject?.id || view?.sourceTable || dataView?.id || page.targetId || page.id,
    title: page.name || dataView?.title || businessObject?.title || "数据视图",
    category:
      dataView?.category || businessObject?.category || pageCategories.get(page.id) || "业务数据",
    fields,
    columns,
    workflowSteps: [],
    sourceId: page.targetId || dataView?.id || page.id,
  };
}

function resolveWorkflow(page: AppPage): PageModel {
  const process = latestProcess(page.targetId);
  const matches = workflowFormMatches(process);
  const match = primaryWorkflowMatch(page, matches);
  const businessObject = match?.businessObject;
  const fields = workflowFields(page, match, matches);

  return {
    kind: "workflow",
    entityId: businessObject?.id || process?.groupId || page.targetId || page.id,
    title: page.name || process?.name || businessObject?.title || "业务流程",
    category:
      process?.category || businessObject?.category || pageCategories.get(page.id) || "业务流程",
    fields,
    columns: fields.filter((field) => field.visible).map(columnFromField),
    workflowSteps: process?.tasks ?? [],
    sourceId: page.targetId || process?.groupId || process?.id || page.id,
  };
}

function resolveDashboard(page: AppPage): PageModel {
  const dashboard = dashboardsById.get(page.targetId);

  return {
    kind: "dashboard",
    entityId: dashboard?.id || page.targetId || page.id,
    title: page.name || dashboard?.name || "首页",
    category: dashboard?.category || pageCategories.get(page.id) || "数据分析",
    fields: [],
    columns: [],
    workflowSteps: [],
    sourceId: page.targetId || dashboard?.id || page.id,
  };
}

export function findPageById(id: string) {
  return pagesById.get(id);
}

export function getDefaultPage(): AppPage {
  const defaultPage = pages.find((page) => page.type === "dashboard") ?? pages[0];
  if (!defaultPage) {
    throw new Error("The exported application definition does not contain any pages.");
  }
  return defaultPage;
}

export function resolvePageModel(page: AppPage): PageModel {
  if (page.type === "dataView") return resolveDataView(page);
  if (page.type === "workflow") return resolveWorkflow(page);
  return resolveDashboard(page);
}
