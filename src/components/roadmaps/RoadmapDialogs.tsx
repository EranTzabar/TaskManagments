"use client";

import { FormEvent, useState } from "react";
import Modal from "@/components/ui/Modal";
import { ROADMAP_NAME_MAX_LENGTH } from "@/lib/utils";
import {
  ROADMAP_INPUT_CLASS,
  ROADMAP_LABEL_CLASS,
  ROADMAP_PRIMARY_BUTTON_CLASS,
  ROADMAP_SECONDARY_BUTTON_CLASS,
} from "./roadmapStyles";

const TITLE_CLASS = "text-xl font-bold text-slate-800 dark:text-white pe-8";
const TEXT_CLASS = "text-sm text-slate-500 dark:text-slate-400 mt-1";
const ERROR_CLASS = "text-sm text-red-600 dark:text-red-400";

interface CreateRoadmapModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
}

export function CreateRoadmapModal({ open, onClose, onSubmit }: CreateRoadmapModalProps) {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    if (submitting) {
      return;
    }
    setName("");
    setError(null);
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give the roadmap a name");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      await onSubmit(trimmed);
      setName("");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to create roadmap");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={handleClose} className="max-w-md" closeSide="right" closeLabel="Close">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <h3 className={TITLE_CLASS}>New roadmap</h3>
          <p className={TEXT_CLASS}>
            It starts empty, showing the months of this year. You can change that afterwards.
          </p>
        </div>

        <div>
          <label htmlFor="roadmap-name" className={ROADMAP_LABEL_CLASS}>
            Name
          </label>
          <input
            id="roadmap-name"
            type="text"
            value={name}
            maxLength={ROADMAP_NAME_MAX_LENGTH}
            onChange={(event) => setName(event.target.value)}
            className={ROADMAP_INPUT_CLASS}
            autoFocus
          />
        </div>

        {error ? (
          <p className={ERROR_CLASS} role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className={ROADMAP_SECONDARY_BUTTON_CLASS}
          >
            Cancel
          </button>
          <button type="submit" disabled={submitting} className={ROADMAP_PRIMARY_BUTTON_CLASS}>
            {submitting ? "Creating..." : "Create"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface DeleteRoadmapModalProps {
  open: boolean;
  roadmapName: string;
  onClose: () => void;
  onSubmit: () => Promise<void>;
}

export function DeleteRoadmapModal({
  open,
  roadmapName,
  onClose,
  onSubmit,
}: DeleteRoadmapModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    if (submitting) {
      return;
    }
    setError(null);
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await onSubmit();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to delete roadmap");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={handleClose} className="max-w-md" closeSide="right" closeLabel="Close">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <h3 className={TITLE_CLASS}>Delete roadmap</h3>
          <p className={TEXT_CLASS}>
            This permanently deletes &quot;{roadmapName}&quot; with all its rows and bars, for
            everyone. It cannot be undone.
          </p>
        </div>

        {error ? (
          <p className={ERROR_CLASS} role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className={ROADMAP_SECONDARY_BUTTON_CLASS}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition shadow disabled:opacity-60"
          >
            {submitting ? "Deleting..." : "Delete roadmap"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface UnsavedChangesModalProps {
  open: boolean;
  saving: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

export function UnsavedChangesModal({
  open,
  saving,
  onSave,
  onDiscard,
  onCancel,
}: UnsavedChangesModalProps) {
  const handleCancel = () => {
    if (!saving) {
      onCancel();
    }
  };

  return (
    <Modal open={open} onClose={handleCancel} className="max-w-md" closeSide="right" closeLabel="Close">
      <div className="space-y-4">
        <div>
          <h3 className={TITLE_CLASS}>Unsaved changes</h3>
          <p className={TEXT_CLASS}>
            This roadmap has changes that were not saved. Save them before continuing?
          </p>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={handleCancel}
            disabled={saving}
            className={ROADMAP_SECONDARY_BUTTON_CLASS}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onDiscard}
            disabled={saving}
            className="px-3 py-2 text-sm font-medium rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition disabled:opacity-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
          >
            Discard changes
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className={ROADMAP_PRIMARY_BUTTON_CLASS}
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
