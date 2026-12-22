import http from "k6/http";
import { check } from "k6";
import { Rate } from "k6/metrics";

const rateLimited = new Rate("rate_limited");

http.setResponseCallback(http.expectedStatuses(200, 429));

export const options = {
  scenarios: {
    burst: {
      executor: "constant-arrival-rate",
      rate: 250,
      timeUnit: "1s",
      duration: "8s",
      preAllocatedVUs: 50,
      maxVUs: 100,
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    rate_limited: ["rate>0.1"],
    checks: ["rate==1"],
  },
};

export default function () {
  const res = http.get("http://nginx/api/data");
  rateLimited.add(res.status === 429);
  check(res, {
    "status is 200 or 429": (r) => r.status === 200 || r.status === 429,
  });
}
