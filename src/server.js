import { createApplication } from "./app.js";
import { env } from "./config/env.js";
import { createDatabase } from "./database/connection.js";
import { migrate } from "./database/migrate.js";
import { seedCoreData } from "./database/seed.js";

const database = createDatabase(env.DATABASE_PATH);
migrate(database);
seedCoreData(database);

const app = createApplication(database);
const server = app.listen(env.PORT, () => {
  process.stdout.write(`TechLearn API listening on port ${env.PORT}\n`);
});

function shutdown() {
  server.close(() => {
    database.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
