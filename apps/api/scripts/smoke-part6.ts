const API = process.env.API_URL ?? "http://localhost:4000";

async function call(method: string, url: string, token?: string, body?: unknown, allow?: number) {
  const res = await fetch(API + url, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok && res.status !== allow) throw new Error(`${method} ${url} -> ${res.status} ${JSON.stringify(json)}`);
  return { status: res.status, json };
}
const login = async (email: string) =>
  (await call("POST", "/auth/login", undefined, { email, password: "Password123!" })).json.accessToken as string;
const claims = (jwt: string) => JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString()).video;

(async () => {
  const inst = await login("instructor@lms.test");
  const stu = await login("student@lms.test");

  const mine = (await call("GET", "/courses/mine", inst)).json.courses;
  const enrolled = (await call("GET", "/enrollments/mine", stu)).json.enrollments.map((e: any) => e.course.id);
  const course = mine.find((c: any) => enrolled.includes(c.id));
  if (!course) throw new Error("Enroll student@lms.test in one of the instructor's courses first");

  const { liveClass } = (await call("POST", `/courses/${course.id}/live`, inst, {
    title: "Demo live class",
    scheduledAt: new Date(Date.now() + 60000).toISOString(),
  })).json;
  console.log("Scheduled:", liveClass.id);

  const early = await call("POST", `/live/${liveClass.id}/token`, stu, undefined, 409);
  console.log("Student before start :", early.status, "(expect 409)");

  const h = await call("POST", `/live/${liveClass.id}/token`, inst);
  console.log("Host token canPublish :", claims(h.json.token).canPublish, "(expect true)");

  const s = await call("POST", `/live/${liveClass.id}/token`, stu);
  console.log("Student canPublish    :", claims(s.json.token).canPublish, "(expect false)");

  await call("POST", `/live/${liveClass.id}/messages`, stu, { body: "Hello from the smoke test" });
  const hist = await call("GET", `/live/${liveClass.id}/messages`, inst);
  console.log("Saved chat messages   :", hist.json.messages.length, "(expect 1)");

  await call("POST", `/live/${liveClass.id}/end`, inst);
  const late = await call("POST", `/live/${liveClass.id}/token`, stu, undefined, 409);
  console.log("Student after end     :", late.status, "(expect 409)");
})().catch((e) => { console.error(e); process.exit(1); });