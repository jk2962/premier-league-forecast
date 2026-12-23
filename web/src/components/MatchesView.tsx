import { getMatches, requestTime } from "@/lib/api";
import { ukDay } from "@/lib/format";
import { summarize } from "@/lib/matches";
import type { Match } from "@/lib/types";
import { ErrorNote } from "./ErrorNote";
import { MatchCard } from "./MatchCard";
import { ScoreLine } from "./ScoreLine";

// The Matches page body: how the week went, then every fixture by UK date.
export async function MatchesView({ matchweek }: { matchweek: number }) {
  const [result, now] = await Promise.all([getMatches(matchweek), requestTime()]);
  const title = <h1 className="wide text-3xl sm:text-4xl">Matchweek {matchweek}</h1>;

  if (!result.ok) {
    return (
      <>
        {title}
        <div className="mt-6">
          <ErrorNote message={result.error} />
        </div>
      </>
    );
  }

  const matches = [...result.data].sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
  const { rps, played, total } = summarize(matches);
  const days = new Map<string, Match[]>();
  for (const match of matches) days.set(ukDay(match.kickoff), [...(days.get(ukDay(match.kickoff)) ?? []), match]);

  return (
    <>
      {title}
      <p className="mt-2 max-w-prose text-muted">
        Each forecast uses only matches played before this round.
        {total > 0 && (played === 0 ? " Results appear after each match." : ` ${played} of ${total} played.`)}
      </p>
      {rps && (
        <section aria-label="Forecast error this week" className="mt-6">
          <ScoreLine rps={rps} />
          <p className="mt-2 text-sm text-muted">Average forecast error (RPS), lower is better. One week is a small sample.</p>
        </section>
      )}
      {matches.length === 0 && <p className="mt-6 text-muted">No fixtures are listed for this matchweek yet.</p>}

      {[...days].map(([day, dayMatches]) => (
        <section key={day} className="mt-10">
          <h2 className="text-lg font-bold">{day}</h2>
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            {dayMatches.map((match) => (
              <MatchCard key={match.id} match={match} now={now} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
