export type TaskPriority = "קריטי" | "גבוה" | "בינוני" | "נמוך";

export type TaskStatus = "ממתין להתחלה" | "בטיפול" | "הושלם";

export type FilterStatus = "all" | TaskStatus;

export type UserRole = "admin" | "user";

export interface AuthUser {
  id: string;
  username: string;
  role: UserRole;
}

export interface UserTaskPermissions {
  canCreateTasks: boolean;
  canDeleteTasks: boolean;
  canArchiveTasks: boolean;
}

export interface SessionUser extends UserTaskPermissions {
  username: string;
  role: UserRole;
}

export interface UserListItem extends UserTaskPermissions {
  id: string;
  username: string;
  role: UserRole;
  allowedProjectIds: number[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserCreatePayload extends UserTaskPermissions {
  username: string;
  password: string;
  role: UserRole;
  allowedProjectIds?: number[];
}

export interface UserUpdatePayload extends Partial<UserTaskPermissions> {
  role?: UserRole;
  password?: string;
  allowedProjectIds?: number[] | null;
}

export interface Project {
  projectId: number;
  name: string;
  sortOrder?: number;
}

export interface ProjectCreatePayload {
  name: string;
}

export interface ProjectUpdatePayload {
  name: string;
}

export type CustomColumnType = "text" | "number" | "date" | "link";

export interface CustomColumn {
  columnId: number;
  projectId: number;
  name: string;
  type: CustomColumnType;
  sortOrder?: number;
}

export interface CustomColumnCreatePayload {
  name: string;
  type: CustomColumnType;
}

export interface CustomColumnReorderPayload {
  orderedColumnIds: number[];
}

export type BoardNoteColor = "yellow" | "green" | "blue" | "pink" | "purple";

export interface BoardNote {
  noteId: number;
  projectId: number;
  content: string;
  color: BoardNoteColor;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface BoardNoteCreatePayload {
  content?: string;
  color?: BoardNoteColor;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface BoardNoteUpdatePayload {
  content?: string;
  color?: BoardNoteColor;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  zIndex?: number;
}

export type RoadmapResolution = "days" | "months";

export type RoadmapColor =
  | "teal"
  | "cyan"
  | "pink"
  | "indigo"
  | "amber"
  | "emerald"
  | "rose"
  | "slate";

/** Dates are calendar days in `YYYY-MM-DD` form; `end` is inclusive. */
export interface RoadmapBar {
  id: string;
  title: string;
  start: string;
  end: string;
  color: RoadmapColor;
  description: string;
  owner: string;
}

export interface RoadmapMilestone {
  id: string;
  title: string;
  date: string;
}

export interface RoadmapRow {
  id: string;
  title: string;
  color: RoadmapColor;
  hidden: boolean;
  bars: RoadmapBar[];
  milestones: RoadmapMilestone[];
}

export interface Roadmap {
  roadmapId: number;
  projectId: number;
  name: string;
  resolution: RoadmapResolution;
  rangeStart: string;
  rangeEnd: string;
  rows: RoadmapRow[];
  createdAt: string;
  updatedAt: string;
}

export interface RoadmapSummary {
  roadmapId: number;
  name: string;
  updatedAt: string;
}

export interface RoadmapCreatePayload {
  name: string;
}

/** Full replacement of a roadmap. `updatedAt` is the version the editor loaded. */
export interface RoadmapSavePayload {
  name: string;
  resolution: RoadmapResolution;
  rangeStart: string;
  rangeEnd: string;
  rows: RoadmapRow[];
  updatedAt: string;
}

export interface Task {
  taskId: number;
  title: string;
  priority: TaskPriority;
  details: string;
  status: TaskStatus;
  notes: string;
  archived?: boolean;
  parentTaskId?: number | null;
  sortOrder?: number;
  customFields?: Record<string, string>;
  createdAt?: string;
  updatedAt?: string;
}

export interface TaskUpdatePayload {
  notes?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  title?: string;
  details?: string;
  customFields?: Record<string, string>;
}

export interface TaskCreatePayload {
  title: string;
  priority: TaskPriority;
  details: string;
  parentTaskId?: number;
}

export interface TaskCreateInput {
  title: string;
  priority: TaskPriority;
  details: string;
  parentTaskId?: number;
}

export interface TaskCreateResult {
  task: Task;
  parentTask?: Task;
}

export interface TaskImportItem {
  title: string;
  priority: TaskPriority;
  details: string;
  status?: TaskStatus;
  notes?: string;
  subtasks?: TaskImportItem[];
}

export interface TaskImportPayload {
  tasks: TaskImportItem[];
}

export interface TaskReorderPayload {
  parentTaskId?: number | null;
  orderedTaskIds: number[];
}

export interface TaskSeedInput {
  taskId: number;
  title: string;
  priority: TaskPriority;
  details: string;
}

export interface PresenceUser {
  nameLabel: string;
  avatarPath: string;
  nameResourceId?: number;
  avatarResourceId?: number;
  isSelf?: boolean;
}

export interface PresenceSyncResponse {
  sessionId: string | null;
  self: PresenceUser | null;
  others: PresenceUser[];
  activeCount: number;
}
