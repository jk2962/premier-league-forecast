import { getTeam } from "@/config/teams";
import { percent, ukTime } from "@/lib/format";
import { OUTCOMES, biggestGap, lockedInTime, marketProbs, modelProbs, outcomeOf, type Outcome } from "@/lib/matches";
import type { Match } from "@/lib/types";
import { OutcomeBar } from "./OutcomeBar";

// One fixture: the forecast, the bookmakers' view, and the result once played.
// `now` is the request time, used only to tell "not yet played" from "result pending".
export function MatchCard({ match, now }: { match: Match; now: number }) {
  const { home, away, result } = match;
  const model = modelProbs(match);
  const market = marketProbs(match);
  const [homeTeam, awayTeam] = [getTeam(home), getTeam(away)];
  const name: Record<Outcome, string> = { home: homeTeam.shortName, draw: "Draw", away: awayTeam.shortName };
  const gap = biggestGap(match);
  const outcome = result && outcomeOf(result);
  const { likelyScore: likely, expectedGoals: goals, analysis } = match.prediction;

  return (
    <article aria-label={`${homeTeam.name} v ${awayTeam.name}`} className="bg-surface p-4 sm:p-5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <h3 className="text-lg leading-tight font-bold">{homeTeam.shortName}</h3>
        {/* The actual score. The kickoff time until the match is played, never 0–0. */}
        {result ? (
          <p className="wide text-3xl" aria-label={`Final score ${result.home} to ${result.away}`}>
            {result.home}–{result.away}
          </p>
        ) : (
          <p className="text-center font-semibold text-muted">
            <time dateTime={match.kickoff}>{Date.parse(match.kickoff) <= now ? "Result pending" : ukTime(match.kickoff)}</time>
          </p>
        )}
        <h3 className="text-right text-lg leading-tight font-bold">{awayTeam.shortName}</h3>
      </div>

      <div className="mt-4 space-y-1">
        <OutcomeBar home={home} away={away} probs={model} label="Fulltime" />
        {market && <OutcomeBar home={home} away={away} probs={market} label="Bookmakers" thin />}
      </div>
      <p className="mt-1.5 flex justify-between gap-2 text-sm">
        {OUTCOMES.map((o) => (
          <span key={o} className={o === outcome ? "font-bold" : "text-muted"}>
            {name[o]} {percent(model[o])}
          </span>
        ))}
      </p>

      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted">Likeliest score</dt>
        <dd>
          {likely.home}–{likely.away}, a {percent(likely.probability)} chance
        </dd>
        <dt className="text-muted">Expected goals</dt>
        <dd>
          {goals.home.toFixed(1)}–{goals.away.toFixed(1)}
        </dd>
        {market && (
          <>
            <dt className="text-muted">Bookmakers</dt>
            <dd>
              {OUTCOMES.map((o) => percent(market[o])).join(" / ")}
              {gap && <>, furthest from us on {gap === "draw" ? "the draw" : name[gap]}</>}
            </dd>
          </>
        )}
      </dl>
      {!lockedInTime(match) && <p className="mt-3 text-sm font-medium">Locked after kickoff, so not counted.</p>}
      {analysis && <p className="mt-3 max-w-prose border-t border-rule pt-3 text-sm leading-relaxed">{analysis}</p>}
    </article>
  );
}
