"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/lang";
import { Flashlight, Keyboard, LoaderCircle } from "lucide-react";
import { Dialog } from "./client-ui";
import { Button, Input } from "./ui";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

const FORMATS = ["code_128", "qr_code", "code_39", "ean_13", "data_matrix"];

async function makeDetector(): Promise<Detector> {
  const Native = (globalThis as unknown as { BarcodeDetector?: { new (o: object): Detector; getSupportedFormats(): Promise<string[]> } })
    .BarcodeDetector;
  if (Native) {
    try {
      const supported = await Native.getSupportedFormats();
      if (supported.includes("code_128")) return new Native({ formats: FORMATS.filter((f) => supported.includes(f)) });
    } catch {
      /* use the ponyfill */
    }
  }
  const { BarcodeDetector, ZXING_WASM_VERSION, prepareZXingModule } = await import("barcode-detector/ponyfill");
  // Load the scanner engine from this app, not from a public CDN (see public/vendor).
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) =>
        path.endsWith(".wasm") ? `/vendor/zxing_reader-${ZXING_WASM_VERSION}.wasm` : prefix + path,
    },
  });
  return new BarcodeDetector({ formats: FORMATS as never[] }) as unknown as Detector;
}

/**
 * Camera barcode / QR scanner. Calls onDetect with the decoded text (the tag number).
 * A Bluetooth/USB scanner works without this: it types into any focused search box.
 */
export function ScannerDialog({
  open,
  onClose,
  onDetect,
  title,
}: {
  open: boolean;
  onClose: () => void;
  onDetect: (text: string) => void;
  title?: string;
}) {
  const t = useT();
  // Dialog renders its children only while open, so the camera starts fresh each time
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title ?? t("Scan tag", "टैग स्कैन करें")}
      subtitle={t("Hold the tag’s barcode or QR in front of the camera", "टैग का बारकोड या QR कैमरे के सामने रखें")}
      size="md"
    >
      <ScannerBody onDetect={onDetect} />
    </Dialog>
  );
}

function ScannerBody({ onDetect }: { onDetect: (text: string) => void }) {
  const t = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");
  const [torch, setTorch] = useState<null | boolean>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error(t("This browser has no camera access.", "इस ब्राउज़र में कैमरा उपलब्ध नहीं है।"));
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        const track = stream.getVideoTracks()[0];
        trackRef.current = track;
        const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
        setTorch(caps.torch ? false : null);

        const detector = await makeDetector();
        if (stopped) return;
        setStatus("scanning");
        const tick = async () => {
          if (stopped) return;
          try {
            if (video.readyState >= 2) {
              const codes = await detector.detect(video);
              const text = codes[0]?.rawValue?.trim();
              if (text) {
                stopped = true;
                navigator.vibrate?.(60);
                onDetect(text);
                return;
              }
            }
          } catch {
            /* frame not ready */
          }
          timer = setTimeout(tick, 180);
        };
        tick();
      } catch (e) {
        setStatus("error");
        setError(
          e instanceof DOMException && e.name === "NotAllowedError"
            ? t("Camera permission denied. Allow camera access in the browser settings.", "कैमरा की अनुमति नहीं मिली। ब्राउज़र सेटिंग में कैमरा अनुमति दें।")
            : e instanceof Error
              ? e.message
              : t("The camera did not start.", "कैमरा शुरू नहीं हुआ।"),
        );
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      trackRef.current = null;
    };
  }, [onDetect, t]);

  async function toggleTorch() {
    const t = trackRef.current;
    if (!t || torch === null) return;
    try {
      await t.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
      setTorch(!torch);
    } catch {
      setTorch(null);
    }
  }

  return (
    <>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-ink">
        <video ref={videoRef} playsInline muted className="size-full object-cover" />
        {status === "scanning" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-[38%] w-[78%] rounded-2xl border-2 border-white/85 shadow-[0_0_0_9999px_rgb(0_0_0/0.35)]">
              <div className="absolute inset-x-3 top-1/2 h-0.5 animate-pulse bg-brand-100" />
            </div>
          </div>
        )}
        {status === "starting" && (
          <div className="absolute inset-0 flex items-center justify-center text-white/80">
            <LoaderCircle className="size-7 animate-spin" />
          </div>
        )}
        {status === "error" && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-[14px] text-white/90">{error}</div>
        )}
        {torch !== null && (
          <button
            type="button"
            onClick={toggleTorch}
            className="absolute right-3 bottom-3 rounded-full bg-white/90 p-2.5 text-ink shadow"
            aria-label={t("Torch", "टॉर्च")}
          >
            <Flashlight className={torch ? "size-5 text-brand" : "size-5"} />
          </button>
        )}
      </div>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (manual.trim()) onDetect(manual.trim().toUpperCase());
        }}
      >
        <div className="relative flex-1">
          <Keyboard className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <Input value={manual} onChange={(e) => setManual(e.target.value)} placeholder={t("or type the tag number", "या टैग नंबर लिखें")} className="num pl-10 uppercase" />
        </div>
        <Button type="submit" variant="secondary" disabled={!manual.trim()}>
          {t("Find", "ढूँढें")}
        </Button>
      </form>
    </>
  );
}
