"use client";

import {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  buildColumns,
  dayToFraction,
  formatDay,
  formatFullDate,
  formatShortDate,
  fractionToDay,
  groupColumns,
  packLanes,
  parseDay,
  TimelineColumn,
} from "@/lib/roadmapDates";
import { Roadmap, RoadmapBar, RoadmapMilestone, RoadmapRow } from "@/lib/types";
import { ROADMAP_COLOR_STYLES } from "./roadmapStyles";

const LABEL_WIDTH = 148;
const DAY_COLUMN_MIN_WIDTH = 30;
const MONTH_COLUMN_MIN_WIDTH = 72;
const BAR_HEIGHT = 32;
const BAR_GAP = 6;
const LANE_PADDING = 8;
const MILESTONE_STRIP_HEIGHT = 24;
const DRAG_THRESHOLD_PX = 4;

const GRID_LINE = "linear-gradient(to right, rgba(148, 163, 184, 0.3) 1px, transparent 1px)";

const INFO_CARD_WIDTH = 288;
const INFO_CARD_MAX_HEIGHT = 320;

type DragMode = "move" | "resize-start" | "resize-end";

interface ItemInfo {
  x: number;
  y: number;
  kind: "bar" | "milestone";
  title: string;
  rowTitle: string;
  /** Tailwind class of the color dot. */
  swatch: string;
  dates: string;
  duration?: string;
  owner?: string;
  description?: string;
}

interface DragPreview {
  barId: string;
  start: number;
  end: number;
}

interface RoadmapTimelineProps {
  roadmap: Roadmap;
  /** Rows to draw, already filtered by visibility. */
  rows: RoadmapRow[];
  canEdit: boolean;
  onAddItem: (rowId: string, day: string) => void;
  onEditBar: (rowId: string, bar: RoadmapBar) => void;
  onEditMilestone: (rowId: string, milestone: RoadmapMilestone) => void;
  onBarDatesChange: (rowId: string, barId: string, start: string, end: string) => void;
  onEditRow: (row: RoadmapRow) => void;
  onMoveRow: (rowId: string, direction: -1 | 1) => void;
}

function pointerFraction(clientX: number, rect: DOMRect): number {
  return rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
}

function barTooltip(bar: RoadmapBar, start: number, end: number): string {
  const lines = [bar.title, `${formatFullDate(start)} – ${formatFullDate(end)}`];
  if (bar.owner) {
    lines.push(`Owner: ${bar.owner}`);
  }
  if (bar.description) {
    lines.push("", bar.description);
  }
  return lines.join("\n");
}

export default function RoadmapTimeline({
  roadmap,
  rows,
  canEdit,
  onAddItem,
  onEditBar,
  onEditMilestone,
  onBarDatesChange,
  onEditRow,
  onMoveRow,
}: RoadmapTimelineProps) {
  const columns = useMemo<TimelineColumn[]>(() => {
    const startDay = parseDay(roadmap.rangeStart);
    const endDay = parseDay(roadmap.rangeEnd);
    if (startDay === null || endDay === null) {
      return [];
    }
    return buildColumns(roadmap.resolution, startDay, endDay);
  }, [roadmap.rangeStart, roadmap.rangeEnd, roadmap.resolution]);

  const groups = useMemo(() => groupColumns(columns), [columns]);

  const [dragPreview, setDragPreview] = useState<DragPreview | null>(null);
  const stopDragRef = useRef<(() => void) | null>(null);
  // A drag that ends over empty track space would otherwise count as a click there.
  const suppressTrackClickRef = useRef(false);

  useEffect(() => {
    return () => {
      stopDragRef.current?.();
    };
  }, []);

  /** Details card opened with a right click on a bar or a milestone. */
  const [info, setInfo] = useState<ItemInfo | null>(null);
  const infoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!info) {
      return;
    }

    const close = () => setInfo(null);
    const handlePointerDown = (event: PointerEvent) => {
      if (!infoRef.current?.contains(event.target as Node)) {
        close();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [info]);

  const openInfo = (event: ReactMouseEvent<HTMLElement>, details: Omit<ItemInfo, "x" | "y">) => {
    event.preventDefault();
    event.stopPropagation();
    setInfo({
      ...details,
      // Keep the card inside the window.
      x: Math.max(8, Math.min(event.clientX, window.innerWidth - INFO_CARD_WIDTH - 8)),
      y: Math.max(8, Math.min(event.clientY, window.innerHeight - INFO_CARD_MAX_HEIGHT - 8)),
    });
  };

  if (columns.length === 0) {
    return null;
  }

  const columnCount = columns.length;
  const firstDay = columns[0].startDay;
  const lastColumn = columns[columnCount - 1];
  const lastDay = lastColumn.startDay + lastColumn.length - 1;
  const isDayView = roadmap.resolution === "days";
  const columnMinWidth = isDayView ? DAY_COLUMN_MIN_WIDTH : MONTH_COLUMN_MIN_WIDTH;
  const gridTemplateColumns = `repeat(${columnCount}, minmax(0, 1fr))`;

  const startBarDrag = (
    event: ReactPointerEvent<HTMLElement>,
    rowId: string,
    bar: RoadmapBar,
    mode: DragMode
  ) => {
    if (!canEdit || event.button !== 0) {
      return;
    }

    const track = event.currentTarget.closest<HTMLElement>("[data-roadmap-track]");
    const originalStart = parseDay(bar.start);
    const originalEnd = parseDay(bar.end);
    if (!track || originalStart === null || originalEnd === null) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    stopDragRef.current?.();

    const rect = track.getBoundingClientRect();
    const startX = event.clientX;
    const pointerStartDay = fractionToDay(pointerFraction(startX, rect), columns);
    let moved = false;
    let start = originalStart;
    let end = originalEnd;

    const handleMove = (moveEvent: PointerEvent) => {
      if (!moved && Math.abs(moveEvent.clientX - startX) < DRAG_THRESHOLD_PX) {
        return;
      }
      moved = true;

      const delta =
        fractionToDay(pointerFraction(moveEvent.clientX, rect), columns) - pointerStartDay;

      if (mode === "move") {
        start = originalStart + delta;
        end = originalEnd + delta;
      } else if (mode === "resize-start") {
        start = Math.min(originalStart + delta, originalEnd);
      } else {
        end = Math.max(originalEnd + delta, originalStart);
      }

      setDragPreview({ barId: bar.id, start, end });
    };

    const stop = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleCancel);
      stopDragRef.current = null;
      setDragPreview(null);
    };

    const handleUp = () => {
      stop();

      if (!moved) {
        if (mode === "move") {
          onEditBar(rowId, bar);
        }
        return;
      }

      suppressTrackClickRef.current = true;
      window.setTimeout(() => {
        suppressTrackClickRef.current = false;
      }, 0);

      if (start !== originalStart || end !== originalEnd) {
        onBarDatesChange(rowId, bar.id, formatDay(start), formatDay(end));
      }
    };

    const handleCancel = () => {
      stop();
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleCancel);
    stopDragRef.current = stop;
  };

  const handleTrackClick = (event: ReactMouseEvent<HTMLDivElement>, rowId: string) => {
    if (!canEdit || event.target !== event.currentTarget || suppressTrackClickRef.current) {
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const day = fractionToDay(pointerFraction(event.clientX, rect), columns);
    onAddItem(rowId, formatDay(day));
  };

  const handleBarKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>,
    rowId: string,
    bar: RoadmapBar
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onEditBar(rowId, bar);
    }
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div style={{ minWidth: LABEL_WIDTH + columnCount * columnMinWidth }}>
        {/* Year (month view) or month (day view) */}
        <div className="flex">
          <div
            className="sticky left-0 z-20 shrink-0 bg-white dark:bg-slate-800"
            style={{ width: LABEL_WIDTH }}
          />
          <div className="grid flex-1" style={{ gridTemplateColumns }}>
            {groups.map((group) => (
              <div
                key={group.key}
                className="truncate border-s border-slate-200 px-2 py-2 text-center text-sm font-bold text-slate-700 first:border-s-0 dark:border-slate-700 dark:text-slate-100"
                style={{ gridColumn: `span ${group.span}` }}
              >
                {group.label}
              </div>
            ))}
          </div>
        </div>

        {/* Column names */}
        <div className="flex">
          <div
            className="sticky left-0 z-20 shrink-0 bg-white dark:bg-slate-800"
            style={{ width: LABEL_WIDTH }}
          />
          <div className="grid flex-1 gap-px pb-2" style={{ gridTemplateColumns }}>
            {columns.map((column) => (
              <div
                key={column.key}
                className="mx-px rounded bg-slate-100 py-1 text-center text-[11px] font-semibold leading-tight text-slate-600 dark:bg-slate-700 dark:text-slate-200"
              >
                <div>{column.label}</div>
                {column.subLabel ? (
                  <div className="text-[9px] font-normal text-slate-400 dark:text-slate-400">
                    {column.subLabel}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        {rows.map((row, rowIndex) => {
          const style = ROADMAP_COLOR_STYLES[row.color] ?? ROADMAP_COLOR_STYLES.teal;

          const visibleBars = row.bars
            .map((bar) => {
              const preview = dragPreview?.barId === bar.id ? dragPreview : null;
              const start = preview ? preview.start : parseDay(bar.start);
              const end = preview ? preview.end : parseDay(bar.end);
              return { bar, start, end };
            })
            .filter(
              (entry): entry is { bar: RoadmapBar; start: number; end: number } =>
                entry.start !== null &&
                entry.end !== null &&
                entry.end >= firstDay &&
                entry.start <= lastDay
            );

          const { lanes, laneCount } = packLanes(visibleBars);

          const visibleMilestones = row.milestones
            .map((milestone) => ({ milestone, day: parseDay(milestone.date) }))
            .filter(
              (entry): entry is { milestone: RoadmapMilestone; day: number } =>
                entry.day !== null && entry.day >= firstDay && entry.day <= lastDay
            );

          const barsHeight = laneCount * BAR_HEIGHT + (laneCount - 1) * BAR_GAP;
          const trackHeight =
            LANE_PADDING * 2 +
            barsHeight +
            (visibleMilestones.length > 0 ? MILESTONE_STRIP_HEIGHT : 0);
          const isEmpty = visibleBars.length === 0 && visibleMilestones.length === 0;

          return (
            <div key={row.id} className="flex border-t-4 border-white dark:border-slate-800">
              <div
                className={`sticky left-0 z-10 flex shrink-0 items-center gap-1 px-2 ${style.label}`}
                style={{ width: LABEL_WIDTH }}
              >
                {canEdit ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onEditRow(row)}
                      title="Edit row"
                      className="min-w-0 flex-1 break-words py-2 text-center text-sm font-bold hover:underline"
                    >
                      {row.title}
                    </button>
                    <div className="flex flex-col text-xs leading-none opacity-80">
                      <button
                        type="button"
                        onClick={() => onMoveRow(row.id, -1)}
                        disabled={rowIndex === 0}
                        aria-label={`Move ${row.title} up`}
                        title="Move up"
                        className="px-1 py-0.5 hover:opacity-100 disabled:opacity-30"
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveRow(row.id, 1)}
                        disabled={rowIndex === rows.length - 1}
                        aria-label={`Move ${row.title} down`}
                        title="Move down"
                        className="px-1 py-0.5 hover:opacity-100 disabled:opacity-30"
                      >
                        ▼
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="min-w-0 flex-1 break-words py-2 text-center text-sm font-bold">
                    {row.title}
                  </div>
                )}
              </div>

              <div
                data-roadmap-track
                onClick={(event) => handleTrackClick(event, row.id)}
                className={`relative flex-1 ${style.lane} ${canEdit ? "cursor-copy" : ""}`}
                style={{
                  height: trackHeight,
                  backgroundImage: GRID_LINE,
                  backgroundSize: `${100 / columnCount}% 100%`,
                }}
              >
                {isEmpty && canEdit ? (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                    Click anywhere in this row to add a bar or a milestone
                  </span>
                ) : null}

                {visibleBars.map(({ bar, start, end }, index) => {
                  const left = dayToFraction(start, columns);
                  const right = dayToFraction(end + 1, columns);
                  const barStyle = ROADMAP_COLOR_STYLES[bar.color] ?? ROADMAP_COLOR_STYLES.teal;
                  const isDragging = dragPreview?.barId === bar.id;

                  return (
                    <div
                      key={bar.id}
                      role={canEdit ? "button" : undefined}
                      tabIndex={canEdit ? 0 : undefined}
                      title={barTooltip(bar, start, end)}
                      onPointerDown={(event) => startBarDrag(event, row.id, bar, "move")}
                      onContextMenu={(event) =>
                        openInfo(event, {
                          kind: "bar",
                          title: bar.title,
                          rowTitle: row.title,
                          swatch: barStyle.swatch,
                          dates: `${formatFullDate(start)} – ${formatFullDate(end)}`,
                          duration: `${end - start + 1} ${end === start ? "day" : "days"}`,
                          owner: bar.owner,
                          description: bar.description,
                        })
                      }
                      onKeyDown={
                        canEdit ? (event) => handleBarKeyDown(event, row.id, bar) : undefined
                      }
                      className={`absolute flex items-center overflow-hidden rounded-md px-2 text-xs font-semibold shadow-sm ${
                        barStyle.bar
                      } ${canEdit ? "cursor-grab touch-none select-none" : ""} ${
                        isDragging ? "z-10 cursor-grabbing opacity-90 ring-2 ring-indigo-400" : ""
                      }`}
                      style={{
                        left: `${left * 100}%`,
                        width: `max(${(right - left) * 100}%, 8px)`,
                        top: LANE_PADDING + lanes[index] * (BAR_HEIGHT + BAR_GAP),
                        height: BAR_HEIGHT,
                      }}
                    >
                      <span className="min-w-0 truncate leading-tight">
                        {bar.title}
                        {bar.owner ? (
                          <span className="ms-1 font-normal opacity-80">· {bar.owner}</span>
                        ) : null}
                      </span>

                      {canEdit ? (
                        <>
                          <span
                            aria-hidden="true"
                            onPointerDown={(event) =>
                              startBarDrag(event, row.id, bar, "resize-start")
                            }
                            className="absolute inset-y-0 left-0 w-2 cursor-ew-resize hover:bg-black/20"
                          />
                          <span
                            aria-hidden="true"
                            onPointerDown={(event) =>
                              startBarDrag(event, row.id, bar, "resize-end")
                            }
                            className="absolute inset-y-0 right-0 w-2 cursor-ew-resize hover:bg-black/20"
                          />
                        </>
                      ) : null}
                    </div>
                  );
                })}

                {visibleMilestones.map(({ milestone, day }) => {
                  const position = dayToFraction(day, columns);
                  const alignEnd = position > 0.8;
                  const text = `${milestone.title} · ${formatShortDate(day)}`;
                  const className = `absolute whitespace-nowrap rounded px-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 ${
                    canEdit ? "hover:bg-white/70 dark:hover:bg-slate-700/70" : ""
                  }`;
                  const positionStyle = {
                    left: `${position * 100}%`,
                    bottom: 4,
                    transform: alignEnd ? "translateX(-100%)" : undefined,
                  };
                  const content = alignEnd ? `${text} ★` : `★ ${text}`;
                  const handleContextMenu = (event: ReactMouseEvent<HTMLElement>) =>
                    openInfo(event, {
                      kind: "milestone",
                      title: milestone.title,
                      rowTitle: row.title,
                      swatch: style.swatch,
                      dates: formatFullDate(day),
                    });

                  return canEdit ? (
                    <button
                      key={milestone.id}
                      type="button"
                      title={`${milestone.title} — ${formatFullDate(day)}`}
                      onClick={() => onEditMilestone(row.id, milestone)}
                      onContextMenu={handleContextMenu}
                      className={className}
                      style={positionStyle}
                    >
                      {content}
                    </button>
                  ) : (
                    <span
                      key={milestone.id}
                      title={`${milestone.title} — ${formatFullDate(day)}`}
                      onContextMenu={handleContextMenu}
                      className={className}
                      style={positionStyle}
                    >
                      {content}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {info ? (
        <div
          ref={infoRef}
          role="dialog"
          aria-label={`${info.title} details`}
          onContextMenu={(event) => event.preventDefault()}
          className="fixed z-40 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 shadow-xl dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          style={{
            left: info.x,
            top: info.y,
            width: INFO_CARD_WIDTH,
            maxHeight: INFO_CARD_MAX_HEIGHT,
          }}
        >
          <div className="flex items-start gap-2">
            <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${info.swatch}`} />
            <h4 className="min-w-0 flex-1 break-words font-bold text-slate-900 dark:text-white">
              {info.kind === "milestone" ? "★ " : ""}
              {info.title}
            </h4>
            <button
              type="button"
              onClick={() => setInfo(null)}
              aria-label="Close"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              ✕
            </button>
          </div>

          <dl className="mt-3 space-y-2">
            <div>
              <dt className="text-xs font-medium text-slate-400">
                {info.kind === "bar" ? "Dates" : "Date"}
              </dt>
              <dd>
                {info.dates}
                {info.duration ? (
                  <span className="text-slate-400"> · {info.duration}</span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-400">Row</dt>
              <dd className="break-words">{info.rowTitle}</dd>
            </div>
            {info.owner ? (
              <div>
                <dt className="text-xs font-medium text-slate-400">Owner</dt>
                <dd className="break-words">{info.owner}</dd>
              </div>
            ) : null}
            {info.description ? (
              <div>
                <dt className="text-xs font-medium text-slate-400">Description</dt>
                <dd className="whitespace-pre-wrap break-words">{info.description}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
    </div>
  );
}
