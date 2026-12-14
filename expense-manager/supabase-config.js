const SUPABASE_URL = "https://ytwnbthtrytipvocwinp.supabase.co";

// Keep your existing Publishable key here.
const SUPABASE_KEY = "sb_publishable_BJzE7GYJWMYudaT-GDuXPg_SWawrDSF";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("Rupee Ledger connected to Supabase!");
