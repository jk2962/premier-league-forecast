import Link from "next/link";
import { usingMocks } from "@/lib/api";

export type Tab = "snapshot" | "matches";

// Shared page width and side gutters, for the header and every <main>.
export const SHELL = "mx-auto w-full max-w-[1120px] px-4 sm:px-6";

const TABS: { tab: Tab; label: string; suffix: string }[] = [
  { tab: "matches", label: "Matches", suffix: "/matches" },
  { tab: "snapshot", label: "Season table", suffix: "" },
];

// Site title, plus the page tabs and the strip of matchweeks when one is given.
// `matchweeks` is every matchweek number that can be switched to.
export function Header({ current, tab, matchweeks = [] }: { current?: number; tab?: Tab; matchweeks?: number[] }) {
  const suffix = TABS.find((t) => t.tab === tab)?.suffix ?? "";

  return (
    <header className="bg-ink text-surface">
      {usingMocks() && <p className="bg-flood py-1 text-center text-xs font-semibold text-ink">Mock data</p>}
      <div className={`${SHELL} flex items-center justify-between gap-4 py-3`}>
        <Link href="/" className="wide text-xl focus-visible:outline-flood">
          Fulltime
        </Link>
        <Link href="/how-it-works" className="py-2 text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-flood">
          How it works
        </Link>
      </div>

      {current !== undefined && (
        <div className={`${SHELL} flex flex-col gap-3 pb-4 lg:flex-row-reverse lg:items-center lg:justify-between`}>
          <nav aria-label="Page" className="flex gap-6">
            {TABS.map((t) => (
              <Link
                key={t.tab}
                href={`/mw/${current}${t.suffix}`}
                aria-current={t.tab === tab ? "page" : undefined}
                className={`flex h-11 items-center border-b-4 font-semibold focus-visible:outline-flood ${
                  t.tab === tab ? "border-flood" : "border-transparent hover:border-muted"
                }`}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <nav aria-label="Matchweek">
            <ol className="flex flex-wrap gap-1">
              {matchweeks.map((n) => (
                <li key={n}>
                  <Link
                    href={`/mw/${n}${suffix}`}
                    aria-label={`Matchweek ${n}`}
                    aria-current={n === current ? "true" : undefined}
                    className={`grid size-9 place-items-center text-sm font-semibold focus-visible:outline-flood ${
                      n === current ? "bg-flood text-ink" : "hover:bg-muted"
                    }`}
                  >
                    {n}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      )}
    </header>
  );
}
