"use client";

import { useCallback, useEffect, useState } from "react";
import type { CloudApi, EvidenceRow } from "./cloud";
import { evidenceRoot, hashRecord } from "./evidence";

type Rec = {
  id: string;
  cohort: string;
  area: string;
  agent: string;
  result: string;
  limit: string;
  status: string;
  owner: string;
  basis: string;
};

const SEAL_KEY = "exposome-uranium-seal-v1";
// Anchor reference is provisioned per client during onboarding. Kept generic in
// the UI so the underlying ledger mechanism is not disclosed publicly.
const ANCHOR_REFERENCE = process.env.NEXT_PUBLIC_HEDERA_TOPIC_ID || "";

function shortHash(hash: string) {
  if (!hash) return "-";
  return `${hash.slice(0, 10)}...${hash.slice(-8)}`;
}

export default function EvidenceModule({
  records,
  cloud,
}: {
  records: Rec[];
  cloud: CloudApi;
}) {
  const [hashes, setHashes] = useState<Record<string, string>>({});
  const [liveRoot, setLiveRoot] = useState("");
  const [seal, setSeal] = useState<EvidenceRow | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const entries: Record<string, string> = {};
      const list: string[] = [];
      for (const record of records) {
        const hash = await hashRecord(record);
        entries[record.id] = hash;
        list.push(hash);
      }
      const root = await evidenceRoot(list);
      if (!active) return;
      setHashes(entries);
      setLiveRoot(root);
    })();
    return () => {
      active = false;
    };
  }, [records]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (cloud.mode === "cloud") {
        const row = await cloud.loadEvidence();
        if (active && row) {
          setSeal(row);
          return;
        }
      }
      const raw = typeof window !== "undefined" ? window.localStorage.getItem(SEAL_KEY) : null;
      if (active) setSeal(raw ? (JSON.parse(raw) as EvidenceRow) : null);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloud.mode, cloud.session]);

  const sealNow = useCallback(async () => {
    setBusy(true);
    const topic = ANCHOR_REFERENCE || null;
    if (cloud.mode === "cloud") {
      const row = await cloud.sealEvidence(liveRoot, records.length, topic);
      if (row) {
        setSeal(row);
        setBusy(false);
        return;
      }
    }
    const local: EvidenceRow = {
      root_hash: liveRoot,
      record_count: records.length,
      algo: "sha-256",
      status: "pending",
      hedera_topic_id: topic,
      hedera_sequence: null,
      consensus_timestamp: null,
      tx_id: null,
      sealed_at: new Date().toISOString(),
    };
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SEAL_KEY, JSON.stringify(local));
    }
    setSeal(local);
    setBusy(false);
  }, [cloud, liveRoot, records.length]);

  const integrity: "none" | "match" | "drift" = !seal
    ? "none"
    : seal.root_hash === liveRoot
      ? "match"
      : "drift";

  const anchored = seal?.status === "anchored";

  return (
    <section className="program-workspace">
      <article className="panel program-intro">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Evidence data integrity (EDI)</p>
            <h3>Tamper-evident exposure and dose records</h3>
          </div>
          <span className="badge">SHA-256 + immutable anchor</span>
        </div>
        <p>
          Every exposure record is hashed with SHA-256, and the set is reduced to
          a single evidence root. Sealing the root and anchoring it to an
          independent, tamper-proof ledger produces an immutable, independently
          verifiable timestamp - so a regulator, insurer or tribunal can confirm a
          dose or exposure record has not been altered since it was captured.
        </p>
      </article>

      <article className="panel tool-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Evidence root</p>
            <h3>Seal and integrity status</h3>
          </div>
          <span className="badge">{records.length} records</span>
        </div>
        <div className="stat-grid">
          <div className="stat-tile">
            <span>Live evidence root (SHA-256)</span>
            <strong className="hash-value">{shortHash(liveRoot)}</strong>
          </div>
          <div className="stat-tile">
            <span>Sealed root</span>
            <strong className="hash-value">{seal ? shortHash(seal.root_hash) : "Not sealed"}</strong>
          </div>
          <div
            className={`stat-tile ${integrity === "match" ? "ok" : integrity === "drift" ? "danger" : ""}`}
          >
            <span>Integrity</span>
            <strong>
              {integrity === "match"
                ? "Verified"
                : integrity === "drift"
                  ? "Changed"
                  : "No seal"}
            </strong>
          </div>
        </div>
        <div className="decision-banner">
          <div>
            <p className="eyebrow">
              {integrity === "match"
                ? "Data matches sealed evidence"
                : integrity === "drift"
                  ? "Data changed since last seal"
                  : "Evidence not yet sealed"}
            </p>
            <strong>
              {integrity === "drift"
                ? "The current records no longer match the sealed root - re-seal and re-anchor."
                : integrity === "match"
                  ? "Every record is identical to the sealed, anchored evidence set."
                  : "Seal the current records to create a verifiable evidence root."}
            </strong>
            <span>
              Sealing computes the root client-side and records it{" "}
              {cloud.mode === "cloud" ? "in your cloud workspace" : "locally in demo mode"}. Anchoring
              to the independent ledger is performed by a secured service where signing keys are held.
            </span>
          </div>
          <button className="primary" type="button" onClick={sealNow} disabled={busy || !liveRoot}>
            {busy ? "Sealing..." : "Seal evidence"}
          </button>
        </div>
      </article>

      <article className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Immutable anchor</p>
            <h3>Independent ledger proof</h3>
          </div>
          <span className={`pill ${anchored ? "ok" : "warn"}`}>
            {anchored ? "Notarized" : seal ? "Pending anchor" : "Not sealed"}
          </span>
        </div>
        <div className="stat-grid">
          <div className="stat-tile">
            <span>Integrity algorithm</span>
            <strong>SHA-256</strong>
          </div>
          <div className="stat-tile">
            <span>Anchor reference</span>
            <strong>{seal?.hedera_topic_id || ANCHOR_REFERENCE || "Provisioned per client"}</strong>
          </div>
          <div className="stat-tile">
            <span>Anchor sequence</span>
            <strong>{seal?.hedera_sequence ?? "-"}</strong>
          </div>
          <div className="stat-tile">
            <span>Notarized timestamp</span>
            <strong className="hash-value">{seal?.consensus_timestamp || "-"}</strong>
          </div>
        </div>
        {!anchored && (
          <p className="tool-hint">
            The sealed root is queued for external anchoring. Anchoring is
            performed by a secured service provisioned during client onboarding -
            the sealed root is notarized to an independent ledger and the
            reference, sequence and timestamp are written back. Signing keys never
            enter the browser.
          </p>
        )}
      </article>

      <article className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Per-record content hashes</p>
            <h3>Record-level integrity fingerprints</h3>
          </div>
          <span className="badge">SHA-256</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Cohort / SEG</th>
                <th>Agent</th>
                <th>Result</th>
                <th>Content hash</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  <td>
                    <strong>{record.cohort}</strong>
                    <small>{record.area}</small>
                  </td>
                  <td>{record.agent}</td>
                  <td>{record.result}</td>
                  <td className="hash-value">{shortHash(hashes[record.id] ?? "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <div className="tool-footnote">
        Evidence-grade integrity for regulatory, insurance and legal defensibility.
        Hashing and drift detection run in the browser; external ledger anchoring
        is server-side. Backed by the SRG-IHH Exposure Data Integrity (EDI) service
        for a full, independently verifiable evidence ledger.
      </div>
    </section>
  );
}
