import Hls from "hls.js";
import { useEffect, useRef, useState } from "react";
import { api } from "../api";

interface Props {
  lessonId: string;
  onProgress: (positionSec: number) => void;
  onEnded: (durationSec: number) => void;
}

export default function Player({ lessonId, onProgress, onEnded }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let hls: Hls | null = null;
    let timer = 0;
    let cancelled = false;
    setErr("");

    (async () => {
      try {
        const pb = await api("GET", `/lessons/${lessonId}/playback`);
        if (cancelled) return;
        const v = ref.current!;
        if (Hls.isSupported()) {
          hls = new Hls({
            // Rendition playlists and segments need the same signed query string as the manifest
            xhrSetup: (xhr, url) => {
              if (!url.includes("Signature=")) {
                xhr.open("GET", url + (url.includes("?") ? "&" : "?") + pb.query, true);
              }
            },
          });
          hls.loadSource(pb.manifestUrl);
          hls.attachMedia(v);
        } else {
          v.src = pb.manifestUrl; // Safari: native HLS (signed manifest only)
        }
        v.addEventListener(
          "loadedmetadata",
          () => { if (pb.lastPositionSec > 5) v.currentTime = pb.lastPositionSec; },
          { once: true }
        );
        timer = window.setInterval(() => {
          if (!v.paused) onProgress(Math.floor(v.currentTime));
        }, 10000);
      } catch (e: any) {
        setErr(e.message);
      }
    })();

    return () => {
      cancelled = true;
      hls?.destroy();
      clearInterval(timer);
    };
  }, [lessonId]);

  if (err) return <div className="card error">{err}</div>;
  return <video ref={ref} controls onEnded={(e) => onEnded(Math.floor((e.target as HTMLVideoElement).duration))} />;
}