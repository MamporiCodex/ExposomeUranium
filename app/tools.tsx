"use client";

import { useMemo, useState } from "react";
import {
  bayesianExceedance,
  bioassayInterpret,
  controlChart,
  fenceLineConcentration,
  integratedDose,
  monteCarlo,
  parseSamples,
  publicAnnualDose,
  summariseLognormal,
  uraniumIntake,
  type MonteCarloResult,
} from "./exposure-math";

function statusClass(status: string) {
  if (status === "Exceedance" || status === "Critical") return "danger";
  if (status === "Watch" || status === "High") return "warn";
  return "ok";
}

function fmt(value: number, digits = 2) {
  if (!Number.isFinite(value)) return "-";
  if (value !== 0 && (Math.abs(value) < 0.001 || Math.abs(value) >= 1e6)) {
    return value.toExponential(2);
  }
  return value.toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function pct(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function StatTile({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: "neutral" | "ok" | "warn" | "danger";
}) {
  return (
    <div className={`stat-tile ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function MonteCarloChart({ result, oel }: { result: MonteCarloResult; oel: number }) {
  const maxCount = Math.max(...result.histogram.map((bin) => bin.count), 1);
  const upper = result.histogram[result.histogram.length - 1].bin;
  const oelX = Math.min(100, (oel / upper) * 100);
  return (
    <div className="mc-chart" aria-hidden="true">
      <div className="mc-bars">
        {result.histogram.map((bin) => (
          <span
            key={bin.bin}
            className={bin.bin > oel ? "mc-bar over" : "mc-bar"}
            style={{ height: `${(bin.count / maxCount) * 100}%` }}
          />
        ))}
        <span className="mc-oel" style={{ left: `${oelX}%` }}>
          <em>OEL</em>
        </span>
      </div>
      <div className="mc-axis">
        <span>0</span>
        <span>simulated exposure distribution</span>
        <span>{fmt(upper, 1)}</span>
      </div>
    </div>
  );
}

export function StatisticalAnalysisTool() {
  const [raw, setRaw] = useState("0.021, 0.034, 0.048, 0.071, 0.052, 0.039, 0.061, 0.028");
  const [oel, setOel] = useState("0.05");
  const [priorKey, setPriorKey] = useState("uniform");
  const [mc, setMc] = useState<MonteCarloResult | null>(null);

  const samples = useMemo(() => parseSamples(raw), [raw]);
  const oelValue = Number.parseFloat(oel);
  const summary = useMemo(
    () => summariseLognormal(samples, oelValue),
    [samples, oelValue],
  );
  const chart = useMemo(() => controlChart(samples), [samples]);

  const priors: Record<string, { alpha: number; beta: number; label: string }> = {
    uniform: { alpha: 1, beta: 1, label: "Uninformative (Beta 1,1)" },
    controlled: { alpha: 0.5, beta: 9.5, label: "Expect well-controlled" },
    concern: { alpha: 2, beta: 4, label: "Prior concern" },
  };
  const prior = priors[priorKey];

  const exceedances = summary
    ? samples.filter((value) => value > oelValue).length
    : 0;
  const bayes = summary
    ? bayesianExceedance(prior.alpha, prior.beta, exceedances, samples.length)
    : null;

  function runSimulation() {
    if (!summary) return;
    setMc(monteCarlo(summary.muLog, summary.sigmaLog, oelValue));
  }

  const catTone =
    summary && summary.category >= 4
      ? "danger"
      : summary && summary.category === 3
        ? "warn"
        : "ok";

  return (
    <article className="panel tool-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Exposure decision engine</p>
          <h3>AIHA, Bayesian and Monte Carlo analytics</h3>
        </div>
        <span className="badge">Interactive</span>
      </div>

      <div className="tool-inputs">
        <label className="span-2">
          Sample results (comma or space separated, same units as the OEL)
          <textarea
            value={raw}
            onChange={(event) => setRaw(event.target.value)}
            rows={2}
            placeholder="e.g. 0.021, 0.034, 0.048"
          />
        </label>
        <label>
          OEL / action level
          <input
            value={oel}
            onChange={(event) => setOel(event.target.value)}
            placeholder="e.g. 0.05"
          />
        </label>
        <label>
          Bayesian prior (professional judgement)
          <select value={priorKey} onChange={(event) => setPriorKey(event.target.value)}>
            <option value="uniform">Uninformative</option>
            <option value="controlled">Expect well-controlled</option>
            <option value="concern">Prior concern</option>
          </select>
        </label>
      </div>

      {!summary ? (
        <p className="tool-hint">
          Enter at least one positive sample result and a valid OEL to compute a
          decision. {samples.length} valid value(s) detected.
        </p>
      ) : (
        <>
          <div className="stat-grid">
            <StatTile label="n samples" value={String(summary.n)} />
            <StatTile label="GM" value={fmt(summary.gm, 3)} />
            <StatTile label="GSD" value={fmt(summary.gsd, 2)} />
            <StatTile label="95th percentile" value={fmt(summary.p95, 3)} />
            <StatTile label="UTL 95%,95%" value={fmt(summary.utl95, 3)} />
            <StatTile
              label="Exceedance fraction"
              value={pct(summary.exceedanceFraction)}
              tone={summary.exceedanceFraction > 0.05 ? "danger" : "ok"}
            />
          </div>

          <div className="decision-banner">
            <div>
              <p className="eyebrow">AIHA decision</p>
              <strong>{summary.categoryLabel}</strong>
              <span>
                95th-percentile-to-OEL ratio {fmt(summary.p95 / oelValue, 2)}. The
                exceedance fraction is the estimated share of exposures above the
                OEL under a lognormal model.
              </span>
            </div>
            <span className={`pill ${catTone}`}>Category {summary.category}</span>
          </div>

          {bayes && (
            <div className="bayes-block">
              <div className="panel-heading tight">
                <div>
                  <p className="eyebrow">Bayesian updating</p>
                  <h4>Posterior exceedance fraction</h4>
                </div>
                <span className="badge">{prior.label}</span>
              </div>
              <div className="stat-grid">
                <StatTile label="Prior mean" value={pct(bayes.priorMean)} />
                <StatTile label="Posterior mean" value={pct(bayes.posteriorMean)} />
                <StatTile
                  label="90% credible interval"
                  value={`${pct(bayes.credibleLow)} - ${pct(bayes.credibleHigh)}`}
                />
                <StatTile
                  label="P(fraction > 5%)"
                  value={pct(bayes.probAboveThreshold)}
                  tone={bayes.probAboveThreshold > 0.3 ? "danger" : "ok"}
                />
              </div>
              <p className="tool-hint">
                Beta-Binomial update of {exceedances} exceedance(s) in {summary.n}{" "}
                samples against the 5% AIHA decision threshold. A high probability
                supports control action even with sparse data.
              </p>
            </div>
          )}

          <div className="mc-block">
            <div className="panel-heading tight">
              <div>
                <p className="eyebrow">Monte Carlo simulation</p>
                <h4>Probability of OEL exceedance</h4>
              </div>
              <button className="quiet-button" type="button" onClick={runSimulation}>
                {mc ? "Re-run 20k iterations" : "Run 20k iterations"}
              </button>
            </div>
            {mc ? (
              <>
                <div className="stat-grid">
                  <StatTile
                    label="P(exceed OEL)"
                    value={pct(mc.probExceedance)}
                    tone={mc.probExceedance > 0.05 ? "danger" : "ok"}
                  />
                  <StatTile label="P50" value={fmt(mc.p50, 3)} />
                  <StatTile label="P95" value={fmt(mc.p95, 3)} />
                  <StatTile label="P99" value={fmt(mc.p99, 3)} />
                </div>
                <MonteCarloChart result={mc} oel={oelValue} />
              </>
            ) : (
              <p className="tool-hint">
                Simulates {`${20}k`} exposures from the fitted lognormal
                distribution (GM {fmt(summary.gm, 3)}, GSD {fmt(summary.gsd, 2)}) to
                estimate exceedance probability and upper percentiles.
              </p>
            )}
          </div>

          {chart && (
            <div className="cc-block">
              <div className="panel-heading tight">
                <div>
                  <p className="eyebrow">Control charting / time-series</p>
                  <h4>Individuals chart (log scale)</h4>
                </div>
                <span className={`pill ${chart.outCount ? "warn" : "ok"}`}>
                  {chart.outCount} out-of-control
                </span>
              </div>
              <ControlChartView chart={chart} oel={oelValue} />
              <p className="tool-hint">
                Shewhart limits from the mean moving range on log-transformed data.
                Points beyond 3-sigma flag control drift, a maintenance trigger or a
                new exposure determinant.
              </p>
            </div>
          )}

          <div className="tool-footnote">
            Compatible export for JASP, ExpoStats / IH Bayesian tools and IHDA
            workflows. Estimates are decision support and must be confirmed by a
            qualified occupational hygienist before regulatory use.
          </div>
        </>
      )}
    </article>
  );
}

function ControlChartView({
  chart,
  oel,
}: {
  chart: NonNullable<ReturnType<typeof controlChart>>;
  oel: number;
}) {
  const values = chart.points.map((point) => point.value);
  const top = Math.max(chart.upper, oel, ...values) * 1.05;
  const bottom = Math.min(chart.lower, ...values) * 0.9;
  const range = top - bottom || 1;
  const y = (value: number) => 100 - ((value - bottom) / range) * 100;
  const width = 100;
  const step = chart.points.length > 1 ? width / (chart.points.length - 1) : width;
  const path = chart.points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${index * step} ${y(point.value)}`)
    .join(" ");
  return (
    <div className="cc-chart">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img">
        <line x1="0" y1={y(chart.upper)} x2="100" y2={y(chart.upper)} className="cc-limit" />
        <line x1="0" y1={y(chart.centre)} x2="100" y2={y(chart.centre)} className="cc-centre" />
        <line x1="0" y1={y(chart.lower)} x2="100" y2={y(chart.lower)} className="cc-limit" />
        {oel < top && oel > bottom && (
          <line x1="0" y1={y(oel)} x2="100" y2={y(oel)} className="cc-oel" />
        )}
        <path d={path} className="cc-line" />
        {chart.points.map((point, index) => (
          <circle
            key={point.index}
            cx={index * step}
            cy={y(point.value)}
            r="1.6"
            className={point.outOfControl ? "cc-dot out" : "cc-dot"}
          />
        ))}
      </svg>
      <div className="cc-legend">
        <span><i className="k-centre" /> Centre {fmt(chart.centre, 3)}</span>
        <span><i className="k-limit" /> 3-sigma limits</span>
        <span><i className="k-oel" /> OEL {fmt(oel, 3)}</span>
      </div>
    </div>
  );
}

export function CommunityExposureTool() {
  const [emission, setEmission] = useState("0.8");
  const [wind, setWind] = useState("3.5");
  const [distance, setDistance] = useState("1200");
  const [gamma, setGamma] = useState("0.12");
  const [radon, setRadon] = useState("35");
  const [occupancy, setOccupancy] = useState("0.6");
  const [waterConc, setWaterConc] = useState("18");
  const [waterIntake, setWaterIntake] = useState("2");
  const [food, setFood] = useState("1.5");
  const [mass, setMass] = useState("70");

  const conc = fenceLineConcentration(
    Number.parseFloat(emission),
    Number.parseFloat(wind),
    Number.parseFloat(distance),
  );
  const dust = 50; // WHO PM10 24h guideline reference
  const dose = publicAnnualDose(
    Number.parseFloat(gamma),
    Number.parseFloat(radon),
    Number.parseFloat(occupancy),
  );
  const intake = uraniumIntake(
    Number.parseFloat(waterConc),
    Number.parseFloat(waterIntake),
    Number.parseFloat(food),
    Number.parseFloat(mass),
  );

  // Cumulative community exposome index: normalised sum of pathway pressures.
  const dustRatio = conc / dust;
  const doseRatio = dose.total / 1; // 1 mSv/y public limit
  const intakeRatio = intake.hazardQuotient;
  const exposome = Math.round(
    Math.min(100, ((dustRatio + doseRatio + intakeRatio) / 3) * 100),
  );
  const exposomeTone = exposome > 66 ? "danger" : exposome > 33 ? "warn" : "ok";

  return (
    <article className="panel tool-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Public receptor screening</p>
          <h3>Community exposome calculators</h3>
        </div>
        <span className="badge">Interactive</span>
      </div>

      <div className="tool-section">
        <h4>Fence-line dust and radionuclide dispersion</h4>
        <div className="tool-inputs three">
          <label>
            Emission rate (g/s)
            <input value={emission} onChange={(event) => setEmission(event.target.value)} />
          </label>
          <label>
            Wind speed (m/s)
            <input value={wind} onChange={(event) => setWind(event.target.value)} />
          </label>
          <label>
            Receptor distance (m)
            <input value={distance} onChange={(event) => setDistance(event.target.value)} />
          </label>
        </div>
        <div className="stat-grid">
          <StatTile label="Centreline conc." value={`${fmt(conc, 2)} ug/m3`} />
          <StatTile
            label="Fraction of PM10 guideline"
            value={pct(dustRatio)}
            tone={dustRatio > 1 ? "danger" : dustRatio > 0.5 ? "warn" : "ok"}
          />
          <StatTile label="Reference (WHO PM10)" value="50 ug/m3" />
        </div>
      </div>

      <div className="tool-section">
        <h4>Radon and gamma public exposure</h4>
        <div className="tool-inputs three">
          <label>
            Boundary gamma (uSv/h)
            <input value={gamma} onChange={(event) => setGamma(event.target.value)} />
          </label>
          <label>
            Radon (Bq/m3)
            <input value={radon} onChange={(event) => setRadon(event.target.value)} />
          </label>
          <label>
            Occupancy fraction
            <input value={occupancy} onChange={(event) => setOccupancy(event.target.value)} />
          </label>
        </div>
        <div className="stat-grid">
          <StatTile label="Gamma dose" value={`${fmt(dose.gamma, 3)} mSv/y`} />
          <StatTile label="Radon dose" value={`${fmt(dose.radon, 3)} mSv/y`} />
          <StatTile
            label="Total public dose"
            value={`${fmt(dose.total, 3)} mSv/y`}
            tone={dose.total > 1 ? "danger" : dose.total > 0.3 ? "warn" : "ok"}
          />
        </div>
        <p className="tool-hint">Public dose limit (excluding background and medical): 1 mSv/y.</p>
      </div>

      <div className="tool-section">
        <h4>Food and water pathway</h4>
        <div className="tool-inputs four">
          <label>
            Uranium in water (ug/L)
            <input value={waterConc} onChange={(event) => setWaterConc(event.target.value)} />
          </label>
          <label>
            Water intake (L/day)
            <input value={waterIntake} onChange={(event) => setWaterIntake(event.target.value)} />
          </label>
          <label>
            Food intake (ug/day)
            <input value={food} onChange={(event) => setFood(event.target.value)} />
          </label>
          <label>
            Body mass (kg)
            <input value={mass} onChange={(event) => setMass(event.target.value)} />
          </label>
        </div>
        <div className="stat-grid">
          <StatTile label="Daily intake" value={`${fmt(intake.intake, 2)} ug/day`} />
          <StatTile label="Per body mass" value={`${fmt(intake.intakePerKg, 3)} ug/kg/day`} />
          <StatTile
            label="Hazard quotient (vs TDI)"
            value={fmt(intake.hazardQuotient, 2)}
            tone={intake.hazardQuotient > 1 ? "danger" : intake.hazardQuotient > 0.5 ? "warn" : "ok"}
          />
        </div>
        <p className="tool-hint">WHO tolerable daily intake for uranium (chemical): 0.6 ug/kg body weight/day.</p>
      </div>

      <div className="decision-banner">
        <div>
          <p className="eyebrow">Cumulative community exposome</p>
          <strong>Index {exposome} / 100</strong>
          <span>
            Combined normalised pressure from fence-line dust, public radiological
            dose and the uranium ingestion pathway. Screening only.
          </span>
        </div>
        <span className={`pill ${exposomeTone}`}>
          {exposome > 66 ? "High" : exposome > 33 ? "Moderate" : "Low"}
        </span>
      </div>

      <div className="tool-footnote">
        Screening-level Gaussian-plume and UNSCEAR/WHO reference calculations for
        prioritisation. Not a substitute for a validated dispersion model or a
        site-specific radiological impact assessment.
      </div>
    </article>
  );
}

export function BiologicalMonitoringTool() {
  const [urine, setUrine] = useState("0.42");
  const [creatinine, setCreatinine] = useState("1.3");
  const [egfr, setEgfr] = useState("88");
  const [external, setExternal] = useState("0.82");
  const [intakeBq, setIntakeBq] = useState("120");
  const [solubility, setSolubility] = useState("moderate");

  const urineValue = Number.parseFloat(urine);
  const bio = bioassayInterpret(urineValue);
  const egfrValue = Number.parseFloat(egfr);
  const renalStatus = egfrValue < 60 ? "Exceedance" : egfrValue < 90 ? "Watch" : "Compliant";

  // Inhalation dose coefficients for uranium (Sv/Bq), ICRP-style by lung
  // absorption type.
  const doseCoefficients: Record<string, { value: number; label: string }> = {
    fast: { value: 5.8e-7, label: "Type F (soluble)" },
    moderate: { value: 1.6e-6, label: "Type M (moderate)" },
    slow: { value: 5.7e-6, label: "Type S (insoluble)" },
  };
  const coeff = doseCoefficients[solubility];
  const dose = integratedDose(
    Number.parseFloat(external),
    Number.parseFloat(intakeBq),
    coeff.value,
  );
  const doseTone = dose.total > 20 ? "danger" : dose.total > 6 ? "warn" : "ok";

  return (
    <article className="panel tool-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Uranium bio-monitoring</p>
          <h3>Bioassay, renal and integrated dose tools</h3>
        </div>
        <span className="badge">Interactive</span>
      </div>

      <div className="tool-section">
        <h4>Uranium-in-urine bioassay</h4>
        <div className="tool-inputs">
          <label>
            Uranium in urine (ug/g creatinine)
            <input value={urine} onChange={(event) => setUrine(event.target.value)} />
          </label>
          <label>
            Creatinine (g/L)
            <input value={creatinine} onChange={(event) => setCreatinine(event.target.value)} />
          </label>
        </div>
        <div className="decision-banner">
          <div>
            <p className="eyebrow">{bio.band}</p>
            <strong>{bio.action}</strong>
          </div>
          <span className={`pill ${statusClass(bio.status)}`}>{bio.status}</span>
        </div>
      </div>

      <div className="tool-section">
        <h4>Renal surveillance</h4>
        <div className="tool-inputs">
          <label>
            eGFR (mL/min/1.73m2)
            <input value={egfr} onChange={(event) => setEgfr(event.target.value)} />
          </label>
          <div className="inline-result">
            <span>Renal status</span>
            <span className={`pill ${statusClass(renalStatus)}`}>{renalStatus}</span>
          </div>
        </div>
        <p className="tool-hint">
          eGFR below 90 warrants trending against uranium bioassay; below 60
          triggers occupational physician review and task restriction.
        </p>
      </div>

      <div className="tool-section">
        <h4>Radiation dose integration</h4>
        <div className="tool-inputs three">
          <label>
            External dose YTD (mSv)
            <input value={external} onChange={(event) => setExternal(event.target.value)} />
          </label>
          <label>
            Estimated intake (Bq)
            <input value={intakeBq} onChange={(event) => setIntakeBq(event.target.value)} />
          </label>
          <label>
            Lung absorption type
            <select value={solubility} onChange={(event) => setSolubility(event.target.value)}>
              <option value="fast">Type F (soluble)</option>
              <option value="moderate">Type M (moderate)</option>
              <option value="slow">Type S (insoluble)</option>
            </select>
          </label>
        </div>
        <div className="stat-grid">
          <StatTile label="External" value={`${fmt(dose.external, 2)} mSv`} />
          <StatTile label="Committed internal" value={`${fmt(dose.internal, 3)} mSv`} />
          <StatTile
            label="Total effective dose"
            value={`${fmt(dose.total, 2)} mSv`}
            tone={doseTone}
          />
        </div>
        <p className="tool-hint">
          Dose coefficient {coeff.label} ({coeff.value.toExponential(1)} Sv/Bq).
          Occupational limit 20 mSv/y averaged over 5 years; single-year action
          triggers apply earlier.
        </p>
      </div>

      <div className="tool-footnote">
        Multi-stressor signal: combine bioassay band, renal status and integrated
        dose for the occupational physician panel. Dose coefficients are
        ICRP-style reference values; confirm intake solubility and timing before
        formal dose assessment.
      </div>
    </article>
  );
}
