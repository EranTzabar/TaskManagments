import { connectDB } from "./mongodb";
import RoadmapModel from "./models/Roadmap";
import { countMonths, formatDay, parseDay } from "./roadmapDates";
import {
  Roadmap,
  RoadmapBar,
  RoadmapColor,
  RoadmapMilestone,
  RoadmapResolution,
  RoadmapRow,
  RoadmapSavePayload,
  RoadmapSummary,
} from "./types";
import {
  ROADMAP_BAR_DESCRIPTION_MAX_LENGTH,
  ROADMAP_BAR_OWNER_MAX_LENGTH,
  ROADMAP_COLORS,
  ROADMAP_ITEM_TITLE_MAX_LENGTH,
  ROADMAP_MAX_BARS_PER_ROW,
  ROADMAP_MAX_MILESTONES_PER_ROW,
  ROADMAP_MAX_RANGE_DAYS,
  ROADMAP_MAX_RANGE_MONTHS,
  ROADMAP_MAX_ROWS,
  ROADMAP_NAME_MAX_LENGTH,
  ROADMAP_RESOLUTIONS,
  ROADMAP_ROW_TITLE_MAX_LENGTH,
} from "./utils";

/** Error with the HTTP status the API route should answer with. */
export class RoadmapError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRoadmapColor(value: unknown): value is RoadmapColor {
  return ROADMAP_COLORS.includes(value as RoadmapColor);
}

function isRoadmapResolution(value: unknown): value is RoadmapResolution {
  return ROADMAP_RESOLUTIONS.includes(value as RoadmapResolution);
}

function readText(value: unknown, label: string, maxLength: number, required = false): string {
  if (value === undefined || value === null) {
    if (required) {
      throw new RoadmapError(`${label} is required`);
    }
    return "";
  }

  if (typeof value !== "string") {
    throw new RoadmapError(`${label} must be text`);
  }

  const trimmed = value.trim();
  if (required && !trimmed) {
    throw new RoadmapError(`${label} is required`);
  }
  if (trimmed.length > maxLength) {
    throw new RoadmapError(`${label} can be up to ${maxLength} characters`);
  }

  return trimmed;
}

function readDay(value: unknown, label: string): string {
  const day = parseDay(value);
  if (day === null) {
    throw new RoadmapError(`${label} is not a valid date`);
  }
  return formatDay(day);
}

function readId(value: unknown, label: string, seen: Set<string>): string {
  if (typeof value !== "string" || !value || value.length > 64) {
    throw new RoadmapError(`${label} has an invalid id`);
  }
  if (seen.has(value)) {
    throw new RoadmapError(`${label} has a duplicate id`);
  }
  seen.add(value);
  return value;
}

function readColor(value: unknown, label: string): RoadmapColor {
  if (!isRoadmapColor(value)) {
    throw new RoadmapError(`${label} has an invalid color`);
  }
  return value;
}

export function validateRoadmapName(value: unknown): string {
  return readText(value, "Roadmap name", ROADMAP_NAME_MAX_LENGTH, true);
}

function normalizeBar(value: unknown, seenIds: Set<string>): RoadmapBar {
  if (!isRecord(value)) {
    throw new RoadmapError("Invalid bar");
  }

  const title = readText(value.title, "Bar title", ROADMAP_ITEM_TITLE_MAX_LENGTH, true);
  const start = readDay(value.start, `Start date of "${title}"`);
  const end = readDay(value.end, `End date of "${title}"`);
  if (end < start) {
    throw new RoadmapError(`"${title}" ends before it starts`);
  }

  return {
    id: readId(value.id, `Bar "${title}"`, seenIds),
    title,
    start,
    end,
    color: readColor(value.color, `Bar "${title}"`),
    description: readText(
      value.description,
      "Bar description",
      ROADMAP_BAR_DESCRIPTION_MAX_LENGTH
    ),
    owner: readText(value.owner, "Bar owner", ROADMAP_BAR_OWNER_MAX_LENGTH),
  };
}

function normalizeMilestone(value: unknown, seenIds: Set<string>): RoadmapMilestone {
  if (!isRecord(value)) {
    throw new RoadmapError("Invalid milestone");
  }

  const title = readText(value.title, "Milestone title", ROADMAP_ITEM_TITLE_MAX_LENGTH, true);

  return {
    id: readId(value.id, `Milestone "${title}"`, seenIds),
    title,
    date: readDay(value.date, `Date of "${title}"`),
  };
}

function normalizeRow(value: unknown, seenIds: Set<string>): RoadmapRow {
  if (!isRecord(value)) {
    throw new RoadmapError("Invalid row");
  }

  const title = readText(value.title, "Row title", ROADMAP_ROW_TITLE_MAX_LENGTH, true);
  const bars = value.bars ?? [];
  const milestones = value.milestones ?? [];

  if (!Array.isArray(bars) || !Array.isArray(milestones)) {
    throw new RoadmapError(`Row "${title}" is invalid`);
  }
  if (bars.length > ROADMAP_MAX_BARS_PER_ROW) {
    throw new RoadmapError(`Row "${title}" can hold up to ${ROADMAP_MAX_BARS_PER_ROW} bars`);
  }
  if (milestones.length > ROADMAP_MAX_MILESTONES_PER_ROW) {
    throw new RoadmapError(
      `Row "${title}" can hold up to ${ROADMAP_MAX_MILESTONES_PER_ROW} milestones`
    );
  }

  return {
    id: readId(value.id, `Row "${title}"`, seenIds),
    title,
    color: readColor(value.color, `Row "${title}"`),
    hidden: value.hidden === true,
    bars: bars.map((bar) => normalizeBar(bar, seenIds)),
    milestones: milestones.map((milestone) => normalizeMilestone(milestone, seenIds)),
  };
}

/** Checks and cleans a full roadmap sent by the editor. Throws `RoadmapError`. */
export function normalizeRoadmapPayload(body: unknown): RoadmapSavePayload {
  if (!isRecord(body)) {
    throw new RoadmapError("Invalid roadmap");
  }

  const name = validateRoadmapName(body.name);

  if (!isRoadmapResolution(body.resolution)) {
    throw new RoadmapError("Invalid resolution");
  }
  const resolution = body.resolution;

  const rangeStart = readDay(body.rangeStart, "Range start");
  const rangeEnd = readDay(body.rangeEnd, "Range end");
  const startDay = parseDay(rangeStart) as number;
  const endDay = parseDay(rangeEnd) as number;

  if (endDay < startDay) {
    throw new RoadmapError("The range ends before it starts");
  }
  if (resolution === "days" && endDay - startDay + 1 > ROADMAP_MAX_RANGE_DAYS) {
    throw new RoadmapError(`Day view can show up to ${ROADMAP_MAX_RANGE_DAYS} days`);
  }
  if (resolution === "months" && countMonths(startDay, endDay) > ROADMAP_MAX_RANGE_MONTHS) {
    throw new RoadmapError(`Month view can show up to ${ROADMAP_MAX_RANGE_MONTHS} months`);
  }

  const rows = body.rows ?? [];
  if (!Array.isArray(rows)) {
    throw new RoadmapError("Invalid rows");
  }
  if (rows.length > ROADMAP_MAX_ROWS) {
    throw new RoadmapError(`A roadmap can hold up to ${ROADMAP_MAX_ROWS} rows`);
  }

  if (typeof body.updatedAt !== "string" || Number.isNaN(Date.parse(body.updatedAt))) {
    throw new RoadmapError("Missing roadmap version");
  }

  const seenIds = new Set<string>();

  return {
    name,
    resolution,
    rangeStart,
    rangeEnd,
    rows: rows.map((row) => normalizeRow(row, seenIds)),
    updatedAt: body.updatedAt,
  };
}

interface RoadmapDocLike {
  roadmapId: number;
  projectId: number;
  name: string;
  resolution: RoadmapResolution;
  rangeStart: string;
  rangeEnd: string;
  rows?: RoadmapRow[];
  createdAt?: Date;
  updatedAt?: Date;
}

function serializeRoadmap(doc: RoadmapDocLike): Roadmap {
  return {
    roadmapId: doc.roadmapId,
    projectId: doc.projectId,
    name: doc.name,
    resolution: doc.resolution,
    rangeStart: doc.rangeStart,
    rangeEnd: doc.rangeEnd,
    rows: (doc.rows ?? []).map((row) => ({
      id: row.id,
      title: row.title ?? "",
      color: row.color,
      hidden: row.hidden === true,
      bars: (row.bars ?? []).map((bar) => ({
        id: bar.id,
        title: bar.title ?? "",
        start: bar.start,
        end: bar.end,
        color: bar.color,
        description: bar.description ?? "",
        owner: bar.owner ?? "",
      })),
      milestones: (row.milestones ?? []).map((milestone) => ({
        id: milestone.id,
        title: milestone.title ?? "",
        date: milestone.date,
      })),
    })),
    createdAt: (doc.createdAt ?? new Date(0)).toISOString(),
    updatedAt: (doc.updatedAt ?? new Date(0)).toISOString(),
  };
}

async function getNextRoadmapId(): Promise<number> {
  const latest = await RoadmapModel.findOne().sort({ roadmapId: -1 }).lean();
  return latest ? latest.roadmapId + 1 : 1;
}

export async function getRoadmapSummaries(projectId: number): Promise<RoadmapSummary[]> {
  await connectDB();
  const docs = await RoadmapModel.find({ projectId })
    .select("roadmapId name updatedAt")
    .sort({ roadmapId: 1 })
    .lean();

  return docs.map((doc) => ({
    roadmapId: doc.roadmapId,
    name: doc.name,
    updatedAt: (doc.updatedAt ?? new Date(0)).toISOString(),
  }));
}

export async function countRoadmaps(projectId: number): Promise<number> {
  await connectDB();
  return RoadmapModel.countDocuments({ projectId });
}

export async function getRoadmap(projectId: number, roadmapId: number): Promise<Roadmap | null> {
  await connectDB();
  const doc = await RoadmapModel.findOne({ roadmapId, projectId }).lean();
  return doc ? serializeRoadmap(doc as RoadmapDocLike) : null;
}

/** Creates an empty roadmap: month view over the current calendar year. */
export async function createRoadmap(projectId: number, rawName: unknown): Promise<Roadmap> {
  const name = validateRoadmapName(rawName);
  const year = new Date().getFullYear();

  await connectDB();

  const doc = await RoadmapModel.create({
    roadmapId: await getNextRoadmapId(),
    projectId,
    name,
    resolution: "months",
    rangeStart: `${year}-01-01`,
    rangeEnd: `${year}-12-31`,
    rows: [],
  });

  return serializeRoadmap(doc.toObject() as RoadmapDocLike);
}

/**
 * Replaces the whole roadmap. The write only happens if the stored roadmap is
 * still the version the editor loaded, so two editors cannot overwrite each other.
 */
export async function saveRoadmap(
  projectId: number,
  roadmapId: number,
  payload: RoadmapSavePayload
): Promise<Roadmap> {
  await connectDB();

  const doc = await RoadmapModel.findOneAndUpdate(
    { roadmapId, projectId, updatedAt: new Date(payload.updatedAt) },
    {
      $set: {
        name: payload.name,
        resolution: payload.resolution,
        rangeStart: payload.rangeStart,
        rangeEnd: payload.rangeEnd,
        rows: payload.rows,
      },
    },
    { new: true, runValidators: true }
  ).lean();

  if (doc) {
    return serializeRoadmap(doc as RoadmapDocLike);
  }

  const exists = await RoadmapModel.exists({ roadmapId, projectId });
  if (!exists) {
    throw new RoadmapError("Roadmap not found", 404);
  }

  throw new RoadmapError(
    "This roadmap was changed by someone else. Reload the page to get the latest version.",
    409
  );
}

export async function deleteRoadmap(projectId: number, roadmapId: number): Promise<void> {
  await connectDB();

  const result = await RoadmapModel.deleteOne({ roadmapId, projectId });
  if (result.deletedCount === 0) {
    throw new RoadmapError("Roadmap not found", 404);
  }
}

export async function deleteRoadmapsForProject(projectId: number): Promise<void> {
  await connectDB();
  await RoadmapModel.deleteMany({ projectId });
}
