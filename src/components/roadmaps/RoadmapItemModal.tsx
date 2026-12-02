"use client";

import { FormEvent, useState } from "react";
import Modal from "@/components/ui/Modal";
import { parseDay } from "@/lib/roadmapDates";
import { RoadmapColor } from "@/lib/types";
import {
  ROADMAP_BAR_DESCRIPTION_MAX_LENGTH,
  ROADMAP_BAR_OWNER_MAX_LENGTH,
  ROADMAP_ITEM_TITLE_MAX_LENGTH,
  ROADMAP_ROW_TITLE_MAX_LENGTH,
} from "@/lib/utils";
import RoadmapColorPicker from "./RoadmapColorPicker";
import {
  ROADMAP_DANGER_BUTTON_CLASS,
  ROADMAP_INPUT_CLASS,
  ROADMAP_LABEL_CLASS,
  ROADMAP_PRIMARY_BUTTON_CLASS,
  ROADMAP_SECONDARY_BUTTON_CLASS,
} from "./roadmapStyles";

const TITLE_CLASS = "text-xl font-bold text-slate-800 dark:text-white pe-8";
const ERROR_CLASS = "text-sm text-red-600 dark:text-red-400";

/** A bar or a milestone being added or edited. `id` is null for a new one. */
export interface RoadmapItemDraft {
  kind: "bar" | "milestone";
  id: string | null;
  rowId: string;
  title: string;
  /** Start of a bar, or the date of a milestone. */
  start: string;
  end: string;
  color: RoadmapColor;
  description: string;
  owner: string;
}

interface RoadmapItemModalProps {
  item: RoadmapItemDraft | null;
  rows: { id: string; title: string }[];
  onClose: () => void;
  onSubmit: (item: RoadmapItemDraft) => void;
  onDelete: (item: RoadmapItemDraft) => void;
}

export function RoadmapItemModal({ item, rows, onClose, onSubmit, onDelete }: RoadmapItemModalProps) {
  return (
    <Modal open={item !== null} onClose={onClose} closeSide="right" closeLabel="Close">
      {item ? (
        <ItemForm
          key={`${item.kind}-${item.id ?? "new"}-${item.rowId}-${item.start}`}
          initial={item}
          rows={rows}
          onClose={onClose}
          onSubmit={onSubmit}
          onDelete={onDelete}
        />
      ) : null}
    </Modal>
  );
}

interface ItemFormProps {
  initial: RoadmapItemDraft;
  rows: { id: string; title: string }[];
  onClose: () => void;
  onSubmit: (item: RoadmapItemDraft) => void;
  onDelete: (item: RoadmapItemDraft) => void;
}

function ItemForm({ initial, rows, onClose, onSubmit, onDelete }: ItemFormProps) {
  const [form, setForm] = useState<RoadmapItemDraft>(initial);
  const [error, setError] = useState<string | null>(null);

  const isNew = initial.id === null;
  const isBar = form.kind === "bar";

  const update = (patch: Partial<RoadmapItemDraft>) => {
    setForm((current) => ({ ...current, ...patch }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const title = form.title.trim();
    if (!title) {
      setError("Enter a title");
      return;
    }

    const startDay = parseDay(form.start);
    if (startDay === null) {
      setError(isBar ? "Choose a start date" : "Choose a date");
      return;
    }

    if (isBar) {
      const endDay = parseDay(form.end);
      if (endDay === null) {
        setError("Choose an end date");
        return;
      }
      if (endDay < startDay) {
        setError("The end date is before the start date");
        return;
      }
    }

    onSubmit({
      ...form,
      title,
      end: isBar ? form.end : form.start,
      description: form.description.trim(),
      owner: form.owner.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className={TITLE_CLASS}>
        {isNew ? "Add to roadmap" : isBar ? "Edit bar" : "Edit milestone"}
      </h3>

      {isNew ? (
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-600 overflow-hidden text-sm">
          {(["bar", "milestone"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => update({ kind })}
              className={`px-3 py-1.5 font-medium transition ${
                form.kind === kind
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700/50"
              }`}
            >
              {kind === "bar" ? "Bar" : "★ Milestone"}
            </button>
          ))}
        </div>
      ) : null}

      <div>
        <label htmlFor="roadmap-item-title" className={ROADMAP_LABEL_CLASS}>
          Title
        </label>
        <input
          id="roadmap-item-title"
          type="text"
          value={form.title}
          maxLength={ROADMAP_ITEM_TITLE_MAX_LENGTH}
          onChange={(event) => update({ title: event.target.value })}
          className={ROADMAP_INPUT_CLASS}
          autoFocus
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="roadmap-item-start" className={ROADMAP_LABEL_CLASS}>
            {isBar ? "Start date" : "Date"}
          </label>
          <input
            id="roadmap-item-start"
            type="date"
            value={form.start}
            onChange={(event) => update({ start: event.target.value })}
            className={ROADMAP_INPUT_CLASS}
          />
        </div>

        {isBar ? (
          <div>
            <label htmlFor="roadmap-item-end" className={ROADMAP_LABEL_CLASS}>
              End date
            </label>
            <input
              id="roadmap-item-end"
              type="date"
              value={form.end}
              min={form.start || undefined}
              onChange={(event) => update({ end: event.target.value })}
              className={ROADMAP_INPUT_CLASS}
            />
          </div>
        ) : null}
      </div>

      <div>
        <label htmlFor="roadmap-item-row" className={ROADMAP_LABEL_CLASS}>
          Row
        </label>
        <select
          id="roadmap-item-row"
          value={form.rowId}
          onChange={(event) => update({ rowId: event.target.value })}
          className={ROADMAP_INPUT_CLASS}
        >
          {rows.map((row) => (
            <option key={row.id} value={row.id}>
              {row.title}
            </option>
          ))}
        </select>
      </div>

      {isBar ? (
        <>
          <div>
            <span className={ROADMAP_LABEL_CLASS}>Color</span>
            <RoadmapColorPicker value={form.color} onChange={(color) => update({ color })} />
          </div>

          <div>
            <label htmlFor="roadmap-item-owner" className={ROADMAP_LABEL_CLASS}>
              Owner <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="roadmap-item-owner"
              type="text"
              value={form.owner}
              maxLength={ROADMAP_BAR_OWNER_MAX_LENGTH}
              onChange={(event) => update({ owner: event.target.value })}
              className={ROADMAP_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="roadmap-item-description" className={ROADMAP_LABEL_CLASS}>
              Description <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="roadmap-item-description"
              value={form.description}
              maxLength={ROADMAP_BAR_DESCRIPTION_MAX_LENGTH}
              rows={3}
              onChange={(event) => update({ description: event.target.value })}
              className={ROADMAP_INPUT_CLASS}
            />
          </div>
        </>
      ) : null}

      {error ? (
        <p className={ERROR_CLASS} role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 pt-2">
        {!isNew ? (
          <button
            type="button"
            onClick={() => onDelete(initial)}
            className={ROADMAP_DANGER_BUTTON_CLASS}
          >
            Remove
          </button>
        ) : null}
        <div className="ms-auto flex gap-2">
          <button type="button" onClick={onClose} className={ROADMAP_SECONDARY_BUTTON_CLASS}>
            Cancel
          </button>
          <button type="submit" className={ROADMAP_PRIMARY_BUTTON_CLASS}>
            {isNew ? "Add" : "Done"}
          </button>
        </div>
      </div>

      <p className="text-xs text-slate-400 dark:text-slate-500">
        Changes are kept only after you press Save on the roadmap.
      </p>
    </form>
  );
}

/** A row being added or edited. `id` is null for a new one. */
export interface RoadmapRowDraft {
  id: string | null;
  title: string;
  color: RoadmapColor;
}

interface RoadmapRowModalProps {
  row: RoadmapRowDraft | null;
  onClose: () => void;
  onSubmit: (row: RoadmapRowDraft) => void;
  onDelete: (rowId: string) => void;
}

export function RoadmapRowModal({ row, onClose, onSubmit, onDelete }: RoadmapRowModalProps) {
  return (
    <Modal
      open={row !== null}
      onClose={onClose}
      className="max-w-md"
      closeSide="right"
      closeLabel="Close"
    >
      {row ? (
        <RowForm
          key={row.id ?? "new"}
          initial={row}
          onClose={onClose}
          onSubmit={onSubmit}
          onDelete={onDelete}
        />
      ) : null}
    </Modal>
  );
}

interface RowFormProps {
  initial: RoadmapRowDraft;
  onClose: () => void;
  onSubmit: (row: RoadmapRowDraft) => void;
  onDelete: (rowId: string) => void;
}

function RowForm({ initial, onClose, onSubmit, onDelete }: RowFormProps) {
  const [title, setTitle] = useState(initial.title);
  const [color, setColor] = useState<RoadmapColor>(initial.color);
  const [error, setError] = useState<string | null>(null);

  const rowId = initial.id;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmed = title.trim();
    if (!trimmed) {
      setError("Enter a row name");
      return;
    }

    onSubmit({ id: rowId, title: trimmed, color });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className={TITLE_CLASS}>{rowId === null ? "Add row" : "Edit row"}</h3>

      <div>
        <label htmlFor="roadmap-row-title" className={ROADMAP_LABEL_CLASS}>
          Name
        </label>
        <input
          id="roadmap-row-title"
          type="text"
          value={title}
          maxLength={ROADMAP_ROW_TITLE_MAX_LENGTH}
          onChange={(event) => setTitle(event.target.value)}
          className={ROADMAP_INPUT_CLASS}
          autoFocus
        />
      </div>

      <div>
        <span className={ROADMAP_LABEL_CLASS}>Color</span>
        <RoadmapColorPicker value={color} onChange={setColor} />
      </div>

      {error ? (
        <p className={ERROR_CLASS} role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 pt-2">
        {rowId !== null ? (
          <button
            type="button"
            onClick={() => onDelete(rowId)}
            className={ROADMAP_DANGER_BUTTON_CLASS}
          >
            Remove row
          </button>
        ) : null}
        <div className="ms-auto flex gap-2">
          <button type="button" onClick={onClose} className={ROADMAP_SECONDARY_BUTTON_CLASS}>
            Cancel
          </button>
          <button type="submit" className={ROADMAP_PRIMARY_BUTTON_CLASS}>
            {rowId === null ? "Add" : "Done"}
          </button>
        </div>
      </div>
    </form>
  );
}
