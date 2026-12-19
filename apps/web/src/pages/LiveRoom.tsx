import { Room, RoomEvent, Track } from "livekit-client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api";

interface Msg { id: string; name: string; body: string }

export default function LiveRoom() {
  const { id } = useParams();
  const nav = useNavigate();
  const stage = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const roomRef = useRef<Room | null>(null);

  const [state, setState] = useState<"connecting" | "live" | "ended" | "error">("connecting");
  const [err, setErr] = useState("");
  const [host, setHost] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [people, setPeople] = useState(1);
  const [cam, setCam] = useState(false);
  const [mic, setMic] = useState(false);
  const [screen, setScreen] = useState(false);
  const [needAudio, setNeedAudio] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;

    const attach = (track: Track) => {
      const el = track.attach();
      if (track.kind === Track.Kind.Video) {
        el.style.width = "100%";
        el.style.borderRadius = "10px";
        el.style.background = "#000";
        el.style.marginBottom = "8px";
      }
      stage.current?.appendChild(el);
    };
    const detach = (track: Track) => track.detach().forEach((el) => el.remove());
    const count = () => setPeople(room.remoteParticipants.size + 1);

    room
      .on(RoomEvent.TrackSubscribed, (track) => attach(track))
      .on(RoomEvent.TrackUnsubscribed, (track) => detach(track))
      // Own video is shown locally; own audio is never played back (no echo)
      .on(RoomEvent.LocalTrackPublished, (pub) => {
        if (pub.track && pub.kind === Track.Kind.Video) attach(pub.track);
      })
      .on(RoomEvent.LocalTrackUnpublished, (pub) => {
        if (pub.track) detach(pub.track);
      })
      .on(RoomEvent.ParticipantConnected, count)
      .on(RoomEvent.ParticipantDisconnected, count)
      .on(RoomEvent.AudioPlaybackStatusChanged, () => setNeedAudio(!room.canPlaybackAudio))
      .on(RoomEvent.DataReceived, (payload, participant, _kind, topic) => {
        if (topic !== "chat") return;
        try {
          const m = JSON.parse(new TextDecoder().decode(payload));
          // The sender name comes from the authenticated participant, not from the payload
          setMsgs((x) => [...x, { id: crypto.randomUUID(), name: participant?.name || "Guest", body: String(m.body).slice(0, 500) }]);
        } catch {
          /* ignore malformed */
        }
      })
      .on(RoomEvent.Disconnected, () => { if (!cancelled) setState("ended"); });

    (async () => {
      try {
        const [t, h] = await Promise.all([api("POST", `/live/${id}/token`), api("GET", `/live/${id}/messages`)]);
        if (cancelled) return;
        setHost(t.host);
        setMsgs(h.messages.map((m: any) => ({ id: m.id, name: m.user.name, body: m.body })));
        await room.connect(t.url, t.token);
        if (cancelled) return room.disconnect();
        count();
        setState("live");
      } catch (e: any) {
        if (!cancelled) { setErr(e.message); setState("error"); }
      }
    })();

    return () => { cancelled = true; room.disconnect(); };
  }, [id]);

  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight); }, [msgs]);

  async function toggle(kind: "cam" | "mic" | "screen") {
    const lp = roomRef.current!.localParticipant;
    setErr("");
    try {
      if (kind === "cam") { await lp.setCameraEnabled(!cam); setCam(!cam); }
      if (kind === "mic") { await lp.setMicrophoneEnabled(!mic); setMic(!mic); }
      if (kind === "screen") { await lp.setScreenShareEnabled(!screen); setScreen(!screen); }
    } catch (e: any) {
      setErr(e.message || "Could not access the device (check browser permissions)");
    }
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim().slice(0, 500);
    const room = roomRef.current;
    if (!body || !room) return;
    setText("");
    setMsgs((m) => [...m, { id: crypto.randomUUID(), name: "You", body }]);
    await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ body })), {
      reliable: true,
      topic: "chat",
    });
    api("POST", `/live/${id}/messages`, { body }).catch(() => undefined); // persisted for history
  }

  async function endClass() {
    await api("POST", `/live/${id}/end`).catch((e) => setErr(e.message));
    roomRef.current?.disconnect();
    nav(-1);
  }

  if (state === "error") return <div className="card"><p className="error">{err}</p><button onClick={() => nav(-1)}>Back</button></div>;
  if (state === "ended") return <div className="card"><h3>The class has ended</h3><button onClick={() => nav(-1)}>Back</button></div>;

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>Live class {state === "connecting" && <span className="muted">connecting...</span>}</h2>
        <span className="badge">{people} in room</span>
      </div>
      {err && <div className="error">{err}</div>}
      {host && (
        <div className="row" style={{ marginBottom: 10 }}>
          <button className={cam ? "" : "secondary"} onClick={() => toggle("cam")}>{cam ? "Camera on" : "Camera off"}</button>
          <button className={mic ? "" : "secondary"} onClick={() => toggle("mic")}>{mic ? "Mic on" : "Mic off"}</button>
          <button className={screen ? "" : "secondary"} onClick={() => toggle("screen")}>{screen ? "Stop sharing" : "Share screen"}</button>
          <button style={{ background: "#b42318" }} onClick={endClass}>End class</button>
        </div>
      )}
      {needAudio && <button onClick={() => roomRef.current?.startAudio()}>Click to enable audio</button>}
      <div className="live">
        <div ref={stage} className="stage">
          {!host && <p className="muted" style={{ color: "#9aa4b2" }}>Waiting for the host's video...</p>}
        </div>
        <div className="card chat">
          <strong>Chat</strong>
          <div ref={log} className="log">
            {msgs.map((m) => <div key={m.id}><strong>{m.name}:</strong> {m.body}</div>)}
          </div>
          <form onSubmit={send} className="row" style={{ flexWrap: "nowrap" }}>
            <input style={{ marginBottom: 0 }} placeholder="Say something..." value={text} maxLength={500} onChange={(e) => setText(e.target.value)} />
            <button type="submit">Send</button>
          </form>
        </div>
      </div>
    </>
  );
}