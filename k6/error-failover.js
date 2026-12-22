import http from "k6/http";
import { check, sleep } from "k6";

const TARGET_CHAOS_URL = "http://flaky-api:3000/chaos";

export const options = {
  vus: 10,
  duration: "15s",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<200"],
    checks: ["rate==1"],
  },
};

export function setup() {
  const res = http.post(
    TARGET_CHAOS_URL,
    JSON.stringify({ errorRate: 1, errorStatus: 500 }),
    { headers: { "Content-Type": "application/json" } }
  );
  if (res.status !== 200) {
    throw new Error(`Failed to enable error chaos on flaky-api: ${res.status} ${res.body}`);
  }
}

export default function () {
  const res = http.get("http://nginx/api/data");
  check(res, {
    "status is 200": (r) => r.status === 200,
    "failed over to flaky-api-2": (r) => r.json("handledBy") === "flaky-api-2",
  });
  sleep(0.2);
}

export function teardown() {
  http.post(`${TARGET_CHAOS_URL}/reset`);
}
