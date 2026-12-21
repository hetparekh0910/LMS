# LMS with Live Classes

Courses, HLS video lessons, live classes, quizzes, certificates and instructor earnings.
Stack: React + TypeScript, Node/Express, PostgreSQL + Prisma, BullMQ + FFmpeg,
S3 + CloudFront, LiveKit, Razorpay (test mode), Chart.js, Docker.

## Architecture
See [docs/architecture.md](docs/architecture.md).

## Setup (native)
1. Node 20+, FFmpeg (`ffmpeg -version`).
2. Create: Neon Postgres, Upstash Redis, S3 bucket + IAM user, CloudFront distribution
   (OAC, key group), LiveKit Cloud project, Razorpay test keys.
3. `cp .env.example .env` and fill it in. Put the CloudFront private key in `secrets/`.
4. `npm install`, then `npm run db:generate`, `npm run db:migrate -- --name init`, `npm run db:seed`.
5. Run three terminals: `npm run dev:api`, `npm run dev:worker`, `npm run dev:web`.
6. Open http://localhost:5173. Demo users (password `Password123!`):
   `student@lms.test`, `instructor@lms.test`, `admin@lms.test`.

## Setup (Docker)
`docker compose up --build`, then open http://localhost:8080.

## Tests
`npm test` runs 28 tests. CI runs them on every push with a Postgres service container.
Smoke scripts: `npm run smoke:part2|3|6 -w @lms/api`.

## Docs
- Architecture and ERD: docs/architecture.md
- API reference: docs/api.md
- Test and performance report: docs/report.md