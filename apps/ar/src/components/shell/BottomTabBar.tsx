import { LayoutGrid, Map as MapIcon, Music2, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "~/lib/navigation";
import { useState } from "react";

import { CameraLauncher } from "~/components/camera/CameraLauncher";
import { PackRing } from "~/components/murals/PackRing";

import { cn } from "@bandcoin/ui/lib/cn";

type Tab = {
  href: string;
  label: string;
  icon: typeof MapIcon;
};

export const LEFT: Tab[] = [
  { href: "/map", label: "Map", icon: MapIcon },
  { href: "/collection", label: "Collection", icon: LayoutGrid },
];

// Profile is not a tab — it's the avatar in each screen's header
// (`ProfileButton`), which freed this slot. Bounty has it; Marketplace is the
// map's pill, under Events.
export const RIGHT: Tab[] = [
  { href: "/bounty", label: "Bounty", icon: Trophy },
  { href: "/artists", label: "Artists", icon: Music2 },
];

/**
 * ── BottomTabBar ───────────────────────────────────────────────────────────
 *
 * The same bar as the other Bandcoin apps (`PhoneTabBar` in `@bandcoin/ui`): flush with the bottom
 * and both sides, rounded on top only, brand yellow with dark ink in both themes (`tab-scope`), two
 * tabs, the raised AR key, two tabs, and an ink capsule that glides to the active tab. Only the AR key differs: here
 * it opens the camera launcher (AR · QR · Murals) instead of linking to this app, and carries the
 * mural pack's download ring.
 *
 * It sits inside the device frame (`absolute`, not `fixed`) and is shown at every width, since this
 * app is always drawn as a phone. Its height is `--ar-tabbar-space` (arcade.css).
 */
export function BottomTabBar() {
  const { pathname } = useRouter();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  // QR is a mode of the same camera screen, reached from the AR key.
  const arActive = isActive("/ar") || isActive("/scan");
  const [launcherOpen, setLauncherOpen] = useState(false);

  const all = [...LEFT, ...RIGHT];
  const slots = all.length + 1;
  const activeIndex = all.findIndex((t) => isActive(t.href));
  // Slot of the active tab: the AR key sits after the left tabs.
  const slot = activeIndex < 0 ? -1 : activeIndex < LEFT.length ? activeIndex : activeIndex + 1;

  const link = (t: Tab) => {
    const active = isActive(t.href);
    return (
      <Link
        key={t.href}
        href={t.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative z-10 flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[8.5px] font-bold uppercase transition-colors select-none",
          active ? "text-side" : "text-side-ink/75",
        )}
      >
        <t.icon className="size-5" strokeWidth={2.4} />
        <span className="w-full truncate text-center">{t.label}</span>
      </Link>
    );
  };

  return (
    <>
      <nav
        aria-label="Tabs"
        className="tab-scope bg-side text-side-ink absolute inset-x-0 bottom-0 z-40 rounded-t-[1.5rem] px-1.5 pt-1.5 shadow-[0_-10px_28px_-14px_hsl(0_0%_0%/0.55)]"
        style={{ paddingBottom: "max(0.375rem, var(--ar-safe-bottom))" }}
      >
        <div className="relative mx-auto flex max-w-md items-center">
          {slot >= 0 && (
            <span
              aria-hidden
              className="bg-side-ink absolute top-0 left-0 h-12 rounded-2xl transition-transform duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)]"
              style={{ width: `${100 / slots}%`, transform: `translateX(${slot * 100}%)` }}
            />
          )}
          {LEFT.map(link)}
          <ArKey active={arActive} onOpen={() => setLauncherOpen(true)} />
          {RIGHT.map(link)}
        </div>
      </nav>
      <CameraLauncher open={launcherOpen} onClose={() => setLauncherOpen(false)} />
    </>
  );
}

/**
 * The raised AR key, drawn like `ArTabButton` in `@bandcoin/ui` (an ink disc lifted out of the bar,
 * viewfinder corners on "AR", a spinning arc inside its rim, a hop and a ping every ~5.5s) but a
 * button that opens the camera launcher.
 */
function ArKey({ active, onOpen }: { active: boolean; onOpen: () => void }) {
  return (
    <div className="flex h-12 min-w-0 flex-1 items-center justify-center">
      <div className="relative size-[60px] shrink-0 -translate-y-4">
        <button
          type="button"
          onClick={onOpen}
          aria-label="Open camera"
          aria-haspopup="dialog"
          aria-current={active ? "page" : undefined}
          className="group relative block size-full select-none"
        >
          <span
            aria-hidden
            className="bc-tab-motion bg-side-ink/50 absolute inset-0 animate-[bc-ping_5.5s_ease-out_1.2s_infinite] rounded-full"
          />
          <span className="bc-tab-motion bg-side-ink text-side ring-side relative flex size-full animate-[bc-hop_5.5s_ease-in-out_1.2s_infinite] items-center justify-center rounded-full shadow-[0_10px_22px_-8px_hsl(0_0%_0%/0.65)] ring-4 transition-transform duration-200 group-active:scale-95">
            <span
              aria-hidden
              className="bc-tab-motion absolute inset-[3px] animate-[bc-spin_2.8s_linear_infinite] rounded-full [background:conic-gradient(from_0deg,transparent_0_62%,currentColor_100%)] [mask:radial-gradient(farthest-side,transparent_calc(100%-2.5px),#000_calc(100%-2px))]"
            />
            <span className="relative flex size-[30px] items-center justify-center">
              <svg aria-hidden viewBox="0 0 30 30" fill="none" className="absolute inset-0">
                {[
                  "M1 8V3.5A2.5 2.5 0 0 1 3.5 1H8",
                  "M22 1h4.5A2.5 2.5 0 0 1 29 3.5V8",
                  "M29 22v4.5a2.5 2.5 0 0 1-2.5 2.5H22",
                  "M8 29H3.5A2.5 2.5 0 0 1 1 26.5V22",
                ].map((d) => (
                  <path
                    key={d}
                    d={d}
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                ))}
              </svg>
              <span className="text-[15px] leading-none font-black tracking-tight">AR</span>
            </span>
          </span>
        </button>
        {/* Mural pack "charging" the camera while it downloads. A sibling, not a child: its %
            badge is its own button, and buttons can't nest. */}
        <PackRing />
      </div>
    </div>
  );
}
