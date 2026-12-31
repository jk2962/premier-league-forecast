<div align="center">

# ⏱️ Fulltime

**Premier League match forecasts, locked before kickoff and scored against the betting market.**

[![Live site](https://img.shields.io/badge/live-predictingprem.vercel.app-111?style=for-the-badge)](https://predictingprem.vercel.app)
[![Lock workflow](https://img.shields.io/github/actions/workflow/status/jk2962/premier-league-forecast/lock.yml?label=hourly%20lock&style=for-the-badge)](https://github.com/jk2962/premier-league-forecast/actions/workflows/lock.yml)

![Python](https://img.shields.io/badge/python-3.12-3776AB?logo=python&logoColor=white)
![Next.js](https://img.shields.io/badge/next.js-16-000?logo=nextdotjs)
![Model](https://img.shields.io/badge/model-Poisson%20GLM-6f42c1)
![Metric](https://img.shields.io/badge/metric-RPS-e36209)

</div>

---

Fulltime forecasts every Premier League match as home/draw/away probabilities, simulates the rest of the season 10,000 times before each round, and scores itself against the bookmakers.

- 📏 **Every forecast is scored** with the ranked probability score (RPS, lower is better).
- 🎯 **Every score sits next to the bookmakers' closing prices**, the hardest benchmark there is, and next to a naive baseline.
- 🧱 **No forecast sees the future.** Each round is fitted only on matches that kicked off before it.
- 🤖 **It runs itself.** GitHub Actions locks forecasts, scores results, updates the table below and redeploys the site.

## 📊 Scoreboard

Mean RPS per round, updated automatically after each round.

<!-- scoreboard:start -->
| Round | Fulltime | Market | Naive |
|---|---:|---:|---:|
| **All 180 matches** | 0.202 | 0.202 | 0.226 |
| 1 | 0.243 | 0.225 | 0.230 |
| 2 | 0.154 | 0.188 | 0.236 |
| 3 | 0.136 | 0.151 | 0.196 |
| 4 | 0.215 | 0.219 | 0.239 |
| 5 | 0.254 | 0.247 | 0.233 |
| 6 | 0.256 | 0.207 | 0.216 |
| 7 | 0.184 | 0.150 | 0.250 |
| 8 | 0.227 | 0.232 | 0.236 |
| 9 | 0.251 | 0.233 | 0.233 |
| 10 | 0.187 | 0.195 | 0.223 |
| 11 | 0.222 | 0.243 | 0.206 |
| 12 | 0.232 | 0.242 | 0.246 |
| 13 | 0.142 | 0.145 | 0.190 |
| 14 | 0.205 | 0.241 | 0.202 |
| 15 | 0.159 | 0.203 | 0.226 |
| 16 | 0.177 | 0.176 | 0.223 |
| 17 | 0.216 | 0.200 | 0.236 |
| 18 | 0.179 | 0.148 | 0.256 |
<!-- scoreboard:end -->

Live locking began with round 6: from there on, match forecasts are committed before kickoff. Rounds 1-5, and the season tables for rounds 12-14, were filled in later using only the matches played before each round (`retro-*` files).

## 🔮 What a forecast looks like

From the [round 10 lock](forecasts/2026-27/round-10.csv), committed on 5 Nov 2026, before any of these kicked off:

| Match | Home | Draw | Away | xG | Result |
|---|---|---|---|:---:|:---:|
| Arsenal v Hull | `███████░░░` 67% | `██░░░░░░░░` 22% | `█░░░░░░░░░` 11% | 1.8-0.6 | **1-0** ✅ |
| Leeds v Tottenham | `█████░░░░░` 46% | `██░░░░░░░░` 25% | `███░░░░░░░` 29% | 1.6-1.2 | **1-0** ✅ |
| Ipswich v Bournemouth | `██░░░░░░░░` 19% | `██░░░░░░░░` 20% | `██████░░░░` 61% | 1.1-2.2 | **1-2** ✅ |
| Nott'm Forest v Man City | `██░░░░░░░░` 24% | `██░░░░░░░░` 24% | `█████░░░░░` 52% | 1.1-1.7 | **3-1** ❌ |

Leeds v Tottenham was Fulltime's biggest edge of the round: an RPS of 0.187 against the market's 0.287. Forest beating City caught out everyone.

Each round also gets a simulated final table (10,000 seasons):

| Team | Points now | Expected final | Title | Top 4 | Relegated |
|---|---:|---:|---:|---:|---:|
| Arsenal | 24 | 83.9 | **74%** | 99% | 0% |
| Man City | 21 | 75.2 | 20% | 92% | 0% |
| Ipswich | 11 | 32.4 | 0% | 0% | **78%** |
| Coventry | 9 | 35.4 | 0% | 0% | **60%** |

## ⚙️ How it works

The short version. The full algorithm, workflow and ETL are in [docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md).

```mermaid
flowchart LR
    A[football-data.co.uk<br/>results + closing odds] --> I[ingest + validate]
    B[football-data.org<br/>fixtures] --> I
    I --> M[Poisson model<br/>attack · defense · home]
    M --> L[🔒 lock round<br/>git commit before kickoff]
    M --> S[🎲 simulate season<br/>10,000 runs]
    L --> R[📏 score vs<br/>market + naive]
    S --> E[export JSON]
    R --> E
    E --> W[🌐 website]
```

1. **Ingest.** Results and closing odds for every season since 2020-21, plus this season's fixtures. Team names are mapped through `data/teams.csv`. Validation fails loudly and never fixes data silently.
2. **Model.** An independent Poisson GLM gives each team an attack and a defense rating, plus one shared home advantage. It's fit on the last two years of matches and shrunk toward a prior; promoted teams get their own learned prior. Out come home/draw/away probabilities and expected goals.
3. **No leakage.** Training data comes only through `get_training_data(matches, before_utc)`, which keeps matches strictly before the cutoff. Closing odds are used only for scoring, never as a model input.
4. **Lock.** A scheduled GitHub Action locks each round between 44h and 1h before its first kickoff. The commit timestamp is the proof.
5. **Simulate.** Team ratings are drawn from their estimated uncertainty, and the rest of the season is played out 10,000 times.
6. **Score.** Once results are in, each forecast gets an RPS next to the market and the naive baseline.
7. **Warehouse.** Raw results, odds, fixtures and every locked forecast are also loaded into BigQuery. dbt models (`stg_results`, `stg_odds` → `fct_matches` → `mart_forecast_accuracy`) rebuild the merge and scoring in SQL, with the validation checks as dbt tests. A pytest checks that the SQL scores match `scores.csv` exactly. Locks are mirrored into an append-only table with `forecast_made_at` and the commit that added them. Git is still the proof; the table is checked against it.
8. **Orchestration.** Locally, Airflow (Astro CLI) runs the loads and `dbt build` hourly, with retries and a per-season backfill. It alerts to Slack if a fixture is under 2h from kickoff with no lock. The production lock stays in the GitHub Action, which runs in the same Docker image.

### 🧪 Honest by design

- **The model can't be tweaked mid-season.** Changes happen only at checkpoints after rounds 10, 20 and 30. Each checkpoint can test at most two candidates named in advance, and a candidate is adopted only if it clears thresholds written before any backtest is run. The round 10 checkpoint tested two candidates and rejected both. Every decision, including "no change", is in [MODEL_NOTES.md](MODEL_NOTES.md).
- **The model is never tuned to match the market.** The market is the benchmark, not the target.

## 🗂️ Repo layout

```
pipeline/    Python: ingest, validate, model, lock, simulate, score, export
tests/       pytest suite (tests/test_model.py is the model spec)
data/        teams.csv, manual_fixtures.csv; downloads go to data/raw/ (gitignored)
forecasts/   locked forecasts, season tables and scores.csv (the audit record)
dbt/         BigQuery models and data tests (a mirror; the model still trains from the CSVs)
orchestration/ Airflow DAGs (Astro CLI, local only; they never lock)
web/         Next.js site; reads only the JSON in web/data/ (see web/README.md)
```

The pipeline and the site share nothing but the exported JSON.

## 🧬 History

This repository continues [jk2962/fulltime](https://github.com/jk2962/fulltime) with its full history. Commit messages were cleaned up in the move, so hashes changed. Forecast files up to round 16 carry the original hashes in `model_version`; [docs/commit-map.csv](docs/commit-map.csv) maps old to new.

## 🚀 Quick start

```bash
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/pytest
.venv/bin/python -m pipeline.run --check     # load, validate, report baselines
```

For live fixtures, put a football-data.org token in a gitignored `.env` file as `FOOTBALL_DATA_API_KEY=...`. Never commit it. Without a token, fixtures come from `data/manual_fixtures.csv`.

Website:

```bash
cd web && npm install && npm run dev         # http://localhost:3000
```

<details>
<summary><b>All pipeline commands</b></summary>

```bash
.venv/bin/python -m pipeline.run --check      # load and validate data, report baselines
.venv/bin/python -m pipeline.run --backtest   # walk-forward check on the 2025-26 holdout
.venv/bin/python -m pipeline.run --forecast   # lock the next round; needs a clean working tree
.venv/bin/python -m pipeline.run --score      # score locked forecasts, rewrite forecasts/scores.csv
.venv/bin/python -m pipeline.simulate         # lock the season-table snapshot; needs a clean working tree
.venv/bin/python -m pipeline.retro            # rounds 1-5 from prior data only; --tables N.. for missed table locks
.venv/bin/python -m pipeline.tune             # PRIOR_STRENGTH grid; prints only, changes nothing
.venv/bin/python -m pipeline.export           # write web/data/*.json for the site
```

</details>

<details>
<summary><b>Locking rules in detail</b></summary>

`.github/workflows/lock.yml` runs `--lock-due` on a schedule (twice an hour; GitHub skips many of those runs, which is why the window is wide). It locks the next round
between 44h and 1h before its first kickoff: on the first run where every earlier
result is in the data, or once kickoff is under 16h away. It then fails if a round
is under 2h from kickoff and still unlocked. Nothing locks within 15 minutes of kickoff.
The workflow reads the token from the `FOOTBALL_DATA_API_KEY` Actions secret and stops if it is missing.

Outside CI, without the token, fixtures come from `data/manual_fixtures.csv`
(columns `match_id,matchday,kickoff_utc,home,away`; kickoff like
`2026-10-10T11:30:00Z`; team names from the `canonical` column of `data/teams.csv`).

Locked files (`round-NN.csv`, `table-round-NN.csv`) are written once and never edited, regenerated or deleted.

</details>

---

<div align="center">
<sub>Data: <a href="https://www.football-data.co.uk">football-data.co.uk</a> (results, odds) · <a href="https://www.football-data.org">football-data.org</a> (fixtures). Not affiliated with the Premier League. Not betting advice.</sub>
</div>
