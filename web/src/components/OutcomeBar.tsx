import { chipColor, getTeam, textOn } from "@/config/teams";
import { percent } from "@/lib/format";
import { OUTCOMES, type Outcome } from "@/lib/matches";
import type { TeamCode } from "@/lib/types";

const DRAW = "#C7D3DE";
const LABEL_FROM = 0.12; // narrower segments cannot hold their percentage

// Home, draw and away as one band in the two clubs' colors, like a scarf.
export function OutcomeBar({
  home,
  away,
  probs,
  label,
  thin = false,
}: {
  home: TeamCode;
  away: TeamCode;
  probs: Record<Outcome, number>;
  label: string;
  thin?: boolean;
}) {
  const fill: Record<Outcome, string> = { home: chipColor(getTeam(home)).hex, draw: DRAW, away: chipColor(getTeam(away)).hex };
  const text = `${label}: ${getTeam(home).shortName} ${percent(probs.home)}, draw ${percent(probs.draw)}, ${getTeam(away).shortName} ${percent(probs.away)}`;
  return (
    <div role="img" aria-label={text} className={`flex gap-[2px] ${thin ? "h-2" : "h-9"}`}>
      {OUTCOMES.map((o) => (
        <span
          key={o}
          className="grid min-w-0 place-items-center overflow-hidden text-sm font-bold"
          style={{ flexGrow: probs[o], flexBasis: 0, backgroundColor: fill[o], color: textOn(fill[o]) }}
        >
          {!thin && probs[o] >= LABEL_FROM && percent(probs[o])}
        </span>
      ))}
    </div>
  );
}
