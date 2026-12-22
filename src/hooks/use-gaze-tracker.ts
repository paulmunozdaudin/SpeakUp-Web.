"use client";

import { logPermission } from "@/lib/analytics";
import { useEffect, useRef, useState } from "react";

/**
 * Where the speaker is looking, from the front camera, worked out on the
 * device itself (MediaPipe Face Landmarker, run in the page) — no video is
 * recorded or sent anywhere. "Looking" means facing the phone with the
 * eyes on it: on a phone, eye contact with an audience is eye contact with
 * the camera, and the hologram sits right under it.
 *
 * The model and its WASM runtime are served from /mediapipe (public/), so
 * nothing loads from a third-party server.
 */

export interface GazeSample {
  /** A face is in view. */
  face: boolean;
  /** Facing the phone with the eyes on it. */
  looking: boolean;
  /** Face position in the picture, -1 (left) to 1 (right), mirrored like a
   *  selfie; the hologram turns towards it. */
  x: number;
  y: number;
}

export type GazeStatus = "loading" | "ready" | "denied" | "unavailable";

/** Thresholds for "looking": head turned less than ~22°, and the eyes not
 *  clearly looking away (MediaPipe blendshape scores, 0–1). */
const MAX_HEAD_TURN = 0.38;
const MAX_EYES_AWAY = 0.55;
/** Looking down at the screen just below the camera still reads as eye
 *  contact; only a clear look down (notes, the floor) doesn't. */
const MAX_EYES_DOWN = 0.62;
const FRAME_MS = 90;

const EMPTY: GazeSample = { face: false, looking: false, x: 0, y: 0 };

type Landmarker = {
  detectForVideo: (video: HTMLVideoElement, time: number) => {
    faceLandmarks: { x: number; y: number }[][];
    faceBlendshapes?: { categories: { categoryName: string; score: number }[] }[];
    facialTransformationMatrixes?: { data: number[] }[];
  };
  close: () => void;
};

function readSample(result: ReturnType<Landmarker["detectForVideo"]>): GazeSample {
  const landmarks = result.faceLandmarks[0];
  if (!landmarks) return EMPTY;
  const nose = landmarks[1];
  const x = -(nose.x * 2 - 1); // mirrored, like the selfie preview
  const y = nose.y * 2 - 1;

  // Head rotation from the transformation matrix (column-major 4×4).
  const m = result.facialTransformationMatrixes?.[0]?.data;
  const yaw = m ? Math.asin(Math.max(-1, Math.min(1, m[8]))) : 0;
  const pitch = m ? Math.asin(Math.max(-1, Math.min(1, -m[9]))) : 0;

  const scores = new Map(result.faceBlendshapes?.[0]?.categories.map((c) => [c.categoryName, c.score]) ?? []);
  const s = (name: string) => scores.get(name) ?? 0;
  const eyesAway = Math.max(
    (s("eyeLookOutLeft") + s("eyeLookInRight")) / 2,
    (s("eyeLookInLeft") + s("eyeLookOutRight")) / 2,
    (s("eyeLookUpLeft") + s("eyeLookUpRight")) / 2,
  );
  const eyesDown = (s("eyeLookDownLeft") + s("eyeLookDownRight")) / 2;
  const eyesClosed = (s("eyeBlinkLeft") + s("eyeBlinkRight")) / 2 > 0.75;

  const looking =
    Math.abs(yaw) < MAX_HEAD_TURN &&
    Math.abs(pitch) < MAX_HEAD_TURN &&
    eyesAway < MAX_EYES_AWAY &&
    eyesDown < MAX_EYES_DOWN &&
    !eyesClosed;
  return { face: true, looking, x, y };
}

/** Tracks the speaker's gaze while `enabled`. `sample` updates ~11 times a
 *  second; `getSample` reads the latest one without a re-render. */
export function useGazeTracker(enabled: boolean) {
  const [status, setStatus] = useState<GazeStatus>("loading");
  const [sample, setSample] = useState<GazeSample>(EMPTY);
  const latest = useRef<GazeSample>(EMPTY);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let landmarker: Landmarker | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    // In the page (but invisible): browsers may not decode frames of a
    // video that isn't in the document.
    Object.assign(video.style, {
      position: "fixed",
      width: "2px",
      height: "2px",
      opacity: "0",
      pointerEvents: "none",
      left: "0",
      top: "0",
    });
    document.body.appendChild(video);

    async function run() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 360 } },
          audio: false,
        });
        logPermission("camera", true);
      } catch (e) {
        if (e instanceof DOMException && e.name === "NotAllowedError") logPermission("camera", false);
        if (!cancelled) setStatus(e instanceof DOMException && e.name === "NotAllowedError" ? "denied" : "unavailable");
        return;
      }
      if (cancelled) return;
      video.srcObject = stream;
      await video.play().catch(() => {});

      try {
        const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
        const files = await FilesetResolver.forVisionTasks("/mediapipe");
        const create = (delegate: "GPU" | "CPU") =>
          FaceLandmarker.createFromOptions(files, {
            baseOptions: { modelAssetPath: "/mediapipe/face_landmarker.task", delegate },
            runningMode: "VIDEO",
            numFaces: 1,
            outputFaceBlendshapes: true,
            outputFacialTransformationMatrixes: true,
          });
        // The GPU is much faster; the CPU where WebGL isn't available.
        landmarker = (await create("GPU").catch(() => create("CPU"))) as unknown as Landmarker;
      } catch {
        if (!cancelled) setStatus("unavailable");
        return;
      }
      if (cancelled) return;
      setStatus("ready");

      const tick = () => {
        if (cancelled || !landmarker) return;
        if (video.readyState >= 2) {
          try {
            const next = readSample(landmarker.detectForVideo(video, performance.now()));
            latest.current = next;
            setSample(next);
          } catch {
            // A dropped frame: try the next one.
          }
        }
        timer = setTimeout(tick, FRAME_MS);
      };
      tick();
    }
    void run();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      landmarker?.close();
      stream?.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
      video.remove();
    };
  }, [enabled]);

  return { status, sample, getSample: () => latest.current };
}
