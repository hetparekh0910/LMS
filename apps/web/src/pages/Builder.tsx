  // import { useEffect, useState } from "react";
  // import { useParams } from "react-router-dom";
  // import { api, getToken } from "../api";
  // import Player from "./Player";

  // const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

  // // Browser -> S3 directly using a presigned URL, with upload progress
  // async function uploadVideo(file: File, lessonId: string, onPct: (n: number) => void) {
  //   const p = await api("POST", "/videos/presign", { filename: file.name, contentType: file.type || "video/mp4" });
  //   await new Promise<void>((resolve, reject) => {
  //     const xhr = new XMLHttpRequest();
  //     xhr.open("PUT", p.uploadUrl);
  //     Object.entries(p.headers as Record<string, string>).forEach(([k, v]) => xhr.setRequestHeader(k, v));
  //     xhr.upload.onprogress = (e) => e.lengthComputable && onPct(Math.round((e.loaded / e.total) * 100));
  //     xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`S3 upload failed (${xhr.status})`)));
  //     xhr.onerror = () => reject(new Error("S3 upload failed (check the bucket CORS settings)"));
  //     xhr.send(file);
  //   });
  //   await api("POST", `/videos/${p.assetId}/complete`, { lessonId });
  // }

  // // "Question?" then option lines; a leading * marks a correct option; blank line between questions
  // function parseQuiz(text: string) {
  //   return text
  //     .split(/\n\s*\n/)
  //     .map((b) => b.trim().split("\n").map((l) => l.trim()).filter(Boolean))
  //     .filter((lines) => lines.length >= 3)
  //     .map(([q, ...opts]) => {
  //       const options = opts.map((o) => ({ text: o.replace(/^\*\s*/, ""), isCorrect: o.startsWith("*") }));
  //       const correct = options.filter((o) => o.isCorrect).length;
  //       return { text: q, type: correct > 1 ? "MULTI" : "SINGLE", points: 1, options };
  //     });
  // }

  // export default function Builder() {
  //   const { id } = useParams();
  //   const [course, setCourse] = useState<any>(null);
  //   const [msg, setMsg] = useState("");
  //   const [pct, setPct] = useState<Record<string, number>>({});
  //   const [sectionTitle, setSectionTitle] = useState("");
  //   const [lessonTitle, setLessonTitle] = useState<Record<string, string>>({});
  //   const [quizTitle, setQuizTitle] = useState("");
  //   const [preview, setPreview] = useState<string | null>(null);
  //   const [quizText, setQuizText] = useState("What does HLS stand for?\n*HTTP Live Streaming\nHigh Latency Stream\n");

  //   const load = () => api("GET", `/courses/${id}`).then((r) => setCourse(r.course));
  //   useEffect(() => { load(); }, [id]);

  //   const processing = course?.sections.some((s: any) => s.lessons.some((l: any) => l.videoAsset?.status === "PROCESSING"));
  //   useEffect(() => {
  //     if (!processing) return;
  //     const t = setInterval(load, 4000);
  //     return () => clearInterval(t);
  //   }, [processing]);

  //   const run = async (fn: () => Promise<unknown>, ok = "") => {
  //     setMsg("");
  //     try { await fn(); await load(); if (ok) setMsg(ok); } catch (e: any) { setMsg(e.message); }
  //   };

  //   if (!course) return <p className="muted">Loading...</p>;

  //   return (
  //     <>
  //       <h2>{course.title} <span className="badge">{course.status}</span></h2>
  //       {msg && <p className={msg.includes("submitted") || msg.includes("created") ? "ok" : "error"}>{msg}</p>}

  //       {course.sections.map((s: any) => (
  //         <div key={s.id} className="card" style={{ marginBottom: 10 }}>
  //           <div className="row" style={{ justifyContent: "space-between" }}>
  //             <strong>{s.title}</strong>
  //             <button className="secondary" onClick={() => run(() => api("DELETE", `/sections/${s.id}`))}>Delete section</button>
  //           </div>
  //           {s.lessons.map((l: any) => (
  //             <div key={l.id}>
  //               <div className="row" style={{ padding: "6px 0" }}>
  //                 <span style={{ flex: 1 }}>{l.title}</span>
  //                 {l.videoAsset ? (
  //                   <span className="badge">
  //                     {l.videoAsset.status} {l.videoAsset.status === "PROCESSING" ? `${l.videoAsset.progress}%` : ""}
  //                   </span>
  //                 ) : pct[l.id] !== undefined ? (
  //                   <span className="muted">Uploading {pct[l.id]}%</span>
  //                 ) : (
  //                   <input
  //                     type="file"
  //                     accept="video/*"
  //                     style={{ width: 220, marginBottom: 0 }}
  //                     onChange={(e) => {
  //                       const file = e.target.files?.[0];
  //                       if (file) run(() => uploadVideo(file, l.id, (n) => setPct((p) => ({ ...p, [l.id]: n }))), "");
  //                     }}
  //                   />
  //                 )}
  //                 {l.videoAsset?.status === "READY" && (
  //                   <button className="secondary" onClick={() => setPreview(preview === l.id ? null : l.id)}>
  //                     {preview === l.id ? "Hide" : "Preview"}
  //                   </button>
  //                 )}
  //                 <button className="secondary" onClick={() => run(() => api("DELETE", `/lessons/${l.id}`))}>×</button>
  //               </div>
  //               {preview === l.id && <Player lessonId={l.id} onProgress={() => {}} onEnded={() => {}} />}
  //             </div>
  //           ))}
  //           <div className="row">
  //             <input
  //               placeholder="New lesson title"
  //               style={{ flex: 1, marginBottom: 0 }}
  //               value={lessonTitle[s.id] ?? ""}
  //               onChange={(e) => setLessonTitle({ ...lessonTitle, [s.id]: e.target.value })}
  //             />
  //             <button onClick={() => run(async () => {
  //               await api("POST", `/sections/${s.id}/lessons`, { title: lessonTitle[s.id], type: "VIDEO" });
  //               setLessonTitle({ ...lessonTitle, [s.id]: "" });
  //             })}>Add lesson</button>
  //           </div>
  //         </div>
  //       ))}

  //       <div className="card row" style={{ marginBottom: 16 }}>
  //         <input placeholder="New section title" style={{ flex: 1, marginBottom: 0 }} value={sectionTitle} onChange={(e) => setSectionTitle(e.target.value)} />
  //         <button onClick={() => run(async () => { await api("POST", `/courses/${id}/sections`, { title: sectionTitle }); setSectionTitle(""); })}>Add section</button>
  //       </div>

  //       <div className="card" style={{ marginBottom: 16 }}>
  //         <h3>Add a quiz</h3>
  //         <p className="muted">Format: question line, then options. Put * before each correct option. Leave a blank line between questions. More than one * makes it multi-select.</p>
  //         <input placeholder="Quiz title" value={quizTitle} onChange={(e) => setQuizTitle(e.target.value)} />
  //         <textarea value={quizText} onChange={(e) => setQuizText(e.target.value)} />
  //         <button onClick={() => run(async () => {
  //           const questions = parseQuiz(quizText);
  //           if (!quizTitle || questions.length === 0) throw new Error("Add a title and at least one question with 2+ options");
  //           await api("POST", `/courses/${id}/quizzes`, { title: quizTitle, questions });
  //           setQuizTitle("");
  //         }, "Quiz created")}>Create quiz</button>
  //       </div>

  //       {(course.status === "DRAFT" || course.status === "UNPUBLISHED") && (
  //         <button onClick={() => run(() => api("POST", `/courses/${id}/submit`), "Course submitted for review")}>
  //           Submit for review
  //         </button>
  //       )}
  //       {course.status === "PENDING_REVIEW" && <p className="muted">Waiting for admin approval.</p>}
  //     </>
  //   );
  // }



  import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";
import Player from "./Player";

// Browser -> S3 directly using a presigned URL, with upload progress
async function uploadVideo(file: File, lessonId: string, onPct: (n: number) => void) {
  const p = await api("POST", "/videos/presign", { filename: file.name, contentType: file.type || "video/mp4" });
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", p.uploadUrl);
    Object.entries(p.headers as Record<string, string>).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => e.lengthComputable && onPct(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`S3 upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("S3 upload failed (check the bucket CORS settings)"));
    xhr.send(file);
  });
  await api("POST", `/videos/${p.assetId}/complete`, { lessonId });
}

// "Question?" then option lines; a leading * marks a correct option; blank line between questions
function parseQuiz(text: string) {
  return text
    .split(/\n\s*\n/)
    .map((b) => b.trim().split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length >= 3)
    .map(([q, ...opts]) => {
      const options = opts.map((o) => ({ text: o.replace(/^\*\s*/, ""), isCorrect: o.startsWith("*") }));
      const correct = options.filter((o) => o.isCorrect).length;
      return { text: q, type: correct > 1 ? "MULTI" : "SINGLE", points: 1, options };
    });
}

export default function Builder() {
  const { id } = useParams();
  const [course, setCourse] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const [pct, setPct] = useState<Record<string, number>>({});
  const [sectionTitle, setSectionTitle] = useState("");
  const [lessonTitle, setLessonTitle] = useState<Record<string, string>>({});
  const [quizTitle, setQuizTitle] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [quizText, setQuizText] = useState("What does HLS stand for?\n*HTTP Live Streaming\nHigh Latency Stream\n");
  const [price, setPrice] = useState("");

  const load = () =>
    api("GET", `/courses/${id}`).then((r) => {
      setCourse(r.course);
      setPrice((prev) => (prev === "" ? String(r.course.price / 100) : prev));
    });

  useEffect(() => {
    load();
  }, [id]);

  const processing = course?.sections.some((s: any) => s.lessons.some((l: any) => l.videoAsset?.status === "PROCESSING"));
  useEffect(() => {
    if (!processing) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [processing]);

  const run = async (fn: () => Promise<unknown>, ok = "") => {
    setMsg("");
    try { await fn(); await load(); if (ok) setMsg(ok); } catch (e: any) { setMsg(e.message); }
  };

  if (!course) return <p className="muted">Loading...</p>;

  return (
    <>
      <h2>{course.title} <span className="badge">{course.status}</span></h2>
      {msg && <p className={/submitted|created|uploaded|saved/.test(msg) ? "ok" : "error"}>{msg}</p>}

      <div className="card row" style={{ marginBottom: 16 }}>
        <span className="muted">Price in INR (0 = free, otherwise ₹1 or more)</span>
        <input type="number" min="0" style={{ width: 120, marginBottom: 0 }} value={price} onChange={(e) => setPrice(e.target.value)} />
        <button onClick={() => run(() => api("PATCH", `/courses/${id}`, { price: Math.round(Number(price) * 100) }), "Price saved")}>
          Save price
        </button>
      </div>

      {course.sections.map((s: any) => (
        <div key={s.id} className="card" style={{ marginBottom: 10 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong>{s.title}</strong>
            <button className="secondary" onClick={() => run(() => api("DELETE", `/sections/${s.id}`))}>Delete section</button>
          </div>
          {s.lessons.map((l: any) => (
            <div key={l.id}>
              <div className="row" style={{ padding: "6px 0" }}>
                <span style={{ flex: 1 }}>{l.title}</span>
                {l.videoAsset ? (
                  <span className="badge">
                    {l.videoAsset.status} {l.videoAsset.status === "PROCESSING" ? `${l.videoAsset.progress}%` : ""}
                  </span>
                ) : pct[l.id] !== undefined ? (
                  <span className="muted">Uploading {pct[l.id]}%</span>
                ) : (
                  <input
                    type="file"
                    accept="video/*"
                    style={{ width: 220, marginBottom: 0 }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) run(async () => {
                        try {
                          await uploadVideo(file, l.id, (n) => setPct((p) => ({ ...p, [l.id]: n })));
                        } finally {
                          setPct((p) => { const { [l.id]: _drop, ...rest } = p; return rest; });
                        }
                      }, "Video uploaded, processing started");
                    }}
                  />
                )}
                {l.videoAsset?.status === "READY" && (
                  <button className="secondary" onClick={() => setPreview(preview === l.id ? null : l.id)}>
                    {preview === l.id ? "Hide" : "Preview"}
                  </button>
                )}
                <button className="secondary" onClick={() => run(() => api("DELETE", `/lessons/${l.id}`))}>×</button>
              </div>
              {preview === l.id && <Player lessonId={l.id} onProgress={() => {}} onEnded={() => {}} />}
            </div>
          ))}
          <div className="row">
            <input
              placeholder="New lesson title"
              style={{ flex: 1, marginBottom: 0 }}
              value={lessonTitle[s.id] ?? ""}
              onChange={(e) => setLessonTitle({ ...lessonTitle, [s.id]: e.target.value })}
            />
            <button onClick={() => run(async () => {
              await api("POST", `/sections/${s.id}/lessons`, { title: lessonTitle[s.id], type: "VIDEO" });
              setLessonTitle({ ...lessonTitle, [s.id]: "" });
            })}>Add lesson</button>
          </div>
        </div>
      ))}

      <div className="card row" style={{ marginBottom: 16 }}>
        <input placeholder="New section title" style={{ flex: 1, marginBottom: 0 }} value={sectionTitle} onChange={(e) => setSectionTitle(e.target.value)} />
        <button onClick={() => run(async () => { await api("POST", `/courses/${id}/sections`, { title: sectionTitle }); setSectionTitle(""); })}>Add section</button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Add a quiz</h3>
        <p className="muted">Format: question line, then options. Put * before each correct option. Leave a blank line between questions. More than one * makes it multi-select.</p>
        <input placeholder="Quiz title" value={quizTitle} onChange={(e) => setQuizTitle(e.target.value)} />
        <textarea value={quizText} onChange={(e) => setQuizText(e.target.value)} />
        <button onClick={() => run(async () => {
          const questions = parseQuiz(quizText);
          if (!quizTitle || questions.length === 0) throw new Error("Add a title and at least one question with 2+ options");
          await api("POST", `/courses/${id}/quizzes`, { title: quizTitle, questions });
          setQuizTitle("");
        }, "Quiz created")}>Create quiz</button>
      </div>

      <div className="card">
        <strong>Status: {course.status}</strong>
        {(course.status === "DRAFT" || course.status === "UNPUBLISHED") && (
          <div style={{ marginTop: 8 }}>
            <button onClick={() => run(() => api("POST", `/courses/${id}/submit`), "Course submitted for review")}>
              Submit for review
            </button>
            <p className="muted">Needs at least one lesson, and every video lesson must be READY.</p>
          </div>
        )}
        {course.status === "PENDING_REVIEW" && <p className="muted">Waiting for admin approval.</p>}
        {course.status === "PUBLISHED" && (
          <p className="ok">Published. Students can enroll or buy it. No review needed.</p>
        )}
      </div>
    </>
  );
}
