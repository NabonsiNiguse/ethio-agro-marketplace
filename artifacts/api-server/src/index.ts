import app from "./app";
import { logger } from "./lib/logger";
import { seedDefaultPricesIfEmpty } from "./lib/price-service";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, async (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  // Seed default official prices if the table is empty
  try {
    await seedDefaultPricesIfEmpty();
  } catch (seedErr) {
    logger.warn({ seedErr }, "Price seeding failed — continuing without defaults");
  }
});
