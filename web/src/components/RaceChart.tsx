"use client";

import { useState } from "react";
import { chipColor, getTeam } from "@/config/teams";
import type { TeamCode } from "@/lib/types";

export type Track = { code: TeamCode; positions: number[] };

const W = 1000;
const H = 460;
const LEFT = 28;
const RIGHT = 60;
const TOP = 34;
const ROW = (H - TOP - 10) / 19;

// Every club's predicted finish, week by week. Tapping a club picks it out.
export function RaceChart({ weeks, tracks }: { weeks: number[]; tracks: Track[] }) {
  // Until something is tapped, the clubs that moved the most tell the story.
  const spread = (t: Track) => Math.max(...t.positions) - Math.min(...t.positions);
  const [picked, setPicked] = useState<TeamCode[]>(() =>
    [...tracks].sort((a, b) => spread(b) - spread(a)).slice(0, 4).map((t) => t.code),
  );
  const x = (i: number) => LEFT + (i * (W - LEFT - RIGHT)) / Math.max(1, weeks.length - 1);
  const y = (position: number) => TOP + (position - 1) * ROW;
  const toggle = (code: TeamCode) => setPicked((now) => (now.includes(code) ? now.filter((c) => c !== code) : [...now, code]));
  // Picked lines last, so they sit on top.
  const ordered = [...tracks].sort((a, b) => Number(picked.includes(a.code)) - Number(picked.includes(b.code)));

  return (
    <div className="bg-surface p-3 sm:p-5">
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Predicted finishing positions by matchweek">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[640px]" role="img" aria-label={`Predicted finish of all ${tracks.length} clubs from matchweek ${weeks[0]} to ${weeks.at(-1)}. The same numbers are in each week's season table.`}>
          {weeks.map((week, i) => (
            <text key={week} x={x(i)} y={14} textAnchor="middle" fontSize={13} className="fill-muted">
              {week}
            </text>
          ))}
          {[1, 4, 17, 20].map((position) => (
            <text key={position} x={0} y={y(position) + 4} fontSize={13} className="fill-muted">
              {position}
            </text>
          ))}
          {/* Below the top four, and above the relegation places. */}
          {[4.5, 17.5].map((position) => (
            <line key={position} x1={LEFT} x2={W - RIGHT} y1={y(position)} y2={y(position)} className="stroke-outline" strokeDasharray="3 5" />
          ))}
          {ordered.map(({ code, positions }) => {
            const on = picked.includes(code);
            const color = chipColor(getTeam(code)).hex;
            return (
              <g key={code} onClick={() => toggle(code)} className="cursor-pointer">
                <polyline
                  points={positions.map((p, i) => `${x(i)},${y(p)}`).join(" ")}
                  fill="none"
                  stroke={on ? color : "var(--color-rule)"}
                  strokeWidth={on ? 5 : 2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <text
                  x={W - RIGHT + 12}
                  y={y(positions[positions.length - 1]) + 5}
                  fontSize={14}
                  fontWeight={on ? 800 : 500}
                  className={on ? "fill-ink" : "fill-muted"}
                >
                  {code}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div role="group" aria-label="Clubs shown in color" className="mt-3 flex flex-wrap gap-1.5">
        {[...tracks]
          .sort((a, b) => a.positions[a.positions.length - 1] - b.positions[b.positions.length - 1])
          .map(({ code }) => {
            const on = picked.includes(code);
            return (
              <button
                key={code}
                type="button"
                aria-pressed={on}
                aria-label={getTeam(code).name}
                onClick={() => toggle(code)}
                className={`flex h-9 cursor-pointer items-center gap-1.5 border px-2 text-sm font-semibold ${on ? "border-ink" : "border-rule text-muted hover:border-outline"}`}
              >
                <span aria-hidden="true" className="size-3" style={{ backgroundColor: on ? chipColor(getTeam(code)).hex : "var(--color-rule)" }} />
                {code}
              </button>
            );
          })}
      </div>
    </div>
  );
}
