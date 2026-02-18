import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";

import { apiRateLimit } from "./middleware/rateLimit";
import orgsRouter from "./routes/orgs";
import contactsRouter from "./routes/contacts";
import messagesRouter from "./routes/messages";
import apiKeysRouter from "./routes/apiKeys";
import secretsRouter from "./routes/secrets";
import swaggerSpec from "./swagger";

const app = express();

app.use(helmet());
app.use(cors({ origin: true }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("tiny"));
app.use(apiRateLimit);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/v1/orgs", orgsRouter);
app.use("/v1/contacts", contactsRouter);
app.use("/v1/messages", messagesRouter);
app.use("/v1/api-keys", apiKeysRouter);
app.use("/v1/secrets", secretsRouter);

export default app;
