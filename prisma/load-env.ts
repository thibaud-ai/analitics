import { config } from "dotenv";
import { applyResolvedDatabaseUrl } from "../src/lib/db/resolve-database-url";

config({ path: ".env.local" });
config({ path: ".env" });
applyResolvedDatabaseUrl();
