import express from "express";

const app = express();
app.use(express.json());

// Tomorrow: add in-memory chaos config + fault-injection middleware here

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/data", (_req, res) => {
  res.json({ message: "healthy response", handledBy: process.env.HOSTNAME });
});

app.listen(3000, () => {
  console.log("flaky-api listening on port 3000");
});
