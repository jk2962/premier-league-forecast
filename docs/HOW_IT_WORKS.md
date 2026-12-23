# How Fulltime works

Three parts: the [algorithm](#1-algorithm) that makes a forecast, the [workflow](#2-workflow) that runs it without anyone pressing a button, and the [ETL](#3-etl) that moves the data. Reasons for each modeling decision are in [MODEL_NOTES.md](../MODEL_NOTES.md); commands are in [DEVELOPMENT.md](DEVELOPMENT.md).

```mermaid
flowchart LR
    CSV[football-data.co.uk<br/>results + odds, CSV] --> ING[ingest + validate]
    API[football-data.org<br/>fixtures, REST API] --> ING
    ING --> FIT[fit Poisson model]
    FIT --> LOCK[round-NN.csv<br/>match forecasts]
    FIT --> SIM[table-round-NN.csv<br/>season simulation]
    LOCK --> SCORE[scores.csv]
    ING --> SCORE
    LOCK --> EXP[export JSON]
    SIM --> EXP
    SCORE -.same scoring code.- EXP
    EXP --> WEB[Next.js site on Vercel]
    CSV --> BQ[(BigQuery raw)]
    API --> BQ
    LOCK --> BQ
    BQ --> DBT[7 dbt models]
```

---

## 1. Algorithm

Code: `pipeline/model.py`, `pipeline/simulate.py`, `pipeline/scoring.py`, `pipeline/baselines.py`.

### 1.1 Match model

Goals for each side are Poisson, and the two sides are independent:

```
home goals ~ Poisson( exp(intercept + home_advantage + attack[home] + defense[away]) )
away goals ~ Poisson( exp(intercept +                  attack[away] + defense[home]) )
```

- `attack`: higher means the team scores more.
- `defense`: higher means the team **concedes** more, so a good defense is negative.
- `home_advantage`: one value for the whole league.

It is fitted as a Poisson GLM (statsmodels) with two rows per match, one for each side's goals.

| Setting | Value | Meaning |
|---|---|---|
| `TRAINING_WINDOW_DAYS` | 730 | Only the last two years of matches, all weighted equally |
| `PRIOR_STRENGTH` | 3 | Pull toward the prior mean, worth roughly 3 goals of data |
| `MAX_GOALS` | 10 | Scoreline grid covers 0–10 goals each |

**Shrinkage.** The fit minimizes `-log-likelihood + (3 / 2) × Σ deviation²`, where a deviation is a team's distance from its prior mean. Teams with many matches barely move; teams with few are held back from extreme values. The intercept and home advantage are not penalized.

**Promoted teams.** The prior mean is 0 for an established team. A team that did not play in the previous Premier League season gets the promoted-team prior instead: the average gap between promoted and established teams over past completed seasons. Before round 16 that was −0.37 attack and +0.33 defense.

### 1.2 From goals to probabilities

1. Compute both expected-goals numbers.
2. Build an 11 × 11 grid of scorelines: `P(i, j) = Poisson(i) × Poisson(j)`.
3. Divide by the grid total, because 11+ goals are cut off.
4. Add up the cells: `i > j` is a home win, `i = j` a draw, `i < j` an away win. The largest cell is the "likeliest score" on the site.

**Worked example: Arsenal v Man United, round 16**

| Parameter | Value |
|---|---:|
| intercept | 0.203 |
| home advantage | 0.146 |
| Arsenal attack / defense | 0.285 / −0.545 |
| Man United attack / defense | 0.107 / 0.109 |

```
Arsenal:    exp(0.203 + 0.146 + 0.285 + 0.109) = 2.10 expected goals
Man United: exp(0.203 + 0.107 − 0.545)         = 0.79 expected goals
→ home 67.7%   draw 19.4%   away 12.9%
```

It finished 3–2.

### 1.3 No future data

All training data comes through `ingest.get_training_data(matches, before_utc)`, which keeps only matches that kicked off strictly before the cutoff. The cutoff is the round's **first** kickoff, so every match in a round is forecast from the same information. Betting odds are never a model input.

### 1.4 Season simulation

Run once per round to build the predicted table:

1. Start from the current points, goal difference and goals scored.
2. Draw 10,000 sets of team ratings from a normal distribution centred on the fit. Its covariance is the inverse curvature of the penalized likelihood (a Laplace approximation), so a team with little data varies more.
3. For each set, play every remaining fixture once.
4. Rank by points, goal difference, goals scored, then at random.
5. Count how often each team finishes in each position. Title is 1st, top four is 1st–4th, relegation is the bottom three.

The seed is fixed at 2026, so a table can be reproduced.

### 1.5 Scoring

Ranked probability score (RPS). 0 is perfect; lower is better:

```
RPS = ½ × [ (p_home − home_won)² + (p_home + p_draw − home_won_or_drew)² ]
```

It treats home < draw < away as an order, so a near miss costs less than a wild one. For the example above: `½ × [(0.677 − 1)² + (0.871 − 1)²] = 0.060`.

Every match is scored for three forecasters:

| Forecaster | How it is made |
|---|---|
| Fulltime | the model above |
| Bookmakers | `1 / odds` for each outcome, divided by their sum to remove the margin |
| Naive | the share of home wins, draws and away wins in all earlier matches |

### 1.6 Known limits

- It sees only past scorelines: no injuries, lineups, transfers or form.
- Independence between the sides tends to under-forecast draws.
- The season simulation is overconfident: in the round-10 checkpoint backtest its 80% points intervals held 67% of outcomes.
- The model changes only at checkpoints after rounds 10, 20 and 30, by the rules in MODEL_NOTES.md. That review is manual.

---

## 2. Workflow

Production runs on GitHub Actions, inside the Docker image built from the root `Dockerfile`.

```mermaid
sequenceDiagram
    participant S as Schedule
    participant L as lock.yml
    participant G as Git (main)
    participant R as results.yml
    participant V as Vercel
    S->>L: twice an hour (many runs skipped by GitHub)
    L->>L: --lock-due: is a round due?
    L->>G: commit round-NN.csv
    L->>L: simulate --if-due
    L->>G: commit table-round-NN.csv
    L->>L: mirror to BigQuery (if configured)
    L->>L: --assert-locked: fail if kickoff is under 2h away
    L->>R: runs after every lock run
    R->>G: commit scores.csv, web/data, README scoreboard (only if changed)
    G->>V: push to main deploys the site
```

### 2.1 The workflows

| File | Runs | Does |
|---|---|---|
| `lock.yml` | Scheduled at :17 and :47, or by hand | Locks the next round's forecast and season table |
| `results.yml` | After every `lock` run, or by hand | Scores matches, exports the site data, updates the README |
| `ci.yml` | Pushes that change more than data, and pull requests | pytest, lint, web self-check, web build |

`lock` and `results` share a concurrency group, so they never push at the same time.

### 2.2 When a round locks

| Time before first kickoff | What happens |
|---|---|
| More than 44h | Nothing |
| 44h to 16h | Locks on the first run where every earlier result is in the data |
| 16h to 1h | Locks even if a result is missing |
| Under 2h, still unlocked | The run fails, as an alarm |
| Under 1h | The scheduled job no longer locks |
| Under 15 min | Locking by hand is refused too |

The window is wide because GitHub drops many scheduled runs. In November and December 2026 the gap between runs was about 8 hours at the median and 26.5 hours at worst.

### 2.3 What a lock guarantees

- It runs only on committed code, and stamps that commit in `model_version`.
- Files are opened in create-only mode: an existing forecast is never overwritten.
- Scoring stops with an error if a locked forecast was made at or after kickoff.

### 2.4 Special cases

| Case | Handling |
|---|---|
| Match moved by up to a day | The same forecast still counts |
| Match postponed further | The old forecast is not scored; the match is forecast again as `round-NN-partial-<date>.csv` |
| Round's lock was missed | The matches still to be played are locked as a partial, marked `missed-lock` |
| Rounds 1–5, and the tables for rounds 12–14 | Made after the fact by `pipeline/retro.py` using only earlier matches, in `retro-*` files |

Live locking began with round 6. `scores.csv` holds locked rounds only; the site and README scoreboard also include rounds 1–5.

### 2.5 If something breaks

| Symptom | Cause and fix |
|---|---|
| `lock` fails with "FOOTBALL_DATA_API_KEY is not set" | Add the key again under Settings → Secrets → Actions |
| `lock` fails with "UNLOCKED" | A round is under 2h away. Run `lock` by hand from the Actions tab before the 1h cutoff |
| "Unmapped team name(s)" | A source spells a club differently. Add it to `data/teams.csv` |
| Scores missing after a match | football-data.co.uk can lag by days. The site shows the result first and the score later |
| Site is stale but `results` passed | Check the latest deployment on Vercel |

### 2.6 Each new season

Not automatic. Update `COMPLETED_SEASONS` and `CURRENT_SEASON` in `pipeline/ingest.py`, `SEASONS` in `orchestration/include/common.py`, promoted clubs in `data/teams.csv`, and club colors in `web/src/config/teams.ts`.

---

## 3. ETL

There are two paths from the same sources. The **production path** feeds the model and the site. The **warehouse path** rebuilds the scoring in SQL as an independent check; nothing on the site depends on it.

### 3.1 Extract

| Source | Format | Gives | Refresh |
|---|---|---|---|
| football-data.co.uk | One CSV per season | Results and odds since 2020-21 (seven seasons) | Completed seasons are cached, the current one is downloaded every run |
| football-data.org | REST API, one call per season | Fixtures, kickoff times, match IDs, quick results | Every run |
| `data/teams.csv` | CSV in the repo | Club names in each source, mapped to one name and a code | By hand |

If a download fails, a cached season file is used with a warning. If the API fails, CI stops; a local run falls back to `data/manual_fixtures.csv`.

### 3.2 Transform (production path)

`pipeline/ingest.py` turns both sources into standard tables:

- **Names:** mapped through `teams.csv`. An unknown name stops the run.
- **Times:** the CSV's UK local time becomes UTC, handling summer time.
- **Odds:** the first source with all three prices wins: Pinnacle closing, then market-average closing, then market-average opening. This season has used average closing so far.

`pipeline/validate.py` then checks the data. It raises an error and never drops or repairs a row:

- completed seasons have 380 matches, 20 teams, and 19 home and 19 away games each;
- no duplicate fixtures and no missing scores;
- every price is above 1.0.

### 3.3 Load (production path)

| Output | Written by | Rule |
|---|---|---|
| `forecasts/<season>/round-NN.csv` | `pipeline.run --lock-due` | Write once |
| `forecasts/<season>/table-round-NN.csv` | `pipeline.simulate --if-due` | Write once |
| `forecasts/scores.csv` | `pipeline.run --score` | Rebuilt every run |
| `web/data/**/*.json` | `pipeline.export` | Rebuilt every run |

The site reads only `web/data/`. Its shape is defined in `web/src/lib/types.ts`.

### 3.4 Warehouse path (BigQuery + dbt)

**Load.** `pipeline/load_bq.py` fills the `raw` dataset. Results stay as text, so parsing happens in dbt.

| Table | Load method | Safe to rerun because |
|---|---|---|
| `raw.results` | Overwrites one partition per season | A rerun replaces the season instead of adding to it |
| `raw.fixtures`, `raw.teams` | Full replace | Always the latest copy |
| `raw.forecasts` | Append only | Files already loaded are skipped |

**Transform.** Seven dbt models:

```mermaid
flowchart LR
    rr[(raw.results)] --> sr[stg_results] --> fm[fct_matches]
    rr --> so[stg_odds] --> fm
    rt[(raw.teams)] --> sr
    rt --> so
    rf[(raw.forecasts)] --> sf[stg_forecasts] --> fa[mart_forecast_accuracy] --> ra[mart_round_accuracy]
    fm --> fa
    rx[(raw.fixtures)] --> sx[stg_fixtures]
```

| Model | One row per |
|---|---|
| `stg_results`, `stg_odds` | played match, typed and with standard names |
| `stg_fixtures` | upcoming match |
| `stg_forecasts` | forecast match |
| `fct_matches` | played match with outcome and bookmaker probabilities |
| `mart_forecast_accuracy` | scored forecast, with model and bookmaker RPS |
| `mart_round_accuracy` | round, with mean RPS |

Staging models are views; the rest are tables.

**Test.** `dbt build` runs 18 data tests: the checks from `validate.py`, plus append-only and locked-before-kickoff checks on forecasts. A 19th, tagged `alarm`, looks for an unlocked match within 2 hours of kickoff. `tests/test_bq_parity.py` checks that the SQL scores match `scores.csv` to within 1e-9.

### 3.5 Airflow

Local only, through the Astro CLI. It never locks a forecast.

| DAG | Schedule | Steps |
|---|---|---|
| `fulltime_hourly` | :17 every hour | Load results, fixtures, teams and forecasts → freshness check → `dbt build` → missed-lock alarm |
| `fulltime_backfill` | By hand | Reload every season, one task each → full rebuild |

Tasks retry three times with growing delays, except the alarm. Failures go to Slack if `SLACK_WEBHOOK_URL` is set, otherwise to the log.

### 3.6 What is switched on

| Piece | Status (23 December 2026) |
|---|---|
| Lock, score, export, deploy | Running automatically |
| BigQuery mirror in GitHub Actions | Running automatically after each lock check |
| Airflow and dbt | Hourly on the owner's machine, while Docker is running |

**Mirror access.** GitHub signs in with Workload Identity Federation, so no key is stored. Only the `main` branch of this repository can use the `forecast-mirror` service account, which can run jobs and write to the `raw` dataset. The settings are the repository variables `GCP_PROJECT`, `GCP_WIF_PROVIDER`, `GCP_SERVICE_ACCOUNT` and `BQ_LOCATION`. The step may fail without failing the lock, so a green run does not prove that the mirror worked: read its log.

**Table expiry.** The project uses the free BigQuery sandbox, which deletes each table 60 days after its creation. Nothing is lost: the next run rebuilds `raw` from the CSVs, the API and git, and dbt recreates its tables on every build.

**Lock commits.** `raw.forecasts` rows loaded before the move to this repository carry the old repository's commit ids. `docs/commit-map.csv` translates them.

**Start or stop Airflow.** Run `astro dev start` or `astro dev stop` in `orchestration/`, then open http://localhost:8080. Airflow uses the code in your local checkout, so run `git pull` to pick up changes.
