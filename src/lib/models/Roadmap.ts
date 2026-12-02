import mongoose, { Document, Model, Schema } from "mongoose";
import { RoadmapResolution, RoadmapRow } from "../types";
import {
  ROADMAP_BAR_DESCRIPTION_MAX_LENGTH,
  ROADMAP_BAR_OWNER_MAX_LENGTH,
  ROADMAP_COLORS,
  ROADMAP_ITEM_TITLE_MAX_LENGTH,
  ROADMAP_NAME_MAX_LENGTH,
  ROADMAP_RESOLUTIONS,
  ROADMAP_ROW_TITLE_MAX_LENGTH,
} from "../utils";

export interface IRoadmapDocument extends Document {
  roadmapId: number;
  projectId: number;
  name: string;
  resolution: RoadmapResolution;
  rangeStart: string;
  rangeEnd: string;
  rows: RoadmapRow[];
  createdAt: Date;
  updatedAt: Date;
}

// Rows, bars and milestones carry their own client-made string `id`,
// so Mongo's `_id` and Mongoose's `id` virtual are switched off for them.
const subdocumentOptions = { _id: false, id: false } as const;

const RoadmapBarSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, default: "", trim: true, maxlength: ROADMAP_ITEM_TITLE_MAX_LENGTH },
    start: { type: String, required: true },
    end: { type: String, required: true },
    color: { type: String, enum: ROADMAP_COLORS, default: "teal", required: true },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: ROADMAP_BAR_DESCRIPTION_MAX_LENGTH,
    },
    owner: { type: String, default: "", trim: true, maxlength: ROADMAP_BAR_OWNER_MAX_LENGTH },
  },
  subdocumentOptions
);

const RoadmapMilestoneSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, default: "", trim: true, maxlength: ROADMAP_ITEM_TITLE_MAX_LENGTH },
    date: { type: String, required: true },
  },
  subdocumentOptions
);

const RoadmapRowSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, default: "", trim: true, maxlength: ROADMAP_ROW_TITLE_MAX_LENGTH },
    color: { type: String, enum: ROADMAP_COLORS, default: "teal", required: true },
    hidden: { type: Boolean, default: false },
    bars: { type: [RoadmapBarSchema], default: [] },
    milestones: { type: [RoadmapMilestoneSchema], default: [] },
  },
  subdocumentOptions
);

const RoadmapSchema = new Schema<IRoadmapDocument>(
  {
    roadmapId: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    projectId: {
      type: Number,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: ROADMAP_NAME_MAX_LENGTH,
    },
    resolution: {
      type: String,
      enum: ROADMAP_RESOLUTIONS,
      default: "months",
      required: true,
    },
    rangeStart: {
      type: String,
      required: true,
    },
    rangeEnd: {
      type: String,
      required: true,
    },
    rows: {
      type: [RoadmapRowSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

if (process.env.NODE_ENV !== "production" && mongoose.models.Roadmap) {
  mongoose.deleteModel("Roadmap");
}

const RoadmapModel: Model<IRoadmapDocument> =
  mongoose.models.Roadmap ?? mongoose.model<IRoadmapDocument>("Roadmap", RoadmapSchema);

export default RoadmapModel;
