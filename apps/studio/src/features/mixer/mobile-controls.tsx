"use client";

import {
  Check,
  Copy,
  Download,
  Loader2,
  Magnet,
  Minus,
  Pause,
  Play,
  Plus,
  Redo2,
  Repeat,
  Scissors,
  SlidersHorizontal,
  Square,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { type ReactNode, useState } from "react";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@bandcoin/ui/components/drawer";
import { cn } from "@bandcoin/ui/lib/cn";

import { EqBands } from "./eq-popover";
import { clock, isFlat, type MixTrack } from "./mix";
import type { Mixer } from "./use-mixer";

/**
 * The mixer's controls on a phone. The desktop transport packs about twenty
 * controls into one bar; here the bar holds what you reach for while editing,
 * in two rows of finger-sized buttons:
 *
 *   - the edit row changes with what you're doing: with a clip selected it is
 *     that clip's tools (split, duplicate, delete, done); otherwise undo,
 *     redo, split at the playhead and zoom;
 *   - the play row: the time, a big play button, stop, loop, and "Mix", which
 *     opens a drawer with the rest (snap, tempo, master volume, the mix's EQ
 *     and Export WAV).
 */
export function MobileTransport({ mixer }: { mixer: Mixer }) {
  const [mixOpen, setMixOpen] = useState(false);
  const empty = mixer.length === 0;
  const clip = mixer.selected;
  return (
    <div className="studio-prompt bg-surface/95 grid gap-1 rounded-[1.4rem] border-2 p-1.5 shadow-[0_10px_40px_-20px_rgb(0_0_0/0.5)]">
      <div className="flex items-center justify-between gap-0.5" role="toolbar" aria-label="Edit">
        {clip ? (
          <>
            <Action label="Split" disabled={!mixer.canSplit} onClick={mixer.split}>
              <Scissors />
            </Action>
            <Action label="Duplicate" onClick={mixer.duplicate}>
              <Copy />
            </Action>
            <Action label="Delete" tone="danger" onClick={mixer.deleteClip}>
              <Trash2 />
            </Action>
            <Action label="Done" tone="primary" onClick={() => mixer.select(null)}>
              <Check />
            </Action>
          </>
        ) : (
          <>
            <Action label="Undo" disabled={!mixer.canUndo} onClick={mixer.undo}>
              <Undo2 />
            </Action>
            <Action label="Redo" disabled={!mixer.canRedo} onClick={mixer.redo}>
              <Redo2 />
            </Action>
            <Action label="Split" disabled={!mixer.canSplit} onClick={mixer.split}>
              <Scissors />
            </Action>
            <Action
              label="Zoom out"
              disabled={mixer.zoom <= 0.25}
              onClick={() => mixer.setZoom(Math.max(0.25, mixer.zoom / 1.5))}
            >
              <ZoomOut />
            </Action>
            <Action
              label="Zoom in"
              disabled={mixer.zoom >= 6}
              onClick={() => mixer.setZoom(Math.min(6, mixer.zoom * 1.5))}
            >
              <ZoomIn />
            </Action>
          </>
        )}
      </div>

      <div className="bg-surface-2/70 flex items-center gap-1 rounded-[1.1rem] p-1">
        <p className="min-w-0 flex-1 px-2 font-mono text-sm leading-tight tabular-nums">
          {clock(mixer.time)}
          <span className="text-fg-faint block text-[11px]">of {clock(mixer.length)}</span>
        </p>
        <Round label="Stop" disabled={empty} onClick={mixer.stop}>
          <Square />
        </Round>
        <button
          type="button"
          aria-label={mixer.playing ? "Pause" : "Play"}
          disabled={empty}
          onClick={mixer.playing ? mixer.pause : mixer.play}
          className="bg-primary text-primary-foreground grid size-14 shrink-0 place-items-center rounded-full transition-transform active:scale-95 disabled:opacity-40"
        >
          {mixer.playing ? (
            <Pause className="size-6 fill-current" />
          ) : (
            <Play className="ml-0.5 size-6 fill-current" />
          )}
        </button>
        <Round label="Loop" on={mixer.loop} onClick={() => mixer.setLoop(!mixer.loop)}>
          <Repeat />
        </Round>
        <span className="flex flex-1 justify-end">
          <Round label="Mix settings and export" onClick={() => setMixOpen(true)}>
            <SlidersHorizontal />
          </Round>
        </span>
      </div>

      <MixDrawer mixer={mixer} open={mixOpen} onOpenChange={setMixOpen} />
    </div>
  );
}

/** Everything about the whole mix, plus Export WAV. */
function MixDrawer({
  mixer,
  open,
  onOpenChange,
}: {
  mixer: Mixer;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { bpm, snap, masterVolume, masterEq } = mixer.project;
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle>The mix</DrawerTitle>
          <DrawerDescription>Tempo, volume and EQ for every track, and export.</DrawerDescription>
        </DrawerHeader>
        <div className="grid gap-5 overflow-y-auto px-4 pb-6">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={snap}
              onClick={() => mixer.setSnap(!snap)}
              className={cn(
                "flex h-14 items-center justify-center gap-2 rounded-2xl border-2 text-sm font-bold",
                snap && "border-primary bg-primary-soft text-primary-text",
              )}
            >
              <Magnet className="size-4" /> {snap ? "Snap on" : "Snap off"}
            </button>
            <div className="flex h-14 items-center justify-between rounded-2xl border-2 px-1">
              <Round label="Slower" disabled={bpm <= 40} onClick={() => mixer.setBpm(bpm - 1)}>
                <Minus />
              </Round>
              <span className="text-center leading-tight">
                <span className="block text-base font-bold tabular-nums">{bpm}</span>
                <span className="text-fg-faint text-[10px] font-semibold">BPM</span>
              </span>
              <Round label="Faster" disabled={bpm >= 240} onClick={() => mixer.setBpm(bpm + 1)}>
                <Plus />
              </Round>
            </div>
          </div>

          <Slider
            label="Master volume"
            value={masterVolume}
            min={0}
            max={1.5}
            step={0.01}
            shown={`${Math.round(masterVolume * 100)}%`}
            onChange={mixer.setMasterVolume}
          />

          <div className="grid gap-3">
            <EqBands name="Mix" eq={masterEq} onChange={mixer.setMasterEq} large />
          </div>

          <button
            type="button"
            disabled={mixer.length === 0 || mixer.exporting}
            onClick={mixer.exportWav}
            className="bg-fg text-bg flex h-13 items-center justify-center gap-2 rounded-full text-base font-bold disabled:opacity-40"
          >
            {mixer.exporting ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <Download className="size-5" />
            )}
            {mixer.exporting ? "Exporting…" : "Export WAV"}
          </button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/**
 * One track's controls on a phone, opened by tapping its name: rename, mute,
 * solo, volume, pan, EQ and remove, each big enough for a thumb.
 */
export function TrackDrawer({
  mixer,
  track,
  onOpenChange,
}: {
  mixer: Mixer;
  track: MixTrack | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Drawer open={track !== null} onOpenChange={onOpenChange}>
      <DrawerContent>
        {track && (
          <>
            <DrawerHeader className="flex-row items-center gap-3 text-left">
              <span
                aria-hidden
                className="size-4 shrink-0 rounded-full"
                style={{ background: track.color }}
              />
              <DrawerTitle className="sr-only">{track.name}</DrawerTitle>
              <DrawerDescription className="sr-only">This track&apos;s controls.</DrawerDescription>
              <input
                aria-label="Track name"
                value={track.name}
                maxLength={80}
                onChange={(event) =>
                  mixer.updateTrack(track.id, { name: event.target.value }, "name")
                }
                className="bg-surface-2 focus:ring-primary h-11 min-w-0 flex-1 rounded-xl px-3 text-base font-bold outline-none focus:ring-2"
              />
            </DrawerHeader>
            <div className="grid gap-5 overflow-y-auto px-4 pb-6">
              <div className="grid grid-cols-2 gap-2">
                <BigToggle
                  label="Mute"
                  on={track.muted}
                  onClick={() => mixer.updateTrack(track.id, { muted: !track.muted })}
                />
                <BigToggle
                  label="Solo"
                  on={track.soloed}
                  onClick={() => mixer.updateTrack(track.id, { soloed: !track.soloed })}
                />
              </div>
              <Slider
                label="Volume"
                value={track.volume}
                min={0}
                max={1.5}
                step={0.01}
                shown={`${Math.round(track.volume * 100)}%`}
                onChange={(volume) => mixer.updateTrack(track.id, { volume }, "volume")}
              />
              <Slider
                label="Pan"
                value={track.pan}
                min={-1}
                max={1}
                step={0.05}
                shown={
                  track.pan === 0
                    ? "Centre"
                    : `${Math.round(Math.abs(track.pan) * 100)}% ${track.pan < 0 ? "left" : "right"}`
                }
                onChange={(pan) => mixer.updateTrack(track.id, { pan }, "pan")}
                reset={track.pan === 0 ? undefined : () => mixer.updateTrack(track.id, { pan: 0 })}
              />
              <div className="grid gap-3">
                <EqBands
                  name={track.name}
                  eq={track.eq}
                  onChange={(eq) => mixer.setTrackEq(track.id, eq)}
                  large
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  mixer.removeTrack(track.id);
                  onOpenChange(false);
                }}
                className="text-danger hover:bg-danger-soft flex h-12 items-center justify-center gap-2 rounded-full border-2 text-sm font-bold"
              >
                <Trash2 className="size-4" /> Remove the track
              </button>
              <p className="text-fg-faint -mt-3 text-center text-xs">You can undo this.</p>
            </div>
          </>
        )}
      </DrawerContent>
    </Drawer>
  );
}

/** What a track's row shows on a phone: M, S and EQ marks while they're on. */
export function trackMarks(track: MixTrack) {
  return [track.muted && "M", track.soloed && "S", !isFlat(track.eq) && "EQ"].filter(
    Boolean,
  ) as string[];
}

/** An edit-row button: icon over a word, so every tool says what it does. */
function Action({
  label,
  disabled,
  tone,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  tone?: "danger" | "primary";
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid h-12 min-w-0 flex-1 place-items-center content-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors active:scale-95 disabled:opacity-35 [&_svg]:size-5",
        tone === "danger"
          ? "text-danger"
          : tone === "primary"
            ? "text-primary-text"
            : "text-fg-muted active:bg-surface-2",
      )}
    >
      {children}
      {label}
    </button>
  );
}

/** A round icon button, 44 px: the smallest comfortable tap. */
function Round({
  label,
  on,
  disabled,
  onClick,
  children,
}: {
  label: string;
  on?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full transition-colors disabled:opacity-35 [&_svg]:size-5",
        on ? "bg-primary-soft text-primary-text" : "text-fg-muted active:bg-surface-2",
      )}
    >
      {children}
    </button>
  );
}

function BigToggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "h-14 rounded-2xl border-2 text-base font-black",
        on ? "bg-primary text-primary-foreground border-transparent" : "text-fg-muted",
      )}
    >
      {label}
    </button>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  shown,
  onChange,
  reset,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  shown: string;
  onChange: (value: number) => void;
  /** Shows a "Centre" button that puts it back */
  reset?: () => void;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="text-fg-muted flex items-center gap-2 tabular-nums">
          {shown}
          {reset && (
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                reset();
              }}
              className="text-primary-text text-xs font-semibold"
            >
              Centre
            </button>
          )}
        </span>
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="accent-primary h-8 w-full"
      />
    </label>
  );
}
