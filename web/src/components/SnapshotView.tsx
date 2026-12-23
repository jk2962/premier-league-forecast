import { getSnapshot } from "@/lib/api";
import { ukDate } from "@/lib/format";
import { ErrorNote } from "./ErrorNote";
import { ForecastTable } from "./ForecastTable";
import { PositionGrid } from "./PositionGrid";

// The season-table page body: where the model expects each club to finish, next
// to where it stands now, and how the forecast moved since last week.
export async function SnapshotView({ matchweek, hasPrevious }: { matchweek: number; hasPrevious: boolean }) {
  const [current, earlier] = await Promise.all([
    getSnapshot(matchweek),
    hasPrevious ? getSnapshot(matchweek - 1) : null,
  ]);
  const title = <h1 className="wide text-3xl sm:text-4xl">Season forecast before matchweek {matchweek}</h1>;

  if (!current.ok) {
    return (
      <>
        {title}
        <div className="mt-6">
          <ErrorNote message={current.error} />
        </div>
      </>
    );
  }

  const snapshot = current.data;
  const rows = [...snapshot.predictedTable].sort((a, b) => a.predictedPosition - b.predictedPosition);
  // Before anyone has played, the standings are only alphabetical: show dashes.
  const actual = new Map(snapshot.actualTable.filter((row) => row.played > 0).map((row) => [row.teamCode, row]));
  const previous = earlier?.ok
    ? new Map(earlier.data.predictedTable.map((row) => [row.teamCode, row.predictedPosition]))
    : null;

  return (
    <>
      {title}
      <p className="mt-2 max-w-prose text-muted">
        The rest of the season played out 10,000 times, using matches up to {ukDate(snapshot.dataThrough)}.
        {hasPrevious && !previous && ` The matchweek ${matchweek - 1} forecast could not be loaded, so changes are not shown.`}
      </p>

      <div className="mt-6 bg-surface px-2 py-3 sm:px-5">
        <ForecastTable matchweek={matchweek} rows={rows} actual={actual} previous={previous} />
      </div>

      <h2 className="mt-12 text-xl font-bold">Where each club could finish</h2>
      <p className="mt-1 mb-4 max-w-prose text-sm text-muted">
        The stronger the color, the more likely the position. Chances of 10% or more are written in.
      </p>
      <PositionGrid rows={rows} />
    </>
  );
}
