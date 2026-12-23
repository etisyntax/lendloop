import type { CSSProperties, ReactNode } from "react";

export type StampTone = "ok" | "wait" | "alert" | "done" | "off";

const TONES: Record<StampTone, string> = {
  ok: "border-ok text-ok",
  wait: "border-wait text-wait",
  alert: "border-alert text-alert",
  done: "border-indigo text-indigo",
  off: "border-faint text-faint",
};

export default function Stamp({
  children,
  tone,
  tilt = 0,
  land = false,
}: {
  children: ReactNode;
  tone: StampTone;
  tilt?: number; // degrees, e.g. -3
  land?: boolean; // play the "thunk" animation
}) {
  // --tilt lets the animation keep the same angle it lands at
  const style = { "--tilt": `${tilt}deg`, transform: `rotate(${tilt}deg)` } as CSSProperties;
  return (
    <span
      style={style}
      className={`inline-block flex-none rounded-[3px] border-[1.5px] px-2 py-[3px] font-mono text-[11px] font-semibold tracking-[0.08em] ${TONES[tone]} ${land ? "stamp-land" : ""}`}
    >
      {children}
    </span>
  );
}