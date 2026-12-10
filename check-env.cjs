const { loadEnvConfig } = require("@next/env");

loadEnvConfig(process.cwd());

const names = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY"
];

for (const name of names) {
  const value = process.env[name];
  console.log(`${name}: ${Boolean(value && value.trim())}`);
}
