import express from "express";

const app = express();
app.use(express.json());

const DEFAULT_CHAOS_CONFIG = {
  latencyMs: 0,
  errorRate: 0,
  errorStatus: 500,
};

let chaosConfig = { ...DEFAULT_CHAOS_CONFIG };

function validateChaosConfig(body) {
  const next = { ...chaosConfig };

  if (body.latencyMs !== undefined) {
    if (typeof body.latencyMs !== "number" || !Number.isFinite(body.latencyMs) || body.latencyMs < 0) {
      return { error: "latencyMs must be a non-negative number" };
    }
    next.latencyMs = body.latencyMs;
  }

  if (body.errorRate !== undefined) {
    if (typeof body.errorRate !== "number" || !Number.isFinite(body.errorRate) || body.errorRate < 0 || body.errorRate > 1) {
      return { error: "errorRate must be a number between 0 and 1" };
    }
    next.errorRate = body.errorRate;
  }

  if (body.errorStatus !== undefined) {
    if (!Number.isInteger(body.errorStatus) || body.errorStatus < 400 || body.errorStatus > 599) {
      return { error: "errorStatus must be an integer between 400 and 599" };
    }
    next.errorStatus = body.errorStatus;
  }

  return { config: next };
}

function faultInjectionMiddleware(req, res, next) {
  const { latencyMs, errorRate, errorStatus } = chaosConfig;

  const maybeFail = () => {
    if (res.writableEnded || res.headersSent) {
      return;
    }
    if (errorRate > 0 && Math.random() < errorRate) {
      res.status(errorStatus).json({
        error: "injected fault",
        handledBy: process.env.HOSTNAME,
      });
      return;
    }
    next();
  };

  if (latencyMs > 0) {
    const timer = setTimeout(maybeFail, latencyMs);
    res.on("close", () => clearTimeout(timer));
    return;
  }

  maybeFail();
}

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/chaos", (_req, res) => {
  res.json({ instance: process.env.HOSTNAME, ...chaosConfig });
});

app.post("/chaos", (req, res) => {
  const result = validateChaosConfig(req.body ?? {});
  if (result.error) {
    res.status(400).json({ error: result.error });
    return;
  }
  chaosConfig = result.config;
  res.json({ instance: process.env.HOSTNAME, ...chaosConfig });
});

app.post("/chaos/reset", (_req, res) => {
  chaosConfig = { ...DEFAULT_CHAOS_CONFIG };
  res.json({ instance: process.env.HOSTNAME, ...chaosConfig });
});

app.use("/api", faultInjectionMiddleware);

app.get("/api/data", (_req, res) => {
  res.json({ message: "healthy response", handledBy: process.env.HOSTNAME });
});

app.listen(3000, () => {
  console.log("flaky-api listening on port 3000");
});
