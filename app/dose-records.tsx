"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CloudApi, CloudDose } from "./cloud";

const DOSE_KEY = "exposome-uranium-dose-v1";
const ANNUAL_LIMIT = 20; // mSv/y occupational limit

function makeId() {
  return `dose-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function doseStatus(total: number) {
  if (total >= ANNUAL_LIMIT) return { label: "Over limit", tone: "danger" };
  if (total >= 6) return { label: "Investigate", tone: "warn" };
  return { label: "Within ALARA", tone: "ok" };
}

const blankForm = { worker: "", period: "", external: "", internal: "" };

export default function DoseRecords({ cloud }: { cloud: CloudApi }) {
  const [records, setRecords] = useState<CloudDose[]>([]);
  const [form, setForm] = useState(blankForm);
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const cloudMode = cloud.mode;
  const sessionId = cloud.session?.user.id ?? null;

  // Load: cloud table when signed in, else local demo store.
  useEffect(() => {
    let active = true;
    (async () => {
      if (cloudMode === "cloud" && sessionId) {
        const rows = await cloud.listDose();
        if (active && rows) {
          setRecords(rows);
          setHydrated(true);
          return;
        }
      }
      const raw = typeof window !== "undefined" ? window.localStorage.getItem(DOSE_KEY) : null;
      if (active) {
        setRecords(raw ? (JSON.parse(raw) as CloudDose[]) : []);
        setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudMode, sessionId]);

  // Persist to local demo store (cloud rows are written on insert).
  useEffect(() => {
    if (!hydrated || cloudMode === "cloud") return;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DOSE_KEY, JSON.stringify(records));
    }
  }, [records, hydrated, cloudMode]);

  const addDose = useCallback(async () => {
    if (!form.worker.trim()) return;
    setBusy(true);
    const external = Number.parseFloat(form.external) || 0;
    const internal = Number.parseFloat(form.internal) || 0;
    const payload = {
      worker: form.worker.trim(),
      period: form.period.trim() || "Current",
      external,
      internal,
      total: Math.round((external + internal) * 1000) / 1000,
    };
    let inserted: CloudDose | null = null;
    if (cloudMode === "cloud" && sessionId) {
      inserted = await cloud.addDoseRemote(payload);
    }
    const record = inserted ?? { ...payload, id: makeId() };
    setRecords((current) => [record, ...current]);
    setForm(blankForm);
    setBusy(false);
  }, [form, cloud, cloudMode, sessionId]);

  const collective = useMemo(
    () => records.reduce((sum, record) => sum + record.total, 0),
    [records],
  );
  const highest = useMemo(
    () => records.reduce((max, record) => Math.max(max, record.total), 0),
    [records],
  );

  return (
    <section className="workspace-grid">
      <article className="panel form-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Per-worker dose record</p>
            <h3>Log monitored dose</h3>
          </div>
          <span className="badge">
            {cloudMode === "cloud" ? "Cloud - eu_dose_records" : "Demo - local"}
          </span>
        </div>
        <div className="form-grid">
          <label className="span-2">
            Worker / employee no.
            <input
              value={form.worker}
              onChange={(event) => setForm({ ...form, worker: event.target.value })}
              placeholder="e.g. EMP-2045 / R. Kamati"
            />
          </label>
          <label>
            Period
            <input
              value={form.period}
              onChange={(event) => setForm({ ...form, period: event.target.value })}
              placeholder="e.g. 2026 Q3"
            />
          </label>
          <label>
            External dose (mSv)
            <input
              value={form.external}
              onChange={(event) => setForm({ ...form, external: event.target.value })}
              placeholder="e.g. 0.82"
            />
          </label>
          <label>
            Internal / committed (mSv)
            <input
              value={form.internal}
              onChange={(event) => setForm({ ...form, internal: event.target.value })}
              placeholder="e.g. 0.19"
            />
          </label>
        </div>
        <button className="primary wide" type="button" onClick={addDose} disabled={busy}>
          {busy ? "Saving..." : "Add Dose Record"}
        </button>
        <div className="stat-grid" style={{ marginTop: "14px" }}>
          <div className="stat-tile">
            <span>Records</span>
            <strong>{records.length}</strong>
          </div>
          <div className="stat-tile">
            <span>Collective dose</span>
            <strong>{collective.toFixed(2)} mSv</strong>
          </div>
          <div className={`stat-tile ${highest >= ANNUAL_LIMIT ? "danger" : highest >= 6 ? "warn" : "ok"}`}>
            <span>Highest individual</span>
            <strong>{highest.toFixed(2)} mSv</strong>
          </div>
        </div>
      </article>

      <article className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Dose register</p>
            <h3>Monitored individual dose records</h3>
          </div>
          <span className="badge">{records.length} records</span>
        </div>
        {records.length === 0 ? (
          <p className="tool-hint">
            No dose records yet. Add a monitored worker dose - it persists{" "}
            {cloudMode === "cloud"
              ? "to the normalized eu_dose_records table with a content hash for integrity."
              : "locally in demo mode; sign in to sync to the cloud dose table."}
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Worker</th>
                  <th>Period</th>
                  <th>External</th>
                  <th>Internal</th>
                  <th>Total</th>
                  <th>% of limit</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => {
                  const status = doseStatus(record.total);
                  return (
                    <tr key={record.id}>
                      <td>
                        <strong>{record.worker}</strong>
                      </td>
                      <td>{record.period}</td>
                      <td>{record.external.toFixed(2)} mSv</td>
                      <td>{record.internal.toFixed(2)} mSv</td>
                      <td>
                        <strong>{record.total.toFixed(2)} mSv</strong>
                      </td>
                      <td>{Math.round((record.total / ANNUAL_LIMIT) * 100)}%</td>
                      <td>
                        <span className={`pill ${status.tone}`}>{status.label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="tool-hint" style={{ marginTop: "12px" }}>
          Occupational limit 20 mSv/y averaged over 5 years. Each record is
          content-hashed and, when signed in, stored per-worker in the normalized
          dose table ready for individual evidence anchoring.
        </p>
      </article>
    </section>
  );
}
