import { createClient } from "@supabase/supabase-js";
import { loadServiceEnv } from "./services/shared/load-env.mjs";
loadServiceEnv();
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });

const { data, error } = await supabase.from("users").select("id, email, role, allowed_sections, display_name, created_at").order("created_at", { ascending: true });
if (error) { console.log("ERROR:", error.message); process.exit(1); }
console.log("=== ALL USERS ===");
for (const u of data) {
  console.log(u.email, "|", u.role, "|", JSON.stringify(u.allowed_sections), "|", u.id.slice(0,8));
}
console.log("\nTotal users:", data.length);

// Check analytics_reports table
const { data: reps, error: re } = await supabase.from("analytics_reports").select("id").limit(1);
console.log("\nanalytics_reports table:", re ? "ERROR: " + re.message : "OK (" + (reps?.length || 0) + " rows)");

// Check analytics_events count
const { count, error: ce } = await supabase.from("analytics_events").select("*", { count: "exact", head: true });
console.log("analytics_events count:", ce ? "ERROR: " + ce.message : count);

// Check analytics_sessions count
const { count: sc, error: se } = await supabase.from("analytics_sessions").select("*", { count: "exact", head: true });
console.log("analytics_sessions count:", se ? "ERROR: " + se.message : sc);
