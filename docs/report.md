# Test and performance report
## Automated tests
- 28 tests: auth/RBAC (6), courses/ownership (8), quiz grading (6), payments (5), live grants (3).
- CI: <link to green GitHub Actions run>
## Smoke tests (end to end against real AWS, Neon, Upstash, LiveKit)
Paste outputs of smoke:part2, part3, part6.
## Video transcoding
| Clip length | Resolution | Wall time | x realtime | Renditions |
|---|---|---|---|---|
| (from the [transcode] log lines) | | | | |
## API load (autocannon, 20 connections, 15 s)
| Endpoint | Req/s | p99 latency |
|---|---|---|
| /health | | |
| /courses?pageSize=12 | | |
## Findings
What was slow and why (Neon round trips, FFmpeg CPU), and what you would change.