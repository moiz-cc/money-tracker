import { execFileSync } from "node:child_process";
import "dotenv/config";
import { createApp } from "./app";

const port = Number(process.env.PORT) || 4000;
const app = createApp();

function redactDbUrl(url: string): string {
  return url.replace(/:\/\/([^:]+):([^@]+)@/, "://$1:****@");
}

// In production (Postgres), make sure the schema exists. This runs AFTER the
// server is already listening — never delay or block port binding on it, so
// a slow/unreachable database can't get the process killed by a platform
// startup health check before it even gets a chance to come up.
function syncProductionSchemaIfNeeded() {
  const dbUrl = process.env.DATABASE_URL ?? "";
  if (!dbUrl.startsWith("postgresql://") && !dbUrl.startsWith("postgres://")) return;

  const directUrl = process.env.DIRECT_URL ?? "";
  if (!directUrl) {
    console.error(
      "DIRECT_URL is not set — schema sync needs it (Supabase's session-mode pooler) " +
        "in addition to DATABASE_URL. Skipping sync; the server is still running."
    );
    return;
  }

  console.log(
    `Syncing production (Postgres) schema... DATABASE_URL: ${redactDbUrl(dbUrl)}, DIRECT_URL: ${redactDbUrl(directUrl)}`
  );
  try {
    // Deliberately no --accept-data-loss: this runs unattended on every
    // restart, so a destructive schema change (dropped/renamed column)
    // should safely fail here rather than silently applying. Run
    // `npm run prisma:push:prod` by hand with that flag when you actually
    // intend a destructive change.
    //
    // Invoke the Prisma CLI script directly with the current Node binary
    // (via execFileSync, no shell involved) instead of `npx prisma ...` —
    // some hosting platforms spawn child processes with a PATH that
    // doesn't include npx even though `npm run build` worked fine via the
    // platform's own process manager. require.resolve + process.execPath
    // sidesteps PATH/shell entirely.
    //
    // stdio is captured (not "inherit") and re-logged via console.log below
    // — some hosting platforms only capture output written through Node's
    // own console/stdout stream, not raw inherited child-process file
    // descriptors, which would otherwise make Prisma's actual error text
    // invisible in the platform's log viewer.
    const prismaCli = require.resolve("prisma/build/index.js");
    const output = execFileSync(
      process.execPath,
      [prismaCli, "db", "push", "--schema=./prisma-postgres/schema.prisma", "--skip-generate"],
      { timeout: 30_000 }
    );
    console.log(output.toString());
    console.log("Schema sync complete.");
  } catch (err) {
    const stdout = (err as { stdout?: Buffer })?.stdout?.toString();
    const stderr = (err as { stderr?: Buffer })?.stderr?.toString();
    console.error(
      "Schema sync failed — the server is already running regardless. Fix DATABASE_URL and restart to retry."
    );
    if (stdout) console.error("stdout:", stdout);
    if (stderr) console.error("stderr:", stderr);
    console.error("error:", err instanceof Error ? err.message : err);
  }
}

app.listen(port, "0.0.0.0", () => {
  console.log(`Money Tracker API listening on http://0.0.0.0:${port}`);
  syncProductionSchemaIfNeeded();
});
