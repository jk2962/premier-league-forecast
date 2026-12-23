import { Suspense } from "react";
import Link from "next/link";
import { Header, SHELL } from "@/components/Header";
import { getMatchweeks } from "@/lib/api";

const LINK = "font-medium underline underline-offset-4";

// Where the forecasts are, for someone who asked for one that does not exist.
async function Pointers() {
  const result = await getMatchweeks();
  const weeks = result.ok
    ? result.data.filter((m) => Number.isInteger(m?.matchweek)).sort((a, b) => a.matchweek - b.matchweek)
    : [];
  const first = weeks.at(0);
  const latest = weeks.at(-1);
  if (!first || !latest) {
    return (
      <p className="mt-6">
        <Link href="/" className={LINK}>
          Go to the latest matchweek
        </Link>
      </p>
    );
  }
  return (
    <>
      <p className="mt-2 max-w-prose text-muted">
        Forecasts run from matchweek {first.matchweek} to {latest.matchweek}.
      </p>
      <p className="mt-6 flex gap-6">
        <Link href={`/mw/${first.matchweek}`} className={LINK}>
          Go to MW{first.matchweek}
        </Link>
        {latest !== first && (
          <Link href={`/mw/${latest.matchweek}`} className={LINK}>
            Latest: MW{latest.matchweek}
          </Link>
        )}
      </p>
    </>
  );
}

// Every unknown address, including matchweeks with no forecast. Served with HTTP 404.
export default function NotFound() {
  return (
    <>
      <Header />
      <main className={`${SHELL} py-8`}>
        <h1 className="wide text-3xl sm:text-4xl">No forecast here</h1>
        <p className="mt-2 max-w-prose text-muted">There is nothing at this address.</p>
        <Suspense>
          <Pointers />
        </Suspense>
      </main>
    </>
  );
}
