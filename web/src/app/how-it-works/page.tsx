import type { Metadata } from "next";
import { Header, SHELL } from "@/components/Header";

export const metadata: Metadata = { title: "How Fulltime works" };

const SECTIONS: [string, string][] = [
  [
    "Rating the teams",
    "A Poisson goals model gives every club an attack and a defence rating from the last two years of Premier League results, plus one shared home advantage. Promoted clubs start from how promoted clubs usually do.",
  ],
  [
    "Forecasting a round",
    "The model is refitted before every round, only on matches that kicked off before it. The ratings give expected goals for both sides, and those give the chance of every scoreline. The rest of the season is then played out 10,000 times to build the predicted table.",
  ],
  [
    "Saving the forecast",
    "Live locking began with matchweek 6: since then, match forecasts are committed to a public repository before kickoff and never edited. Matchweeks 1 to 5, and the season tables for matchweeks 12 to 14, were filled in later from the matches played before each round.",
  ],
  [
    "Keeping score",
    "Each forecast gets a ranked probability score (RPS): 0 is perfect, and being confidently wrong costs the most. The same matches are scored for the bookmakers' closing odds and for a guess that always uses the historical share of home wins, draws and away wins. The model never sees the odds.",
  ],
  [
    "Running itself",
    "A scheduled job locks each round, scores finished matches and updates this site. Nobody has to press anything.",
  ],
];

export default function HowItWorks() {
  return (
    <>
      <Header />
      <main className={`${SHELL} py-10 sm:py-14`}>
        <h1 className="wide text-3xl sm:text-5xl">How it works</h1>
        <div className="mt-8 max-w-prose space-y-8">
          {SECTIONS.map(([title, body]) => (
            <section key={title}>
              <h2 className="text-xl font-bold">{title}</h2>
              <p className="mt-2 leading-relaxed">{body}</p>
            </section>
          ))}
          <p>
            <a href="https://github.com/jk2962/premier-league-forecast" className="font-semibold underline underline-offset-4">
              Read the code and the forecast files on GitHub
            </a>
          </p>
        </div>
      </main>
    </>
  );
}
