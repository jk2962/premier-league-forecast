import { Suspense } from "react";
import Link from "next/link";
import { ErrorNote } from "@/components/ErrorNote";
import { Header, SHELL } from "@/components/Header";
import { OutcomeBar } from "@/components/OutcomeBar";
import { RaceChart, type Track } from "@/components/RaceChart";
import { ScoreLine } from "@/components/ScoreLine";
import { getTeam } from "@/config/teams";
import { getMatches, getMatchweeks, getSnapshot } from "@/lib/api";
import { percent } from "@/lib/format";
import { modelProbs, summarize } from "@/lib/matches";

const LINK = "font-semibold underline underline-offset-4";

export default function Home() {
  return (
    <>
      <Header />
      <main className={`${SHELL} py-10 sm:py-14`}>
        <Suspense fallback={<p className="text-muted">Loading the forecast…</p>}>
          <Season />
        </Suspense>
      </main>
    </>
  );
}

async function Season() {
  const list = await getMatchweeks();
  if (!list.ok || list.data.length === 0) {
    return <ErrorNote message={list.ok ? "No matchweek has a forecast yet." : list.error} />;
  }
  const weeks = [...list.data].sort((a, b) => a.matchweek - b.matchweek);
  const [matchResults, snapshotResults] = await Promise.all([
    Promise.all(weeks.map((w) => getMatches(w.matchweek))),
    Promise.all(weeks.map((w) => getSnapshot(w.matchweek))),
  ]);

  // The week to feature: the first one not yet complete, else the latest.
  const current = weeks.find((w) => w.status !== "complete") ?? weeks[weeks.length - 1];
  const n = current.matchweek;
  const thisWeek = matchResults[weeks.indexOf(current)];
  const fixtures = thisWeek.ok ? [...thisWeek.data].sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff)) : [];
  const season = summarize(matchResults.flatMap((r) => (r.ok ? r.data : []))).rps;

  const snapshots = snapshotResults.flatMap((r) => (r.ok ? [r.data] : []));
  const latest = snapshots.at(-1);
  const byTitle = latest ? [...latest.predictedTable].sort((a, b) => b.pTitle - a.pTitle) : [];
  const [leader, second] = byTitle;
  const drop = latest ? [...latest.predictedTable].sort((a, b) => b.pRelegation - a.pRelegation)[0] : undefined;
  const tracks: Track[] = byTitle.map(({ teamCode }) => ({
    code: teamCode,
    positions: snapshots.flatMap((s) => s.predictedTable.filter((r) => r.teamCode === teamCode).map((r) => r.predictedPosition)),
  }));

  return (
    <>
      {latest && leader && second && drop && (
        <section>
          <h1 className="wide max-w-4xl text-4xl sm:text-6xl">
            {getTeam(leader.teamCode).shortName} have a {percent(leader.pTitle)} chance of the title.
          </h1>
          <p className="mt-5 max-w-prose text-lg">
            {getTeam(second.teamCode).shortName} are next on {percent(second.pTitle)}. At the other end,{" "}
            {getTeam(drop.teamCode).shortName} go down {percent(drop.pRelegation)} of the time. That is from playing out the season
            10,000 times before matchweek {latest.matchweek}.
          </p>
          <div className="mt-8">
            <h2 className="mb-3 text-lg font-bold">Predicted finish, week by week</h2>
            <RaceChart weeks={snapshots.map((s) => s.matchweek)} tracks={tracks} />
            <p className="mt-3">
              <Link href={`/mw/${latest.matchweek}`} className={LINK}>
                See the full predicted table
              </Link>
            </p>
          </div>
        </section>
      )}

      {fixtures.length > 0 && (
        <section aria-labelledby="week" className="mt-14">
          <h2 id="week" className="wide text-2xl sm:text-3xl">
            Matchweek {n}
          </h2>
          <ul className="mt-4 divide-y divide-rule bg-surface">
            {fixtures.map((m) => (
              <li key={m.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-3 gap-y-2 px-4 py-3 md:grid-cols-[9rem_3.5rem_9rem_1fr]">
                <span className="font-semibold">{getTeam(m.home).shortName}</span>
                <span className="text-center font-bold">{m.result ? `${m.result.home}–${m.result.away}` : "v"}</span>
                <span className="text-right font-semibold md:text-left">{getTeam(m.away).shortName}</span>
                <div className="col-span-3 md:col-span-1">
                  <OutcomeBar home={m.home} away={m.away} probs={modelProbs(m)} label="Fulltime" />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted">Chance of a home win, a draw and an away win, left to right.</p>
          <p className="mt-3">
            <Link href={`/mw/${n}/matches`} className={LINK}>
              See every matchweek {n} forecast in detail
            </Link>
          </p>
        </section>
      )}

      {season && (
        <section aria-labelledby="record" className="mt-14">
          <h2 id="record" className="wide text-2xl sm:text-3xl">
            How good is it?
          </h2>
          <p className="mt-2 mb-5 max-w-prose text-muted">
            Average forecast error over {season.matches} matches this season. Lower is better.{" "}
            <Link href="/how-it-works" className="underline underline-offset-4">
              How this is measured
            </Link>
          </p>
          <ScoreLine rps={season} />
        </section>
      )}
    </>
  );
}
