import "./db"; // ensure schema is created on boot
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

import authRouter from "./routes/auth";
import programsRouter from "./routes/programs";
import reportsRouter from "./routes/reports";
import meRouter from "./routes/me";
import analyzeRouter from "./routes/analyze";
import attachmentsRouter from "./routes/attachments";
import notificationsRouter from "./routes/notifications";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);
app.use("/api/programs", programsRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/me", meRouter);
app.use("/api/analyze", analyzeRouter);
app.use("/api/reports", attachmentsRouter);
app.use("/api/notifications", notificationsRouter);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const PORT = Number(process.env.PORT) || 4000;
app.listen(PORT, () => {
  console.log(`Bug bounty API listening on http://localhost:${PORT}`);
});
