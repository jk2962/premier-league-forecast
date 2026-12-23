import type { WeekSummary } from "@/lib/matches";

// Mean error of the three forecasters on one scale. The track runs from 0 to
// just past the worst of them, so the lengths compare honestly.
export function ScoreLine({ rps }: { rps: NonNullable<WeekSummary["rps"]> }) {
  const rows: [string, number][] = [
    ["Fulltime", rps.model],
    ["Bookmakers", rps.market],
    ["Guessing from averages", rps.naive],
  ];
  const top = Math.max(...rows.map(([, value]) => value)) * 1.05;
  return (
    <dl className="grid max-w-xl grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2">
      {rows.map(([label, value], i) => (
        <div key={label} className="contents">
          <dt className={i === 0 ? "font-bold" : ""}>{label}</dt>
          <dd aria-hidden="true" className="h-3">
            <span className={`block h-full ${i === 0 ? "bg-ink" : "bg-outline"}`} style={{ width: `${(value / top) * 100}%` }} />
          </dd>
          <dd className={`text-right ${i === 0 ? "font-bold" : ""}`}>{value.toFixed(3)}</dd>
        </div>
      ))}
    </dl>
  );
}
