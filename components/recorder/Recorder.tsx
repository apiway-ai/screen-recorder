"use client";

/**
 * Records the screen, the camera and the voice in the browser and uploads the result in parts.
 *
 * The camera bubble floats in a Picture-in-Picture window over everything, so it is in the video when the WHOLE
 * screen is shared (a window or a tab is captured without it — said on the screen). No canvas mixing: a canvas
 * freezes when the tab goes to the background, which is exactly when a screen recording is happening.
 */
import { useEffect, useRef, useState } from "react";

import { btn, btnGhost, card, input, label } from "@/apiway-kit/design-system";
import { duration, MAX_SECONDS, newId, PART_BYTES, pickMime, VIDEO_BITS } from "@/lib/recorder/media";

type Mode = "screen-camera" | "screen" | "camera";
type Phase = { at: "setup" } | { at: "countdown"; n: number } | { at: "recording"; started: number } | { at: "review"; blob: Blob; url: string; seconds: number } | { at: "uploading"; done: number } | { at: "saved"; link: string };

const MODES: { id: Mode; label: string }[] = [
  { id: "screen-camera", label: "Screen + camera" },
  { id: "screen", label: "Screen only" },
  { id: "camera", label: "Camera only" },
];

type PipWindow = Window & { document: Document };
type DocPip = { requestWindow(o: { width: number; height: number }): Promise<PipWindow> };

/** The camera in a small always-on-top window: a round one where the browser allows it (Chrome), a plain one elsewhere. */
async function floatCamera(cam: MediaStream): Promise<() => void> {
  const docPip = (window as unknown as { documentPictureInPicture?: DocPip }).documentPictureInPicture;
  if (docPip) {
    const win = await docPip.requestWindow({ width: 220, height: 220 });
    win.document.body.style.cssText = "margin:0;background:#000;overflow:hidden";
    const v = win.document.createElement("video");
    Object.assign(v, { srcObject: cam, autoplay: true, muted: true, playsInline: true });
    v.style.cssText = "width:100vmin;height:100vmin;object-fit:cover;border-radius:50%;display:block;margin:auto;transform:scaleX(-1)";
    win.document.body.append(v);
    return () => win.close();
  }
  const v = document.createElement("video");
  Object.assign(v, { srcObject: cam, muted: true, playsInline: true });
  await v.play();
  await v.requestPictureInPicture();
  return () => void document.exitPictureInPicture().catch(() => {});
}

/** One audio track out of the mic and the shared tab's sound: MediaRecorder records only the first audio track. */
function mixAudio(streams: MediaStream[]): { track: MediaStreamTrack | null; close: () => void } {
  const withAudio = streams.filter((s) => s.getAudioTracks().length);
  if (withAudio.length < 2) return { track: withAudio[0]?.getAudioTracks()[0] ?? null, close: () => {} };
  const ctx = new AudioContext();
  const out = ctx.createMediaStreamDestination();
  for (const s of withAudio) ctx.createMediaStreamSource(s).connect(out);
  return { track: out.stream.getAudioTracks()[0], close: () => void ctx.close() };
}

async function uploadInParts(blob: Blob, id: string, onProgress: (done: number) => void): Promise<void> {
  for (let part = 0, at = 0; at < blob.size; part++, at += PART_BYTES) {
    const body = blob.slice(at, at + PART_BYTES);
    for (let attempt = 1; ; attempt++) {
      const r = await fetch(`/record/upload?id=${id}&part=${part}`, { method: "POST", body }).catch(() => null);
      if (r?.ok) break;
      if (r?.status === 413) throw new Error("The recording is too big to keep.");
      if (attempt === 3) throw new Error("The upload stopped. Check the connection and press Save again.");
      await new Promise((res) => setTimeout(res, 1000 * attempt));
    }
    onProgress(Math.min(1, (at + body.size) / blob.size));
  }
}

export function Recorder() {
  const [mode, setMode] = useState<Mode>("screen-camera");
  const [mic, setMic] = useState(true);
  const [phase, setPhase] = useState<Phase>({ at: "setup" });
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [now, setNow] = useState(0);
  const [copied, setCopied] = useState(false);
  const live = useRef<{ recorder: MediaRecorder | null; streams: MediaStream[]; cleanup: (() => void)[] }>({ recorder: null, streams: [], cleanup: [] });
  const preview = useRef<HTMLVideoElement | null>(null);
  const phaseStart = useRef(0);

  const release = () => {
    live.current.streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    live.current.cleanup.forEach((f) => f());
    live.current = { recorder: null, streams: [], cleanup: [] };
  };
  useEffect(() => release, []);

  // The clock while recording, and the automatic stop at the limit.
  useEffect(() => {
    if (phase.at !== "recording") return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() - phase.started >= MAX_SECONDS * 1000) live.current.recorder?.stop();
    }, 250);
    return () => clearInterval(id);
  }, [phase]);

  async function start() {
    setError(null);
    try {
      const wantsScreen = mode !== "camera";
      const wantsCamera = mode !== "screen";
      const screen = wantsScreen ? await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true }) : null;
      const user = mic || wantsCamera ? await navigator.mediaDevices.getUserMedia({ audio: mic, video: wantsCamera ? { width: 1280, height: 720, facingMode: "user" } : false }) : null;
      live.current.streams = [screen, user].filter((s): s is MediaStream => !!s);
      if (screen && user?.getVideoTracks().length) live.current.cleanup.push(await floatCamera(new MediaStream(user.getVideoTracks())));
      if (user?.getVideoTracks().length && preview.current) preview.current.srcObject = new MediaStream(user.getVideoTracks());

      const audio = mixAudio(live.current.streams);
      live.current.cleanup.push(audio.close);
      const video = (screen ?? user)!.getVideoTracks()[0];
      const stream = new MediaStream([video, ...(audio.track ? [audio.track] : [])]);
      const mimeType = pickMime((m) => MediaRecorder.isTypeSupported(m));
      const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: VIDEO_BITS, audioBitsPerSecond: 96_000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        const started = phaseStart.current;
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || "video/webm" });
        release();
        setPhase({ at: "review", blob, url: URL.createObjectURL(blob), seconds: (Date.now() - started) / 1000 });
      };
      // The browser's own «Stop sharing» button ends the recording too.
      video.addEventListener("ended", () => recorder.state !== "inactive" && recorder.stop());
      live.current.recorder = recorder;

      for (const n of [3, 2, 1]) {
        setPhase({ at: "countdown", n });
        await new Promise((r) => setTimeout(r, 1000));
      }
      phaseStart.current = Date.now();
      recorder.start(1000);
      setPhase({ at: "recording", started: phaseStart.current });
    } catch (e) {
      release();
      setPhase({ at: "setup" });
      const name = (e as DOMException)?.name;
      setError(name === "NotAllowedError" ? "The browser was not allowed to record. Allow the screen, camera or microphone and try again." : "Recording could not start in this browser. Try Chrome, Edge or Safari on a computer.");
    }
  }

  async function save() {
    if (phase.at !== "review") return;
    const { blob, seconds } = phase;
    const id = newId();
    setError(null);
    setPhase({ at: "uploading", done: 0 });
    try {
      await uploadInParts(blob, id, (done) => setPhase({ at: "uploading", done }));
      const r = await fetch("/record/finish", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, title, mime: blob.type, durationSec: seconds }) });
      if (!r.ok) throw new Error("The recording could not be saved. Press Save again.");
      setPhase({ at: "saved", link: `${location.origin}${(await r.json()).link}` });
    } catch (e) {
      setError((e as Error).message);
      setPhase({ at: "review", blob, url: URL.createObjectURL(blob), seconds });
    }
  }

  if (phase.at === "saved")
    return (
      <div className={card + " max-w-xl"}>
        <p className="mb-3 text-[16px] font-medium text-app-foreground">Saved. Share this link:</p>
        <div className="flex gap-2">
          <input className={input} readOnly value={phase.link} onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className={btn} onClick={() => navigator.clipboard.writeText(phase.link).then(() => setCopied(true))}>
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
        <div className="mt-4 flex gap-2">
          <a className={btnGhost} href={phase.link} target="_blank" rel="noreferrer">Open</a>
          <a className={btnGhost} href="/">My recordings</a>
        </div>
      </div>
    );

  if (phase.at === "review" || phase.at === "uploading")
    return (
      <div className={card + " max-w-3xl"}>
        {phase.at === "review" ? <video src={phase.url} controls playsInline className="mb-4 w-full rounded-app-lg bg-black" /> : null}
        <span className={label}>Title</span>
        <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. How to send an invoice" disabled={phase.at === "uploading"} />
        {error ? <p className="mt-3 text-[13px] text-app-danger-ink">{error}</p> : null}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className={btn} onClick={save} disabled={phase.at === "uploading"}>
            {phase.at === "uploading" ? `Saving… ${Math.round(phase.done * 100)}%` : "Save and get a link"}
          </button>
          {phase.at === "review" ? (
            <button type="button" className={btnGhost} onClick={() => { setTitle(""); setPhase({ at: "setup" }); }}>
              Record again
            </button>
          ) : null}
        </div>
      </div>
    );

  const recording = phase.at === "recording";
  return (
    <div className={card + " max-w-xl"}>
      {phase.at === "countdown" ? (
        <p className="py-10 text-center text-6xl font-semibold tabular-nums text-app-foreground" aria-live="polite">{phase.n}</p>
      ) : recording ? (
        <div className="flex flex-col items-center gap-4 py-6">
          <p className="flex items-center gap-2 text-2xl font-medium tabular-nums text-app-foreground">
            <span className="size-3 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
            {duration((now - phase.started) / 1000)} / {duration(MAX_SECONDS)}
          </p>
          <button type="button" className={btn} onClick={() => live.current.recorder?.stop()}>Stop</button>
        </div>
      ) : (
        <>
          <span className={label}>What to record</span>
          <div className="mb-4 flex flex-wrap gap-2">
            {MODES.map((m) => (
              <button key={m.id} type="button" onClick={() => setMode(m.id)} className={btnGhost + (mode === m.id ? " border-app-foreground" : "")} aria-pressed={mode === m.id}>
                {m.label}
              </button>
            ))}
          </div>
          <label className="mb-4 flex items-center gap-2 text-[14px] text-app-foreground">
            <input type="checkbox" checked={mic} onChange={(e) => setMic(e.target.checked)} /> Microphone
          </label>
          {mode === "screen-camera" ? <p className="mb-4 text-[13px] text-app-ink-muted">Your camera floats in a small window. Share your entire screen to have it in the video.</p> : null}
          {error ? <p className="mb-3 text-[13px] text-app-danger-ink">{error}</p> : null}
          <button type="button" className={btn} onClick={start}>Start recording</button>
          <p className="mt-3 text-[12px] text-app-ink-muted">Up to {MAX_SECONDS / 60} minutes.</p>
        </>
      )}
      <video ref={preview} autoPlay muted playsInline className={mode === "camera" && (recording || phase.at === "countdown") ? "mt-4 w-full -scale-x-100 rounded-app-lg" : "hidden"} />
    </div>
  );
}
