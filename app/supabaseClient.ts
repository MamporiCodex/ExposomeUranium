import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Shared Grunex/Risk Exposome Supabase project. The publishable (anon) key is
// safe in client code — Row Level Security guards all data. NEVER place the
// service_role / secret key here. Environment variables override the fallback
// so a dedicated project can be swapped in without code changes.
const FALLBACK_URL = "https://mlxypuqxadlwowtbvrot.supabase.co";
const FALLBACK_ANON = "sb_publishable_1cAzeWCHMNJ8nhjbrGkIoA_zWc6qTSF";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || FALLBACK_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || FALLBACK_ANON;

export const isSupabaseConfigured = Boolean(url && anon);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, anon, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null;

// Table is namespaced (eu_) because the Supabase project is shared with other
// Risk Exposome apps.
export const WORKSPACE_TABLE = "eu_workspaces";
