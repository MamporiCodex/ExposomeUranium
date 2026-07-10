"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase, WORKSPACE_TABLE } from "./supabaseClient";

export type WorkspaceState = {
  exposureRecords?: unknown;
  actions?: unknown;
  checklist?: unknown;
};

export type EvidenceRow = {
  root_hash: string;
  record_count: number;
  algo: string;
  status: string;
  hedera_topic_id: string | null;
  hedera_sequence: number | null;
  consensus_timestamp: string | null;
  tx_id: string | null;
  sealed_at: string;
};

const EVIDENCE_TABLE = "eu_evidence";

export type CloudApi = {
  configured: boolean;
  session: Session | null;
  email: string | null;
  mode: "cloud" | "local";
  busy: boolean;
  error: string | null;
  notice: string | null;
  authOpen: boolean;
  setAuthOpen: (open: boolean) => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  loadState: () => Promise<WorkspaceState | null>;
  saveState: (state: WorkspaceState) => Promise<void>;
  loadEvidence: () => Promise<EvidenceRow | null>;
  sealEvidence: (rootHash: string, recordCount: number, topicId: string | null) => Promise<EvidenceRow | null>;
};

export function useCloud(): CloudApi {
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    if (err) setError(err.message);
    else setAuthOpen(false);
    setBusy(false);
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const { data, error: err } = await supabase.auth.signUp({ email, password });
    if (err) setError(err.message);
    else if (!data.session) setNotice("Check your email to confirm the account, then sign in.");
    else setAuthOpen(false);
    setBusy(false);
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
  }, []);

  const loadState = useCallback(async (): Promise<WorkspaceState | null> => {
    if (!supabase || !session) return null;
    const { data, error: err } = await supabase
      .from(WORKSPACE_TABLE)
      .select("state")
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (err) {
      setNotice("Cloud workspace not initialised yet - working locally.");
      return null;
    }
    return (data?.state as WorkspaceState) ?? null;
  }, [session]);

  const saveState = useCallback(
    async (state: WorkspaceState) => {
      if (!supabase || !session) return;
      const { error: err } = await supabase.from(WORKSPACE_TABLE).upsert(
        {
          user_id: session.user.id,
          state,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
      if (err) setNotice("Cloud save pending - run the schema once, then changes sync.");
    },
    [session],
  );

  const loadEvidence = useCallback(async (): Promise<EvidenceRow | null> => {
    if (!supabase || !session) return null;
    const { data, error: err } = await supabase
      .from(EVIDENCE_TABLE)
      .select("root_hash, record_count, algo, status, hedera_topic_id, hedera_sequence, consensus_timestamp, tx_id, sealed_at")
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (err) return null;
    return (data as EvidenceRow) ?? null;
  }, [session]);

  const sealEvidence = useCallback(
    async (rootHash: string, recordCount: number, topicId: string | null): Promise<EvidenceRow | null> => {
      if (!supabase || !session) return null;
      const row = {
        user_id: session.user.id,
        root_hash: rootHash,
        record_count: recordCount,
        algo: "sha-256",
        status: "pending",
        hedera_topic_id: topicId,
        hedera_sequence: null,
        consensus_timestamp: null,
        tx_id: null,
        sealed_at: new Date().toISOString(),
      };
      const { data, error: err } = await supabase
        .from(EVIDENCE_TABLE)
        .upsert(row, { onConflict: "user_id" })
        .select("root_hash, record_count, algo, status, hedera_topic_id, hedera_sequence, consensus_timestamp, tx_id, sealed_at")
        .maybeSingle();
      if (err) {
        setNotice("Evidence seal held locally - run the phase-2 schema to enable cloud anchoring.");
        return null;
      }
      return (data as EvidenceRow) ?? null;
    },
    [session],
  );

  return {
    configured: isSupabaseConfigured,
    session,
    email: session?.user.email ?? null,
    mode: isSupabaseConfigured && session ? "cloud" : "local",
    busy,
    error,
    notice,
    authOpen,
    setAuthOpen,
    signIn,
    signUp,
    signOut,
    loadState,
    saveState,
    loadEvidence,
    sealEvidence,
  };
}

export function AccountBadge({ cloud }: { cloud: CloudApi }) {
  if (!cloud.configured) return null;
  if (cloud.session) {
    return (
      <div className="account-badge">
        <span className="cloud-dot" aria-hidden="true" />
        <span className="account-email" title={cloud.email ?? undefined}>
          {cloud.email}
        </span>
        <button type="button" className="quiet-button" onClick={cloud.signOut}>
          Sign out
        </button>
      </div>
    );
  }
  return (
    <button type="button" onClick={() => cloud.setAuthOpen(true)}>
      Cloud sign in
    </button>
  );
}

export function AuthPanel({ cloud }: { cloud: CloudApi }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"in" | "up">("in");

  if (!cloud.authOpen) return null;

  return (
    <div className="auth-overlay" role="dialog" aria-modal="true" aria-label="Cloud account">
      <div className="auth-card">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Cloud workspace</p>
            <h3>{mode === "in" ? "Sign in" : "Create account"}</h3>
          </div>
          <button type="button" className="quiet-button" onClick={() => cloud.setAuthOpen(false)}>
            Close
          </button>
        </div>
        <p className="auth-intro">
          Sign in to sync this workspace to the cloud with per-organisation
          access control. Demo mode keeps working without an account.
        </p>
        <label className="auth-field">
          Work email
          <input
            type="email"
            value={email}
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@mine.com"
          />
        </label>
        <label className="auth-field">
          Password
          <input
            type="password"
            value={password}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
          />
        </label>
        {cloud.error && <p className="auth-error">{cloud.error}</p>}
        {cloud.notice && <p className="auth-notice">{cloud.notice}</p>}
        <button
          type="button"
          className="primary wide"
          disabled={cloud.busy || !email || !password}
          onClick={() =>
            mode === "in" ? cloud.signIn(email, password) : cloud.signUp(email, password)
          }
        >
          {cloud.busy ? "Working..." : mode === "in" ? "Sign in" : "Create account"}
        </button>
        <button
          type="button"
          className="auth-switch"
          onClick={() => setMode(mode === "in" ? "up" : "in")}
        >
          {mode === "in" ? "Need an account? Create one" : "Have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
