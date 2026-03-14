import { createClient } from "@supabase/supabase-js";
import { loadServiceEnv } from "./services/shared/load-env.mjs";
loadServiceEnv();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

// Check current users table
const { data: users, error: ue } = await supabase.from("users").select("*").limit(5);
if (ue) { console.log("users error:", ue.message); } else {
  console.log("Current users columns:", Object.keys(users?.[0] || {}));
  console.log("Users:", JSON.stringify(users?.map(u => ({ id: u.id?.slice(0,8), email: u.email, role: u.role })), null, 2));
}

// Check analytics_reports table
const { data: reps, error: re } = await supabase.from("analytics_reports").select("*").limit(1);
if (re) console.log("analytics_reports:", re.message);
else console.log("analytics_reports exists, rows:", reps?.length);

// Check analytics events count  
const { count, error: ce } = await supabase.from("analytics_events").select("*", { count: "exact", head: true });
console.log("analytics_events count:", count, ce?.message || "");
