# API reference (JWT bearer unless noted)

| Area | Endpoint | Role |
|---|---|---|
| Auth | POST /auth/register, /login, /refresh; GET /auth/me | public / any |
| Courses | GET /courses (public), GET /courses/:id, GET /courses/mine | public / instructor |
| | POST /courses, PATCH /courses/:id, POST /courses/:id/submit | instructor (owner) |
| Content | POST /courses/:id/sections; PATCH/DELETE /sections/:id | instructor (owner) |
| | POST /sections/:id/lessons; PATCH/DELETE /lessons/:id | instructor (owner) |
| Video | POST /videos/presign, POST /videos/:id/complete, GET /videos/:id | instructor |
| Learning | POST /enrollments, GET /enrollments/mine | student |
| | GET /lessons/:id/playback (signed CloudFront URL) | enrolled / owner / admin |
| | PUT /lessons/:id/progress, GET /courses/:id/progress | student |
| Quizzes | POST /courses/:id/quizzes | instructor |
| | GET /quizzes/:id, POST /quizzes/:id/submit | enrolled |
| Live | POST /courses/:id/live, POST /live/:id/end | instructor |
| | GET /courses/:id/live, POST /live/:id/token, GET/POST /live/:id/messages | enrolled / owner |
| Certificates | GET /courses/:id/certificate (student), GET /certificates/verify/:code (public) | |
| Payments | POST /payments/order, POST /payments/verify, POST /payments/webhook | student / Razorpay |
| Instructor | GET /instructor/earnings, POST /instructor/payouts | instructor |
| Admin | GET /admin/courses, POST /admin/courses/:id/approve, /unpublish, GET /admin/stats, /admin/users | admin |

Errors: `{ "error": "message", "details": ... }` with 400/401/403/404/409.