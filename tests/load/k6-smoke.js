import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '15s', target: 10 }, // ramp up to 10 concurrent users
    { duration: '30s', target: 25 }, // sustain 25 concurrent users
    { duration: '15s', target: 0 },  // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],   // <1% failed requests
    http_req_duration: ['p(95)<1500'], // 95% of requests under 1.5s
  },
};

const TARGET_URL = __ENV.TARGET_URL || 'https://family-care-specialist-hospital.vercel.app';

export default function () {
  const res = http.get(TARGET_URL);
  check(res, {
    'status is 200': (r) => r.status === 200,
    'contains hospital brand': (r) => r.body && r.body.includes('Family Care'),
    'sentry instrumented': (r) => r.body && r.body.includes('sentry'),
  });
  sleep(1);
}
