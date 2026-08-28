export const TEAM_ROLES = [
  { value: "admin", label: "系统管理员", detail: "管理成员、全部项目、数据与权限" },
  { value: "project_manager", label: "项目经理", detail: "管理获授权项目、成员分工与版本" },
  { value: "designer", label: "设计师", detail: "上传、创建并编辑获授权项目资料" },
  { value: "sales", label: "销售顾问", detail: "提交客户资料，查看获授权项目并维护本人提交" },
  { value: "viewer", label: "只读成员", detail: "只查看获授权项目，不可上传或修改" },
] as const;

export const PROJECT_ACCESS_LEVELS = [
  { value: "viewer", label: "只读" },
  { value: "contributor", label: "可提交" },
  { value: "editor", label: "可编辑" },
  { value: "manager", label: "项目管理" },
] as const;

export type TeamRole = (typeof TEAM_ROLES)[number]["value"];
export type ProjectAccessLevel = (typeof PROJECT_ACCESS_LEVELS)[number]["value"];

export type CollaborationMember = {
  id: string;
  email: string;
  displayName: string;
  role: TeamRole;
  status: "active" | "disabled";
  accountBound: boolean;
  projectKey: string | null;
  accessLevel: ProjectAccessLevel | null;
};

export type CollaborationSession = {
  id: string;
  email: string;
  displayName: string;
  role: TeamRole;
  canManageMembers: boolean;
  projects: Array<{ projectKey: string; accessLevel: ProjectAccessLevel }>;
};
