import { motion } from "framer-motion";
import { Activity, ChevronDown, Crown, FileText, Users, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { cn } from "@bandcoin/ui/lib/cn";

import { nameOf, timeAgo } from "~/lib/ar/bounty";
import type { RouterOutputs } from "~/trpc/react";

type ActivityEvent = RouterOutputs["bounty"]["recent"][number];

const ACTIVITY = {
  join: { icon: Users, verb: "joined" },
  submit: { icon: FileText, verb: "sent a report to" },
  win: { icon: Crown, verb: "won" },
} as const;

const PANEL_W = 272;
const TAB_W = 36;
const TAB_LEN = 128;
const spring = { type: "spring", stiffness: 420, damping: 38, mass: 0.8 } as const;

/**
 * ── ActivityDrawer ─────────────────────────────────────────────────────────
 *
 * Who's been joining, reporting and winning, kept off the bounty list: a rotated tab stuck to the
 * right edge of the screen, half way down (like a site's "Feedback" tab), closed by default. Tapping
 * it slides a small panel out beside it, sticky to the same edge; the page stays usable around it
 * (no sheet, no scrim). The tab, the panel's close button or Escape put it away.
 *
 * Render it inside a `relative` box the size of the screen.
 */
export function ActivityDrawer({ events }: { events: ActivityEvent[] }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <motion.div
      initial={false}
      animate={{ x: open ? 0 : PANEL_W }}
      transition={spring}
      className="pointer-events-none absolute top-1/2 right-0 z-30 flex items-center"
      style={{ y: "-50%" }}
    >
      {/* The tab: a horizontal pill turned on its side, reading bottom to top. */}
      <div className="relative shrink-0" style={{ width: TAB_W, height: TAB_LEN }}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="bounty-activity"
          aria-label={open ? "Close recent activity" : "Open recent activity"}
          className="bg-ar-accent text-ar-accent-ink font-hud pointer-events-auto absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 -rotate-90 items-center justify-center gap-1.5 rounded-t-xl text-[10.5px] font-bold tracking-[0.16em] uppercase shadow-[0_-6px_18px_-8px_hsl(0_0%_0%/0.6)]"
          style={{ width: TAB_LEN, height: TAB_W }}
        >
          {open ? (
            <ChevronDown size={14} strokeWidth={2.6} />
          ) : (
            <Activity size={14} strokeWidth={2.6} />
          )}
          Activity
          {!open && events.length > 0 && (
            <span className="bg-ar-accent-ink text-ar-accent flex size-[17px] items-center justify-center rounded-full text-[9px] tracking-normal tabular-nums">
              {events.length > 9 ? "9+" : events.length}
            </span>
          )}
        </button>
      </div>

      <aside
        id="bounty-activity"
        aria-label="Recent activity"
        inert={!open}
        className={cn(
          "bg-ar-surface border-ar-line flex max-h-[min(420px,60vh)] flex-col overflow-hidden rounded-l-2xl border border-r-0 shadow-[-16px_0_32px_-16px_hsl(0_0%_0%/0.7)]",
          open && "pointer-events-auto",
        )}
        style={{ width: PANEL_W }}
      >
        <div className="border-ar-line flex items-center justify-between gap-3 border-b px-3.5 py-2.5">
          <h2 className="font-hud text-ar-text text-[12px] font-bold tracking-[0.14em] uppercase">
            Recent activity
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="text-ar-faint hover:text-ar-text flex size-7 shrink-0 items-center justify-center rounded-full"
          >
            <X size={14} strokeWidth={2.4} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]">
          {events.length === 0 ? (
            <p className="text-ar-faint px-4 py-8 text-center text-[12px]">
              Nothing yet. Joins, reports and wins show up here.
            </p>
          ) : (
            <ul className="divide-ar-line divide-y">
              {events.map((event) => (
                <ActivityRow key={event.id} event={event} onNavigate={() => setOpen(false)} />
              ))}
            </ul>
          )}
        </div>
      </aside>
    </motion.div>
  );
}

function ActivityRow({ event, onNavigate }: { event: ActivityEvent; onNavigate: () => void }) {
  const { icon: Icon, verb } = ACTIVITY[event.type];
  return (
    <li>
      <Link
        href={`/bounty/${event.bounty.id}`}
        onClick={onNavigate}
        className="flex items-center gap-3 px-3 py-2.5"
      >
        <span
          className={
            event.type === "win"
              ? "border-rarity-legendary/50 bg-rarity-legendary/15 text-rarity-legendary flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border"
              : "border-ar-line text-ar-dim flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border bg-white/[0.04]"
          }
        >
          <Icon size={13} strokeWidth={2.3} />
        </span>
        <span className="text-ar-dim min-w-0 flex-1 text-[12px] leading-snug">
          <b className="text-ar-text font-semibold">{nameOf(event.user)}</b> {verb}{" "}
          <span className="text-ar-text">{event.bounty.title}</span>
          <span className="font-hud text-ar-faint mt-0.5 block text-[10px] font-semibold">
            {timeAgo(event.at)}
          </span>
        </span>
      </Link>
    </li>
  );
}
