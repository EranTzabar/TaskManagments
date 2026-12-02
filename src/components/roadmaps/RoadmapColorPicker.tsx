"use client";

import { RoadmapColor } from "@/lib/types";
import { ROADMAP_COLORS } from "@/lib/utils";
import { ROADMAP_COLOR_STYLES } from "./roadmapStyles";

interface RoadmapColorPickerProps {
  value: RoadmapColor;
  onChange: (color: RoadmapColor) => void;
}

export default function RoadmapColorPicker({ value, onChange }: RoadmapColorPickerProps) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color">
      {ROADMAP_COLORS.map((color) => {
        const style = ROADMAP_COLOR_STYLES[color];
        const selected = color === value;

        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={style.name}
            title={style.name}
            onClick={() => onChange(color)}
            className={`h-7 w-7 rounded-full transition ${style.swatch} ${
              selected
                ? "ring-2 ring-offset-2 ring-slate-700 dark:ring-slate-100 dark:ring-offset-slate-800"
                : "opacity-80 hover:opacity-100"
            }`}
          />
        );
      })}
    </div>
  );
}
