"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Header from "@/components/layout/Header";
import { useToast } from "@/components/providers/Toast";
import {
  createRoadmapApi,
  deleteRoadmapApi,
  fetchRoadmap,
  saveRoadmapApi,
} from "@/lib/api-client";
import {
  countMonths,
  formatDay,
  monthEndOf,
  monthIndexOf,
  monthIndexToDay,
  monthStartOf,
  parseDay,
  toMonthInputValue,
} from "@/lib/roadmapDates";
import {
  Project,
  Roadmap,
  RoadmapBar,
  RoadmapMilestone,
  RoadmapResolution,
  RoadmapRow,
  RoadmapSavePayload,
  RoadmapSummary,
  SessionUser,
} from "@/lib/types";
import {
  ROADMAP_COLORS,
  ROADMAP_MAX_RANGE_DAYS,
  ROADMAP_MAX_RANGE_MONTHS,
  ROADMAP_MAX_ROWS,
  ROADMAP_NAME_MAX_LENGTH,
} from "@/lib/utils";
import { CreateRoadmapModal, DeleteRoadmapModal, UnsavedChangesModal } from "./RoadmapDialogs";
import {
  RoadmapItemDraft,
  RoadmapItemModal,
  RoadmapRowDraft,
  RoadmapRowModal,
} from "./RoadmapItemModal";
import RoadmapTimeline from "./RoadmapTimeline";
import {
  newRoadmapItemId,
  ROADMAP_COMPACT_INPUT_CLASS,
  ROADMAP_DANGER_BUTTON_CLASS,
  ROADMAP_PRIMARY_BUTTON_CLASS,
  ROADMAP_SECONDARY_BUTTON_CLASS,
} from "./roadmapStyles";

interface RoadmapsPageProps {
  user: SessionUser;
  project: Project;
  initialRoadmaps: RoadmapSummary[];
  initialRoadmap: Roadmap | null;
}

/** Something the user asked for that would throw away unsaved changes. */
type PendingAction =
  | { type: "open"; roadmapId: number }
  | { type: "create" }
  | { type: "leave" };

/** The saved part of a roadmap in a fixed field order, so two copies can be compared as text. */
function toContent(roadmap: Roadmap): Omit<RoadmapSavePayload, "updatedAt"> {
  return {
    name: roadmap.name.trim(),
    resolution: roadmap.resolution,
    rangeStart: roadmap.rangeStart,
    rangeEnd: roadmap.rangeEnd,
    rows: roadmap.rows.map((row) => ({
      id: row.id,
      title: row.title,
      color: row.color,
      hidden: row.hidden,
      bars: row.bars.map((bar) => ({
        id: bar.id,
        title: bar.title,
        start: bar.start,
        end: bar.end,
        color: bar.color,
        description: bar.description,
        owner: bar.owner,
      })),
      milestones: row.milestones.map((milestone) => ({
        id: milestone.id,
        title: milestone.title,
        date: milestone.date,
      })),
    })),
  };
}

/** Keeps a range valid and inside the size limit of its view. */
function fitRange(
  resolution: RoadmapResolution,
  startDay: number,
  endDay: number,
  changed: "start" | "end"
): { rangeStart: string; rangeEnd: string; clamped: boolean } {
  let start = startDay;
  let end = endDay;
  let clamped = false;

  if (resolution === "months") {
    start = monthStartOf(start);
    end = monthEndOf(end);
  }

  if (end < start) {
    if (changed === "start") {
      end = resolution === "months" ? monthEndOf(start) : start;
    } else {
      start = resolution === "months" ? monthStartOf(end) : end;
    }
  }

  if (resolution === "months" && countMonths(start, end) > ROADMAP_MAX_RANGE_MONTHS) {
    clamped = true;
    if (changed === "start") {
      end = monthIndexToDay(monthIndexOf(start) + ROADMAP_MAX_RANGE_MONTHS) - 1;
    } else {
      start = monthIndexToDay(monthIndexOf(end) - ROADMAP_MAX_RANGE_MONTHS + 1);
    }
  }

  if (resolution === "days" && end - start + 1 > ROADMAP_MAX_RANGE_DAYS) {
    clamped = true;
    if (changed === "start") {
      end = start + ROADMAP_MAX_RANGE_DAYS - 1;
    } else {
      start = end - ROADMAP_MAX_RANGE_DAYS + 1;
    }
  }

  return { rangeStart: formatDay(start), rangeEnd: formatDay(end), clamped };
}

export default function RoadmapsPage({
  user,
  project,
  initialRoadmaps,
  initialRoadmap,
}: RoadmapsPageProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const isAdmin = user.role === "admin";
  const projectId = project.projectId;

  const [summaries, setSummaries] = useState<RoadmapSummary[]>(initialRoadmaps);
  /** The roadmap as it is stored, and the copy being edited. Only Save makes them equal again. */
  const [saved, setSaved] = useState<Roadmap | null>(initialRoadmap);
  const [draft, setDraft] = useState<Roadmap | null>(initialRoadmap);
  const [saving, setSaving] = useState(false);
  const [loadingRoadmap, setLoadingRoadmap] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [itemDraft, setItemDraft] = useState<RoadmapItemDraft | null>(null);
  const [rowDraft, setRowDraft] = useState<RoadmapRowDraft | null>(null);
  const [rowsMenuOpen, setRowsMenuOpen] = useState(false);
  /** Viewers cannot save, so their show/hide choices stay on their own screen. */
  const [viewerHidden, setViewerHidden] = useState<Record<string, boolean>>({});
  const rowsMenuRef = useRef<HTMLDivElement>(null);

  const isDirty = useMemo(() => {
    if (!isAdmin || !draft || !saved) {
      return false;
    }
    return JSON.stringify(toContent(draft)) !== JSON.stringify(toContent(saved));
  }, [draft, isAdmin, saved]);

  const openRoadmapId = saved?.roadmapId ?? null;

  // Keep the open roadmap in the address so a refresh returns to it.
  useEffect(() => {
    const query =
      openRoadmapId === null
        ? `?project=${projectId}`
        : `?project=${projectId}&roadmap=${openRoadmapId}`;
    window.history.replaceState(null, "", `/roadmaps${query}`);
  }, [openRoadmapId, projectId]);

  useEffect(() => {
    if (!isDirty) {
      return;
    }

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [isDirty]);

  useEffect(() => {
    if (!rowsMenuOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!rowsMenuRef.current?.contains(event.target as Node)) {
        setRowsMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setRowsMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [rowsMenuOpen]);

  const updateDraft = useCallback((change: (current: Roadmap) => Roadmap) => {
    setDraft((current) => (current ? change(current) : current));
  }, []);

  const updateRows = useCallback(
    (change: (rows: RoadmapRow[]) => RoadmapRow[]) => {
      updateDraft((current) => ({ ...current, rows: change(current.rows) }));
    },
    [updateDraft]
  );

  const showRoadmap = useCallback((roadmap: Roadmap | null) => {
    setSaved(roadmap);
    setDraft(roadmap);
    setViewerHidden({});
    setItemDraft(null);
    setRowDraft(null);
  }, []);

  const openRoadmap = useCallback(
    async (roadmapId: number) => {
      setLoadingRoadmap(true);
      try {
        showRoadmap(await fetchRoadmap(projectId, roadmapId));
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Failed to load roadmap", "error");
      } finally {
        setLoadingRoadmap(false);
      }
    },
    [projectId, showRoadmap, showToast]
  );

  const save = useCallback(async (): Promise<boolean> => {
    if (!draft || !saved) {
      return false;
    }

    if (!draft.name.trim()) {
      showToast("Give the roadmap a name before saving", "error");
      return false;
    }

    setSaving(true);
    try {
      const result = await saveRoadmapApi(projectId, draft.roadmapId, {
        ...toContent(draft),
        updatedAt: saved.updatedAt,
      });
      setSaved(result);
      setDraft(result);
      setSummaries((current) =>
        current.map((item) =>
          item.roadmapId === result.roadmapId
            ? { roadmapId: result.roadmapId, name: result.name, updatedAt: result.updatedAt }
            : item
        )
      );
      showToast("Roadmap saved", "success");
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to save roadmap", "error");
      return false;
    } finally {
      setSaving(false);
    }
  }, [draft, projectId, saved, showToast]);

  const performAction = useCallback(
    (action: PendingAction) => {
      if (action.type === "open") {
        void openRoadmap(action.roadmapId);
      } else if (action.type === "create") {
        setCreateOpen(true);
      } else {
        router.push(`/?project=${projectId}`);
      }
    },
    [openRoadmap, projectId, router]
  );

  /** Runs the action now, or asks about unsaved changes first. */
  const requestAction = (action: PendingAction) => {
    if (isDirty) {
      setPendingAction(action);
    } else {
      performAction(action);
    }
  };

  const handleUnsavedSave = async () => {
    const action = pendingAction;
    if (!action) {
      return;
    }

    if (await save()) {
      setPendingAction(null);
      performAction(action);
    }
  };

  const handleUnsavedDiscard = () => {
    const action = pendingAction;
    if (!action) {
      return;
    }

    setPendingAction(null);
    setDraft(saved);
    performAction(action);
  };

  const handleBackClick = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (isDirty) {
      event.preventDefault();
      setPendingAction({ type: "leave" });
    }
  };

  const handleCreate = async (name: string) => {
    const roadmap = await createRoadmapApi(projectId, { name });
    setSummaries((current) => [
      ...current,
      { roadmapId: roadmap.roadmapId, name: roadmap.name, updatedAt: roadmap.updatedAt },
    ]);
    showRoadmap(roadmap);
    setCreateOpen(false);
    showToast("Roadmap created", "success");
  };

  const handleDelete = async () => {
    if (!saved) {
      return;
    }

    await deleteRoadmapApi(projectId, saved.roadmapId);
    const remaining = summaries.filter((item) => item.roadmapId !== saved.roadmapId);
    setSummaries(remaining);
    setDeleteOpen(false);
    showRoadmap(null);
    showToast("Roadmap deleted", "success");

    if (remaining.length > 0) {
      await openRoadmap(remaining[0].roadmapId);
    }
  };

  const handleResolutionChange = (resolution: RoadmapResolution) => {
    if (!draft || draft.resolution === resolution) {
      return;
    }

    const startDay = parseDay(draft.rangeStart);
    const endDay = parseDay(draft.rangeEnd);
    if (startDay === null || endDay === null) {
      return;
    }

    const range = fitRange(resolution, startDay, endDay, "start");
    updateDraft((current) => ({
      ...current,
      resolution,
      rangeStart: range.rangeStart,
      rangeEnd: range.rangeEnd,
    }));

    if (range.clamped) {
      showToast(
        resolution === "days"
          ? `Day view shows up to ${ROADMAP_MAX_RANGE_DAYS} days, so the range was shortened`
          : `Month view shows up to ${ROADMAP_MAX_RANGE_MONTHS} months, so the range was shortened`,
        "info"
      );
    }
  };

  /** `value` comes from a date input (`YYYY-MM-DD`) or a month input (`YYYY-MM`). */
  const handleRangeChange = (changed: "start" | "end", value: string) => {
    if (!draft || !value) {
      return;
    }

    const typedDay = parseDay(draft.resolution === "months" ? `${value}-01` : value);
    const otherDay = parseDay(changed === "start" ? draft.rangeEnd : draft.rangeStart);
    if (typedDay === null || otherDay === null) {
      return;
    }

    const range =
      changed === "start"
        ? fitRange(draft.resolution, typedDay, otherDay, "start")
        : fitRange(draft.resolution, otherDay, typedDay, "end");

    updateDraft((current) => ({
      ...current,
      rangeStart: range.rangeStart,
      rangeEnd: range.rangeEnd,
    }));

    if (range.clamped) {
      showToast("The range was shortened to the longest this view can show", "info");
    }
  };

  const isRowHidden = (row: RoadmapRow): boolean =>
    isAdmin ? row.hidden : viewerHidden[row.id] ?? row.hidden;

  const toggleRowHidden = (row: RoadmapRow) => {
    const hidden = !isRowHidden(row);
    if (isAdmin) {
      updateRows((rows) =>
        rows.map((item) => (item.id === row.id ? { ...item, hidden } : item))
      );
    } else {
      setViewerHidden((current) => ({ ...current, [row.id]: hidden }));
    }
  };

  const setAllRowsHidden = (hidden: boolean) => {
    if (!draft) {
      return;
    }
    if (isAdmin) {
      updateRows((rows) => rows.map((item) => ({ ...item, hidden })));
    } else {
      setViewerHidden(Object.fromEntries(draft.rows.map((row) => [row.id, hidden])));
    }
  };

  const allRows = draft?.rows ?? [];
  const visibleRows = allRows.filter((row) => !isRowHidden(row));

  const handleAddRowClick = () => {
    if (allRows.length >= ROADMAP_MAX_ROWS) {
      showToast(`A roadmap can hold up to ${ROADMAP_MAX_ROWS} rows`, "error");
      return;
    }
    setRowDraft({
      id: null,
      title: "",
      color: ROADMAP_COLORS[allRows.length % ROADMAP_COLORS.length],
    });
  };

  const handleRowSubmit = (row: RoadmapRowDraft) => {
    updateRows((rows) =>
      row.id === null
        ? [
            ...rows,
            {
              id: newRoadmapItemId(),
              title: row.title,
              color: row.color,
              hidden: false,
              bars: [],
              milestones: [],
            },
          ]
        : rows.map((item) =>
            item.id === row.id ? { ...item, title: row.title, color: row.color } : item
          )
    );
    setRowDraft(null);
  };

  const handleRowDelete = (rowId: string) => {
    updateRows((rows) => rows.filter((item) => item.id !== rowId));
    setRowDraft(null);
  };

  /** Swaps a row with the row drawn above or below it (hidden rows in between are skipped). */
  const handleMoveRow = (rowId: string, direction: -1 | 1) => {
    const visibleIndex = visibleRows.findIndex((row) => row.id === rowId);
    const neighbor = visibleRows[visibleIndex + direction];
    if (visibleIndex === -1 || !neighbor) {
      return;
    }

    updateRows((rows) => {
      const from = rows.findIndex((row) => row.id === rowId);
      const to = rows.findIndex((row) => row.id === neighbor.id);
      if (from === -1 || to === -1) {
        return rows;
      }
      const next = [...rows];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  };

  const handleAddItem = (rowId: string, day: string) => {
    const startDay = parseDay(day);
    if (!draft || startDay === null) {
      return;
    }

    const row = draft.rows.find((item) => item.id === rowId);
    const defaultLength = draft.resolution === "months" ? 30 : 7;

    setItemDraft({
      kind: "bar",
      id: null,
      rowId,
      title: "",
      start: day,
      end: formatDay(startDay + defaultLength - 1),
      color: row?.color ?? "teal",
      description: "",
      owner: "",
    });
  };

  const handleEditBar = (rowId: string, bar: RoadmapBar) => {
    setItemDraft({ kind: "bar", rowId, ...bar });
  };

  const handleEditMilestone = (rowId: string, milestone: RoadmapMilestone) => {
    setItemDraft({
      kind: "milestone",
      id: milestone.id,
      rowId,
      title: milestone.title,
      start: milestone.date,
      end: milestone.date,
      color: "teal",
      description: "",
      owner: "",
    });
  };

  const removeItem = (rows: RoadmapRow[], itemId: string): RoadmapRow[] =>
    rows.map((row) => ({
      ...row,
      bars: row.bars.filter((bar) => bar.id !== itemId),
      milestones: row.milestones.filter((milestone) => milestone.id !== itemId),
    }));

  const handleItemSubmit = (item: RoadmapItemDraft) => {
    const id = item.id ?? newRoadmapItemId();

    updateRows((rows) => {
      // Editing may also move the item to another row, so place it afresh.
      const target = rows.find((row) => row.id === item.rowId);
      const previous = rows.find((row) =>
        item.kind === "bar"
          ? row.bars.some((bar) => bar.id === id)
          : row.milestones.some((milestone) => milestone.id === id)
      );

      if (!target) {
        return rows;
      }

      if (item.kind === "bar") {
        const bar: RoadmapBar = {
          id,
          title: item.title,
          start: item.start,
          end: item.end,
          color: item.color,
          description: item.description,
          owner: item.owner,
        };

        if (previous && previous.id === target.id) {
          return rows.map((row) =>
            row.id === target.id
              ? { ...row, bars: row.bars.map((existing) => (existing.id === id ? bar : existing)) }
              : row
          );
        }

        return removeItem(rows, id).map((row) =>
          row.id === target.id ? { ...row, bars: [...row.bars, bar] } : row
        );
      }

      const milestone: RoadmapMilestone = { id, title: item.title, date: item.start };

      if (previous && previous.id === target.id) {
        return rows.map((row) =>
          row.id === target.id
            ? {
                ...row,
                milestones: row.milestones.map((existing) =>
                  existing.id === id ? milestone : existing
                ),
              }
            : row
        );
      }

      return removeItem(rows, id).map((row) =>
        row.id === target.id ? { ...row, milestones: [...row.milestones, milestone] } : row
      );
    });

    setItemDraft(null);
  };

  const handleItemDelete = (item: RoadmapItemDraft) => {
    const itemId = item.id;
    if (itemId !== null) {
      updateRows((rows) => removeItem(rows, itemId));
    }
    setItemDraft(null);
  };

  const handleBarDatesChange = (rowId: string, barId: string, start: string, end: string) => {
    updateRows((rows) =>
      rows.map((row) =>
        row.id === rowId
          ? {
              ...row,
              bars: row.bars.map((bar) => (bar.id === barId ? { ...bar, start, end } : bar)),
            }
          : row
      )
    );
  };

  const hiddenCount = allRows.length - visibleRows.length;
  const isMonthView = draft?.resolution === "months";

  return (
    <div className="bg-slate-50 text-slate-800 min-h-screen flex flex-col transition-colors duration-300 dark:bg-slate-900 dark:text-slate-100">
      <Header user={user} />

      <main
        dir="ltr"
        lang="en"
        className="max-w-7xl w-full mx-auto px-4 py-6 flex-1 flex flex-col gap-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <Link
              href={`/?project=${projectId}`}
              onClick={handleBackClick}
              className="text-sm text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              ← Back to board
            </Link>
            <h2 className="text-2xl font-bold mt-2">
              Roadmaps — <span dir="auto">{project.name}</span>
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isAdmin
                ? "Click a row to add a bar, drag a bar to move it, pull its ends to resize it. Nothing is kept until you press Save."
                : "Shared roadmaps of this board (view only)."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {summaries.length > 0 ? (
              <select
                aria-label="Roadmap"
                value={openRoadmapId ?? ""}
                disabled={loadingRoadmap || saving}
                onChange={(event) =>
                  requestAction({ type: "open", roadmapId: Number(event.target.value) })
                }
                className={`${ROADMAP_COMPACT_INPUT_CLASS} max-w-[16rem]`}
              >
                {summaries.map((item) => (
                  <option key={item.roadmapId} value={item.roadmapId}>
                    {item.name}
                  </option>
                ))}
              </select>
            ) : null}

            {isAdmin ? (
              <button
                type="button"
                onClick={() => requestAction({ type: "create" })}
                className={ROADMAP_SECONDARY_BUTTON_CLASS}
              >
                + New roadmap
              </button>
            ) : null}
          </div>
        </div>

        {!draft ? (
          <div className="flex-1 min-h-[320px] flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-300 text-slate-500 dark:border-slate-600 dark:text-slate-400">
            {loadingRoadmap ? (
              <p className="text-sm">Loading roadmap...</p>
            ) : (
              <>
                <p className="text-sm">
                  {isAdmin
                    ? "This board has no roadmaps yet."
                    : "This board has no roadmaps."}
                </p>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className={ROADMAP_PRIMARY_BUTTON_CLASS}
                  >
                    + New roadmap
                  </button>
                ) : null}
              </>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              {isAdmin ? (
                <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Name
                  <input
                    type="text"
                    value={draft.name}
                    maxLength={ROADMAP_NAME_MAX_LENGTH}
                    onChange={(event) =>
                      updateDraft((current) => ({ ...current, name: event.target.value }))
                    }
                    className={`${ROADMAP_COMPACT_INPUT_CLASS} w-56`}
                  />
                </label>
              ) : null}

              {isAdmin ? (
                <div className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Columns
                  <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 text-sm dark:border-slate-600">
                    {(["days", "months"] as const).map((resolution) => (
                      <button
                        key={resolution}
                        type="button"
                        aria-pressed={draft.resolution === resolution}
                        onClick={() => handleResolutionChange(resolution)}
                        className={`px-3 py-1.5 font-medium transition ${
                          draft.resolution === resolution
                            ? "bg-indigo-600 text-white"
                            : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700/50"
                        }`}
                      >
                        {resolution === "days" ? "Days" : "Months"}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {isAdmin ? (
                <>
                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                    From
                    <input
                      type={isMonthView ? "month" : "date"}
                      value={isMonthView ? toMonthInputValue(draft.rangeStart) : draft.rangeStart}
                      onChange={(event) => handleRangeChange("start", event.target.value)}
                      className={ROADMAP_COMPACT_INPUT_CLASS}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                    To
                    <input
                      type={isMonthView ? "month" : "date"}
                      value={isMonthView ? toMonthInputValue(draft.rangeEnd) : draft.rangeEnd}
                      onChange={(event) => handleRangeChange("end", event.target.value)}
                      className={ROADMAP_COMPACT_INPUT_CLASS}
                    />
                  </label>
                </>
              ) : null}

              <div ref={rowsMenuRef} className="relative">
                <button
                  type="button"
                  aria-expanded={rowsMenuOpen}
                  onClick={() => setRowsMenuOpen((open) => !open)}
                  disabled={allRows.length === 0}
                  className={ROADMAP_SECONDARY_BUTTON_CLASS}
                >
                  Rows{" "}
                  {allRows.length > 0 ? `(${visibleRows.length}/${allRows.length})` : ""} ▾
                </button>

                {rowsMenuOpen ? (
                  <div className="absolute left-0 top-full z-30 mt-1 w-60 rounded-lg border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-600 dark:bg-slate-800">
                    <div className="mb-1 flex justify-between px-1 text-xs">
                      <button
                        type="button"
                        onClick={() => setAllRowsHidden(false)}
                        className="text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        Show all
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllRowsHidden(true)}
                        className="text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        Hide all
                      </button>
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                      {allRows.map((row) => (
                        <label
                          key={row.id}
                          className="flex cursor-pointer items-center gap-2 rounded px-1 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        >
                          <input
                            type="checkbox"
                            checked={!isRowHidden(row)}
                            onChange={() => toggleRowHidden(row)}
                            className="h-4 w-4 accent-indigo-600"
                          />
                          <span className="min-w-0 truncate">{row.title}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {isAdmin ? (
                <>
                  <button
                    type="button"
                    onClick={handleAddRowClick}
                    className={ROADMAP_SECONDARY_BUTTON_CLASS}
                  >
                    + Add row
                  </button>

                  <div className="ms-auto flex flex-wrap items-center gap-2">
                    {isDirty ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                        Unsaved changes
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setDeleteOpen(true)}
                      disabled={saving}
                      className={ROADMAP_DANGER_BUTTON_CLASS}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => void save()}
                      disabled={!isDirty || saving}
                      className={ROADMAP_PRIMARY_BUTTON_CLASS}
                    >
                      {saving ? "Saving..." : "Save"}
                    </button>
                  </div>
                </>
              ) : null}
            </div>

            {!isAdmin ? (
              <h3 className="text-lg font-semibold" dir="auto">
                {draft.name}
              </h3>
            ) : null}

            {allRows.length === 0 ? (
              <div className="min-h-[240px] flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-300 text-sm text-slate-500 dark:border-slate-600 dark:text-slate-400">
                <p>{isAdmin ? "This roadmap has no rows yet." : "This roadmap is empty."}</p>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={handleAddRowClick}
                    className={ROADMAP_PRIMARY_BUTTON_CLASS}
                  >
                    + Add row
                  </button>
                ) : null}
              </div>
            ) : visibleRows.length === 0 ? (
              <div className="min-h-[160px] flex items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500 dark:border-slate-600 dark:text-slate-400">
                All {hiddenCount} rows are hidden. Use the Rows menu to show them.
              </div>
            ) : (
              <div className={loadingRoadmap ? "opacity-60 pointer-events-none" : ""}>
                <RoadmapTimeline
                  roadmap={draft}
                  rows={visibleRows}
                  canEdit={isAdmin}
                  onAddItem={handleAddItem}
                  onEditBar={handleEditBar}
                  onEditMilestone={handleEditMilestone}
                  onBarDatesChange={handleBarDatesChange}
                  onEditRow={(row) =>
                    setRowDraft({ id: row.id, title: row.title, color: row.color })
                  }
                  onMoveRow={handleMoveRow}
                />
              </div>
            )}
          </>
        )}

        <CreateRoadmapModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onSubmit={handleCreate}
        />
        <DeleteRoadmapModal
          open={deleteOpen}
          roadmapName={saved?.name ?? ""}
          onClose={() => setDeleteOpen(false)}
          onSubmit={handleDelete}
        />
        <UnsavedChangesModal
          open={pendingAction !== null}
          saving={saving}
          onSave={() => void handleUnsavedSave()}
          onDiscard={handleUnsavedDiscard}
          onCancel={() => setPendingAction(null)}
        />
        <RoadmapItemModal
          item={itemDraft}
          rows={allRows}
          onClose={() => setItemDraft(null)}
          onSubmit={handleItemSubmit}
          onDelete={handleItemDelete}
        />
        <RoadmapRowModal
          row={rowDraft}
          onClose={() => setRowDraft(null)}
          onSubmit={handleRowSubmit}
          onDelete={handleRowDelete}
        />
      </main>
    </div>
  );
}
