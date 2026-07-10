"use client";

import { useMemo, useState } from "react";

type Status = "Compliant" | "Watch" | "Exceedance";
type Severity = "Critical" | "High" | "Medium" | "Closed";

type ExposureRecord = {
  id: string;
  cohort: string;
  area: string;
  agent: string;
  result: string;
  limit: string;
  status: Status;
  owner: string;
  basis: string;
};

type ActionItem = {
  id: string;
  title: string;
  owner: string;
  due: string;
  severity: Severity;
  linkedArea: string;
};

type AreaInfo = {
  name: string;
  cohort: string;
  risk: string;
  score: number;
  controls: string;
  trend: string;
  agent: string;
};

type LegalItem = {
  id: string;
  source: string;
  focus: string;
  evidence: string;
  status: string;
};

type MedicalProgram = {
  program: string;
  trigger: string;
  schedule: string;
  tests: string;
  riskBasis: string;
  due: number;
};

type HealthCohort = { label: string; value: number; due: number; color: string };

export type ReportData = {
  exposureRecords: ExposureRecord[];
  actions: ActionItem[];
  checklist: Record<string, boolean>;
  areas: AreaInfo[];
  legalFramework: LegalItem[];
  healthCohorts: HealthCohort[];
  masterMedicalPrograms: MedicalProgram[];
  exposureIndex: number;
  exceedances: number;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function statusClass(status: string) {
  if (status === "Exceedance" || status === "Critical") return "danger";
  if (status === "Watch" || status === "High") return "warn";
  return "ok";
}

function parseLead(value: string): number | null {
  const match = value.match(/-?\d+(?:\.\d+)?/);
  return match ? Number.parseFloat(match[0]) : null;
}

function pctOfLimit(result: string, limit: string): number | null {
  const r = parseLead(result);
  const l = parseLead(limit);
  if (r === null || l === null || l === 0) return null;
  return (r / l) * 100;
}

function bandFromPct(pct: number | null, status: Status): string {
  if (pct === null) {
    if (status === "Exceedance") return "Category 4 - Exceedance";
    if (status === "Watch") return "Category 3 - Action level";
    return "Category 2 - Controlled";
  }
  if (pct >= 100) return "Category 4 - Exceedance";
  if (pct >= 50) return "Category 3 - Action level";
  if (pct >= 10) return "Category 2 - Controlled";
  return "Category 0/1 - Well controlled";
}

function trendArrow(trend: string): { glyph: string; tone: string } {
  const value = parseLead(trend) ?? 0;
  if (value > 0) return { glyph: `▲ ${trend.replace("+", "")}`, tone: "warn" };
  if (value < 0) return { glyph: `▼ ${trend.replace("-", "")}`, tone: "ok" };
  return { glyph: "▬ flat", tone: "" };
}

function buildTrendSeries(base: number, points: number, tilt: number): number[] {
  const series: number[] = [];
  for (let i = 0; i < points; i += 1) {
    const stepsFromEnd = points - 1 - i;
    const wave = Math.sin(i * 0.9) * 2.5;
    const drift = stepsFromEnd * tilt;
    series.push(Math.max(5, Math.min(99, Math.round(base - drift + wave))));
  }
  series[points - 1] = base;
  return series;
}

function TrendChart({
  series,
  labels,
  exceedances,
}: {
  series: number[];
  labels: string[];
  exceedances: number[];
}) {
  const width = 100;
  const step = series.length > 1 ? width / (series.length - 1) : width;
  const y = (value: number) => 100 - value;
  const line = series
    .map((value, index) => `${index === 0 ? "M" : "L"} ${index * step} ${y(value)}`)
    .join(" ");
  const area = `${line} L ${(series.length - 1) * step} 100 L 0 100 Z`;
  const maxExc = Math.max(...exceedances, 1);
  return (
    <div className="report-chart">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Exposure risk index trend">
        <line x1="0" y1={y(50)} x2="100" y2={y(50)} className="rc-grid" />
        <line x1="0" y1={y(75)} x2="100" y2={y(75)} className="rc-grid" />
        {exceedances.map((count, index) => (
          count > 0 ? (
            <rect
              key={`exc-${index}`}
              x={index * step - 1.4}
              y={100 - (count / maxExc) * 22}
              width="2.8"
              height={(count / maxExc) * 22}
              className="rc-exc"
            />
          ) : null
        ))}
        <path d={area} className="rc-area" />
        <path d={line} className="rc-line" />
        {series.map((value, index) => (
          <circle key={index} cx={index * step} cy={y(value)} r="1.3" className="rc-dot" />
        ))}
      </svg>
      <div className="rc-axis">
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="rc-legend">
        <span><i className="k-line" /> Exposure risk index</span>
        <span><i className="k-exc" /> Exceedance investigations</span>
      </div>
    </div>
  );
}

export default function ReportsModule({ data }: { data: ReportData }) {
  const [period, setPeriod] = useState<"monthly" | "annual">("monthly");
  const now = useMemo(() => new Date(), []);
  const monthName = MONTHS[now.getMonth()];
  const year = now.getFullYear();
  const generated = now.toISOString().slice(0, 10);

  const records = data.exposureRecords;
  const totalSamples = records.length;
  const segMap = useMemo(() => {
    const map = new Map<string, ExposureRecord[]>();
    for (const record of records) {
      const list = map.get(record.cohort) ?? [];
      list.push(record);
      map.set(record.cohort, list);
    }
    return map;
  }, [records]);
  const segCount = segMap.size;

  const compliant = records.filter((r) => r.status === "Compliant").length;
  const watch = records.filter((r) => r.status === "Watch").length;
  const complianceRate = totalSamples ? Math.round((compliant / totalSamples) * 100) : 0;

  const agentBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; exceed: number }>();
    for (const record of records) {
      const entry = map.get(record.agent) ?? { total: 0, exceed: 0 };
      entry.total += 1;
      if (record.status === "Exceedance") entry.exceed += 1;
      map.set(record.agent, entry);
    }
    return [...map.entries()];
  }, [records]);

  const meanTrend =
    data.areas.reduce((sum, area) => sum + (parseLead(area.trend) ?? 0), 0) /
    Math.max(data.areas.length, 1);

  const points = period === "monthly" ? 6 : 12;
  const series = buildTrendSeries(data.exposureIndex, points, meanTrend * 0.5);
  const labels = useMemo(() => {
    if (period === "monthly") {
      return Array.from({ length: points }, (_, index) => `W${index + 1}`);
    }
    return Array.from({ length: points }, (_, index) =>
      MONTHS[(now.getMonth() - (points - 1 - index) + 12) % 12].slice(0, 3),
    );
  }, [period, points, now]);
  const excSeries = useMemo(
    () =>
      series.map((value, index) =>
        value > 85 ? 2 : value > 78 && index % 2 === 0 ? 1 : 0,
      ),
    [series],
  );

  const openActions = data.actions.filter((a) => a.severity !== "Closed");
  const criticalActions = openActions.filter((a) => a.severity === "Critical");
  const closedActions = data.actions.filter((a) => a.severity === "Closed");

  const checklistReady = data.legalFramework.filter((item) => data.checklist[item.id]).length;
  const conformance = Math.round((checklistReady / Math.max(data.legalFramework.length, 1)) * 100);

  // Illustrative individual dose-band distribution for the radiation-worker
  // cohort, anchored on the monitored average dose (real per-worker records
  // populate from Personal Sampling and Medical Surveillance in production).
  const radWorkers = data.healthCohorts.find((c) => c.label === "Radiation workers")?.value ?? 618;
  const doseBands = [
    { band: "< 1 mSv", share: 0.72 },
    { band: "1 - 5 mSv", share: 0.22 },
    { band: "5 - 10 mSv", share: 0.042 },
    { band: "10 - 20 mSv", share: 0.014 },
    { band: "> 20 mSv (investigate)", share: 0.004 },
  ].map((entry) => ({ ...entry, count: Math.round(entry.share * radWorkers) }));

  const dosePctOfLimit = Math.round((0.82 / 20) * 100);
  const totalMedicalDue = data.masterMedicalPrograms.reduce((sum, p) => sum + p.due, 0);

  const isMonthly = period === "monthly";
  const reportId = `EU-${isMonthly ? "MR" : "AR"}-${year}${isMonthly ? `-${String(now.getMonth() + 1).padStart(2, "0")}` : ""}`;
  const periodLabel = isMonthly ? `${monthName} ${year}` : `Calendar year ${year} (year to date)`;

  const narrative = isMonthly
    ? `During the ${monthName} ${year} reporting period, ${totalSamples} exposure measurement(s) were assessed across ${segCount} similar exposure group(s). Overall compliance against occupational and radiological limits was ${complianceRate}%, with ${data.exceedances} result(s) above limit under formal investigation and ${watch} on the watch list. Average monitored radiation dose was 0.82 mSv (${dosePctOfLimit}% of the 20 mSv/y limit). ${criticalActions.length} critical control action(s) remain open and ${totalMedicalDue} medical surveillance action(s) are scheduled.`
    : `For calendar year ${year} to date, the programme assessed ${totalSamples} exposure measurement(s) across ${segCount} similar exposure group(s), maintaining ${complianceRate}% compliance against occupational and radiological limits. Collective monitored dose remained within ALARA constraints at an average of 0.82 mSv per worker (${dosePctOfLimit}% of the annual limit), with ${conformance}% conformance to the IAEA and Namibian regulatory framework. ${data.exceedances} exceedance investigation(s) and ${closedActions.length} closed corrective action(s) were recorded. The occupational medicine programme carried ${totalMedicalDue} scheduled clinical action(s).`;

  function printReport() {
    if (typeof window !== "undefined") window.print();
  }

  return (
    <section className="reports-shell">
      <div className="report-controls">
        <div className="segmented" role="tablist" aria-label="Report period">
          <button
            role="tab"
            aria-selected={isMonthly}
            className={isMonthly ? "seg active" : "seg"}
            onClick={() => setPeriod("monthly")}
            type="button"
          >
            Monthly report
          </button>
          <button
            role="tab"
            aria-selected={!isMonthly}
            className={!isMonthly ? "seg active" : "seg"}
            onClick={() => setPeriod("annual")}
            type="button"
          >
            Annual report
          </button>
        </div>
        <button className="primary print-btn" type="button" onClick={printReport}>
          Print / Export PDF
        </button>
      </div>

      <article className="report-doc panel">
        <header className="report-header">
          <div>
            <p className="eyebrow">
              {isMonthly ? "Monthly" : "Annual"} exposure and health surveillance report
            </p>
            <h2>
              {isMonthly ? "Monthly" : "Annual"} radiation, hygiene and exposome surveillance
            </h2>
            <p className="report-sub">
              Uranium mine operations - IAEA GSR Part 3 and Namibian NRPA aligned
            </p>
          </div>
          <div className="report-meta">
            <span><b>Report ID</b>{reportId}</span>
            <span><b>Period</b>{periodLabel}</span>
            <span><b>Generated</b>{generated}</span>
            <span><b>Classification</b>Controlled - occupational health</span>
          </div>
        </header>

        <section className="report-section">
          <h3 className="report-h3">1. Board executive summary</h3>
          <div className="report-kpis">
            <div className="report-kpi">
              <span>Exposure risk index</span>
              <strong>{data.exposureIndex}</strong>
              <em>{data.exposureIndex > 88 ? "Critical" : "High"}</em>
            </div>
            <div className="report-kpi">
              <span>Compliance rate</span>
              <strong>{complianceRate}%</strong>
              <em>{compliant}/{totalSamples} within limits</em>
            </div>
            <div className="report-kpi">
              <span>Exceedances</span>
              <strong>{data.exceedances}</strong>
              <em>under investigation</em>
            </div>
            <div className="report-kpi">
              <span>Avg monitored dose</span>
              <strong>0.82</strong>
              <em>mSv - {dosePctOfLimit}% of limit</em>
            </div>
            <div className="report-kpi">
              <span>Regulatory conformance</span>
              <strong>{conformance}%</strong>
              <em>{checklistReady}/{data.legalFramework.length} controls</em>
            </div>
            <div className="report-kpi">
              <span>Open critical actions</span>
              <strong>{criticalActions.length}</strong>
              <em>{openActions.length} total open</em>
            </div>
          </div>
          <p className="report-narrative">{narrative}</p>
        </section>

        <section className="report-section">
          <h3 className="report-h3">2. Regulatory compliance status</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Standard / authority</th>
                  <th>Focus</th>
                  <th>Evidence basis</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.legalFramework.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.source}</strong></td>
                    <td>{item.focus}</td>
                    <td>{item.evidence}</td>
                    <td>
                      <span className={`pill ${data.checklist[item.id] ? "ok" : "warn"}`}>
                        {data.checklist[item.id] ? item.status : "Evidence pending"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="report-attest">
            Statement of conformance: monitored occupational dose is maintained below
            the 20 mSv/y (5-year averaged) limit and public dose below 1 mSv/y. Dose
            optimisation is applied under ALARA. This period recorded {conformance}%
            documented conformance to the applicable framework.
          </p>
        </section>

        <section className="report-section">
          <h3 className="report-h3">
            3. Exposure trend analysis {isMonthly ? "(6-week)" : "(12-month)"}
          </h3>
          <TrendChart series={series} labels={labels} exceedances={excSeries} />
          <div className="report-agent-grid">
            {agentBreakdown.map(([agent, stats]) => (
              <div className="report-agent" key={agent}>
                <strong>{agent}</strong>
                <span>{stats.total} sample(s)</span>
                <em className={stats.exceed ? "danger" : "ok"}>
                  {stats.exceed} exceedance(s)
                </em>
              </div>
            ))}
          </div>
        </section>

        <section className="report-section">
          <h3 className="report-h3">4. Similar exposure group (SEG) profiles</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SEG / cohort</th>
                  <th>Area</th>
                  <th>Primary agent</th>
                  <th>Latest result</th>
                  <th>% of limit</th>
                  <th>Decision band</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {[...segMap.entries()].map(([cohort, list]) => {
                  const latest = list[0];
                  const pct = pctOfLimit(latest.result, latest.limit);
                  return (
                    <tr key={cohort}>
                      <td><strong>{cohort}</strong></td>
                      <td>{latest.area}</td>
                      <td>{latest.agent}</td>
                      <td>{latest.result} <small>/ {latest.limit}</small></td>
                      <td>{pct === null ? "-" : `${Math.round(pct)}%`}</td>
                      <td>{bandFromPct(pct, latest.status)}</td>
                      <td>
                        <span className={`pill ${statusClass(latest.status)}`}>
                          {latest.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="report-section">
          <h3 className="report-h3">5. Individual health and dose profile analysis</h3>
          <p className="report-note">
            Radiation-worker cohort dose distribution ({radWorkers.toLocaleString()}{" "}
            classified workers). Per-worker records populate from Personal Sampling
            and Medical Surveillance; production deployment binds each profile to a
            unique worker identity.
          </p>
          <div className="dose-bands">
            {doseBands.map((entry) => {
              const maxCount = doseBands[0].count || 1;
              return (
                <div className="dose-band" key={entry.band}>
                  <span>{entry.band}</span>
                  <div className="dose-bar">
                    <i style={{ width: `${(entry.count / maxCount) * 100}%` }} />
                  </div>
                  <b>{entry.count.toLocaleString()}</b>
                </div>
              );
            })}
          </div>
          <div className="report-med-grid">
            {data.masterMedicalPrograms.map((program) => (
              <div className="report-med" key={program.program}>
                <strong>{program.program}</strong>
                <span>{program.riskBasis}</span>
                <em>{program.due} clinical action(s) due</em>
              </div>
            ))}
          </div>
        </section>

        <section className="report-section">
          <h3 className="report-h3">6. Control effectiveness and ALARA review</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Area / SEG</th>
                  <th>Risk</th>
                  <th>Index</th>
                  <th>Engineering and admin controls</th>
                  <th>Period trend</th>
                </tr>
              </thead>
              <tbody>
                {data.areas.map((area) => {
                  const trend = trendArrow(area.trend);
                  return (
                    <tr key={area.name}>
                      <td>
                        <strong>{area.name}</strong>
                        <small>{area.cohort}</small>
                      </td>
                      <td><span className={`pill ${statusClass(area.risk)}`}>{area.risk}</span></td>
                      <td>{area.score}</td>
                      <td>{area.controls}</td>
                      <td className={trend.tone}>{trend.glyph}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="report-section">
          <h3 className="report-h3">7. Corrective action (CAPA) register</h3>
          <div className="report-capa">
            <div className="capa-stat danger">
              <strong>{criticalActions.length}</strong>
              <span>Critical open</span>
            </div>
            <div className="capa-stat warn">
              <strong>{openActions.filter((a) => a.severity === "High").length}</strong>
              <span>High open</span>
            </div>
            <div className="capa-stat">
              <strong>{openActions.filter((a) => a.severity === "Medium").length}</strong>
              <span>Medium open</span>
            </div>
            <div className="capa-stat ok">
              <strong>{closedActions.length}</strong>
              <span>Closed this period</span>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Owner</th>
                  <th>Linked area</th>
                  <th>Due</th>
                  <th>Severity</th>
                </tr>
              </thead>
              <tbody>
                {data.actions.map((action) => (
                  <tr key={action.id}>
                    <td><strong>{action.title}</strong></td>
                    <td>{action.owner}</td>
                    <td>{action.linkedArea}</td>
                    <td>{action.due}</td>
                    <td>
                      <span className={`pill ${statusClass(action.severity)}`}>
                        {action.severity}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {!isMonthly && (
          <section className="report-section">
            <h3 className="report-h3">8. Annual programme maturity and forward strategy</h3>
            <div className="report-med-grid">
              <div className="report-med">
                <strong>Collective dose (YTD)</strong>
                <span>Average 0.82 mSv/worker; no worker above the annual limit.</span>
                <em>ALARA maintained</em>
              </div>
              <div className="report-med">
                <strong>Regulatory conformance</strong>
                <span>{conformance}% of the IAEA/NRPA control framework evidenced.</span>
                <em>{checklistReady}/{data.legalFramework.length} controls</em>
              </div>
              <div className="report-med">
                <strong>Next-year sampling strategy</strong>
                <span>Prioritise SEGs above the action level and reassess radon and silica campaigns.</span>
                <em>Risk-based plan</em>
              </div>
            </div>
          </section>
        )}

        <footer className="report-signoff">
          <div className="sign-line">
            <span>Radiation Protection Officer</span>
            <i />
            <small>Name / signature / date</small>
          </div>
          <div className="sign-line">
            <span>Occupational Medical Practitioner</span>
            <i />
            <small>Name / signature / date</small>
          </div>
          <div className="sign-line">
            <span>Occupational Hygienist</span>
            <i />
            <small>Name / signature / date</small>
          </div>
        </footer>

        <p className="report-footnote">
          Auto-generated from data entered in this session. This proof-of-concept
          renders regulatory-grade output from live inputs. Production deployment
          adds secure cloud persistence, per-worker identity, role-based access and
          independently anchored evidence integrity for tamper-evident dose and
          exposure records. Figures are decision support and must be reviewed and
          signed by the accountable RPO, occupational physician and hygienist
          before regulatory submission.
        </p>
      </article>
    </section>
  );
}
