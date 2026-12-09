const API = process.env.API_URL ?? "http://localhost:4000";

async function call(method: string, url: string, token?: string, body?: unknown) {
  const res = await fetch(API + url, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${JSON.stringify(json)}`);
  return json;
}

const login = async (email: string) =>
  (await call("POST", "/auth/login", undefined, { email, password: "Password123!" })).accessToken as string;

(async () => {
  const inst = await login("instructor@lms.test");
  const stu = await login("student@lms.test");

  // 1) find a published course that has a READY video lesson
  const catalog = await call("GET", "/courses?pageSize=50");
  let found: { course: any; lesson: any } | null = null;
  for (const c of catalog.items) {
    const { course } = await call("GET", `/courses/${c.id}`);
    const lesson = course.sections
      .flatMap((s: any) => s.lessons)
      .find((l: any) => l.videoAsset?.status === "READY");
    if (lesson) {
      found = { course, lesson };
      break;
    }
  }
  if (!found) throw new Error("No published course with a READY video. Run smoke:part2 first.");
  const { course, lesson } = found;
  console.log("Using course:", course.title);

  // 2) make it free so the student can enroll (paid enrollment comes with payments)
  await call("PATCH", `/courses/${course.id}`, inst, { price: 0 });

  // 3) enroll
  try {
    await call("POST", "/enrollments", stu, { courseId: course.id });
    console.log("Student enrolled");
  } catch (e: any) {
    if (!String(e.message).includes("409")) throw e;
    console.log("Student already enrolled");
  }

  // 4) a student who is NOT enrolled must be blocked
  const outsider = await call("POST", "/auth/register", undefined, {
    name: "Outsider",
    email: `outsider_${Date.now()}@lms.test`,
    password: "Password123!",
  });
  try {
    await call("GET", `/lessons/${lesson.id}/playback`, outsider.accessToken);
    console.log("FAIL: non-enrolled student got a playback URL");
  } catch (e: any) {
    console.log("Non-enrolled student blocked:", String(e.message).includes("403") ? "OK (403)" : e.message);
  }

  // 5) CloudFront: signed vs unsigned
  const pb = await call("GET", `/lessons/${lesson.id}/playback`, stu);
  const base = pb.manifestUrl.split("master.m3u8")[0];
  const probe = await fetch(pb.manifestUrl);
  const un = await fetch(`${base}360p/index.m3u8`);
console.log("UNSIGNED:", un.status, (await un.text()).slice(0, 120));
console.log("DEBUG status:", probe.status, "| x-cache:", probe.headers.get("x-cache"));
console.log("DEBUG body:", (await probe.text()).slice(0, 300));
  console.log("master.m3u8 signed      :", (await fetch(pb.manifestUrl)).status, "(expect 200)");
  console.log("360p playlist signed    :", (await fetch(`${base}360p/index.m3u8?${pb.query}`)).status, "(expect 200)");
  console.log("360p playlist UNSIGNED  :", (await fetch(`${base}360p/index.m3u8`)).status, "(expect 403)");

  // 6) quiz: instructor creates, student cannot see answers
  const { quiz } = await call("POST", `/courses/${course.id}/quizzes`, inst, {
    title: "Streaming basics",
    passMark: 60,
    maxAttempts: 5,
    required: true,
    questions: [
      {
        text: "What does HLS stand for?",
        type: "SINGLE",
        points: 1,
        options: [
          { text: "HTTP Live Streaming", isCorrect: true },
          { text: "High Latency Stream", isCorrect: false },
        ],
      },
      {
        text: "Which of these are video codecs?",
        type: "MULTI",
        points: 2,
        options: [
          { text: "H.264", isCorrect: true },
          { text: "AAC", isCorrect: false },
          { text: "VP9", isCorrect: true },
        ],
      },
    ],
  });
  const { quiz: view } = await call("GET", `/quizzes/${quiz.id}`, stu);
  console.log("Quiz hides answer key from students:", JSON.stringify(view).includes("isCorrect") ? "FAIL" : "OK");

  const [q1, q2] = view.questions;
  const id = (q: any, text: string) => q.options.find((o: any) => o.text === text).id;

  const wrong = await call("POST", `/quizzes/${quiz.id}/submit`, stu, {
    answers: [
      { questionId: q1.id, optionIds: [id(q1, "High Latency Stream")] },
      { questionId: q2.id, optionIds: [id(q2, "AAC")] },
    ],
  });
  console.log(`Wrong attempt -> ${wrong.attempt.score}% passed=${wrong.attempt.passed}`);

  const right = await call("POST", `/quizzes/${quiz.id}/submit`, stu, {
    answers: [
      { questionId: q1.id, optionIds: [id(q1, "HTTP Live Streaming")] },
      { questionId: q2.id, optionIds: [id(q2, "H.264"), id(q2, "VP9")] },
    ],
  });
  console.log(`Right attempt -> ${right.attempt.score}% passed=${right.attempt.passed}`);

  // 7) watch the lesson to the end, then check progress
  await call("PUT", `/lessons/${lesson.id}/progress`, stu, {
    positionSec: Math.max(1, lesson.durationSec),
    completed: true,
  });
  const { progress } = await call("GET", `/courses/${course.id}/progress`, stu);
  console.log(
    `Progress: ${progress.percent}% (lessons ${progress.lessonsDone}/${progress.lessonsTotal}, ` +
      `quizzes ${progress.quizzesPassed}/${progress.quizzesRequired})`
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});