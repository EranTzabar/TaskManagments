interface RoadmapIconProps {
  className?: string;
}

/** Small timeline (Gantt) picture used for the roadmaps link on the board. */
export default function RoadmapIcon({ className = "h-8 w-8" }: RoadmapIconProps) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="2" y="3" width="28" height="26" rx="5" className="fill-white dark:fill-slate-800" />
      <rect
        x="2"
        y="3"
        width="28"
        height="26"
        rx="5"
        strokeWidth="1.5"
        className="stroke-slate-300 dark:stroke-slate-600"
      />
      <path d="M12 3.5v25M21 3.5v25" strokeWidth="1" className="stroke-slate-200 dark:stroke-slate-700" />
      <rect x="5" y="8" width="11" height="4" rx="2" className="fill-teal-500" />
      <rect x="10" y="14" width="14" height="4" rx="2" className="fill-cyan-500" />
      <rect x="16" y="20" width="11" height="4" rx="2" className="fill-pink-500" />
    </svg>
  );
}
