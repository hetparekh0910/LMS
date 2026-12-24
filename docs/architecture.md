# Architecture

```mermaid
flowchart LR
  Web[React SPA<br/>hls.js, Chart.js, livekit-client] -->|REST + JWT| API[Express API<br/>Prisma, Zod, RBAC]
  Web -->|WebRTC| LK[LiveKit Cloud SFU]
  Web -->|PUT presigned| S3[(S3 private bucket)]
  Web -->|signed URL| CF[CloudFront]
  CF -->|OAC| S3
  API --> PG[(PostgreSQL / Neon)]
  API -->|enqueue| R[(Redis / Upstash)]
  R --> W[Worker<br/>BullMQ + FFmpeg]
  W -->|HLS ladder| S3
  W --> PG
  API -->|tokens| LK
  API -->|orders, verify| RZP[Razorpay test mode]
  API -->|certificate PDF| S3
```

## Key decisions
- Direct-to-S3 uploads: large files never pass through the API.
- Transcoding runs in a separate worker so FFmpeg cannot block requests; 2 attempts with backoff.
- CloudFront signed URLs with a wildcard policy per video (cookies don't work across sites).
- Quizzes graded on the server; the answer key is never sent to students.
- Payments: amount from the database, signature verified, fulfilment idempotent, append-only ledger.
- LiveKit SFU: one publisher, many viewers; tokens are 4 hours and role-scoped.

## Data model
User, Course, Section, Lesson, VideoAsset, Enrollment, LessonProgress, Quiz, Question, Option,
QuizAttempt, AttemptAnswer, LiveClass, ChatMessage, Certificate, Payment, EarningLedger, Payout.
Generate the ERD image with `npx prisma-erd-generator` or draw it from `schema.prisma`.