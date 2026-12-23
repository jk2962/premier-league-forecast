import { MatchweekPage } from "@/components/MatchweekPage";
import { SnapshotView } from "@/components/SnapshotView";
import type { MatchweekSummary } from "@/lib/types";

// The page waits for the matchweek list so an unknown matchweek can be a real 404.
export const instant = false;

export default function SnapshotPage({ params }: PageProps<"/mw/[n]">) {
  return (
    <MatchweekPage
      params={params}
      tab="snapshot"
      render={(matchweek, matchweeks) => {
        const week = matchweeks.find((m) => m.matchweek === matchweek);
        const previous = matchweeks.find((m) => m.matchweek === matchweek - 1);
        const hasTable = (m?: MatchweekSummary) => Boolean(m && (m.tableLockedAt || m.tableRetrospective));
        if (!hasTable(week)) {
          return (
            <>
              <h1 className="wide text-3xl sm:text-4xl">Season forecast</h1>
              <p className="mt-3 text-muted">There is no season forecast for matchweek {matchweek}. Its match forecasts are under Matches.</p>
            </>
          );
        }
        return <SnapshotView matchweek={matchweek} hasPrevious={hasTable(previous)} />;
      }}
    />
  );
}
