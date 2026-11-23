"use client";

import { ArrowRight, Coins, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";

import { cn } from "@bandcoin/ui/lib/cn";
import { TallText } from "@bandcoin/ui/patterns/tall-text";
import { useConnectWalletDialogStore } from "@bandcoin/wallet";

import { timeAgo } from "~/lib/format";
import { api } from "~/trpc/react";

import { buildInput, Composer, type Settings } from "../create/composer";
import type { Run } from "../create/result";
import { IdeaList, TOOL_COPY } from "../create/tool-page";
import { type RunType, TOOL_PAGES } from "../shell/nav";

const CHIPS: RunType[] = ["IMAGE", "VIDEO", "MUSIC", "TEXT", "SOCIAL", "SEO"];

/** Music has no tool page of its own here (the home box hands off to /music), so its ideas live here. */
const MUSIC_IDEAS = [
  "Lo-fi hip hop for late-night study, dusty drums, warm Rhodes, 85 bpm",
  "Upbeat indie pop with jangly guitars and handclaps, summer road trip",
  "Dark cinematic synthwave, pulsing bass, slow build to a big drop",
];

/**
 * Studio's front page, as on the old Bandcoin AI home and in Gemini: LET'S
 * CREATE, one prompt box with the tools as chips, then your latest creations.
 * Sending starts the run and opens its tool, where it appears in the thread.
 */
export function HomeView() {
  const router = useRouter();
  const { status } = useSession();
  const signedIn = status === "authenticated";
  const openSignIn = useConnectWalletDialogStore((state) => state.setIsOpen);
  const [tool, setTool] = useState<RunType>("IMAGE");
  const [prompt, setPrompt] = useState("");
  const [settings, setSettings] = useState<Settings>({});
  const balance = api.coins.balance.useQuery(undefined, { enabled: signedIn });
  const recent = api.generate.library.useQuery({}, { enabled: signedIn });
  const hasRecent = signedIn && (recent.data?.items.length ?? 0) > 0;
  const start = api.generate.start.useMutation({
    onSuccess: () => router.push(TOOL_PAGES[tool].href),
  });

  const chips = (
    <div
      role="tablist"
      aria-label="What to make"
      className="-mx-4 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0"
    >
      {CHIPS.map((entry) => {
        const page = TOOL_PAGES[entry];
        return (
          <button
            key={entry}
            type="button"
            role="tab"
            aria-selected={tool === entry}
            onClick={() => {
              setTool(entry);
              setSettings({});
            }}
            className={cn(
              "flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors",
              tool === entry
                ? "bg-primary text-primary-foreground"
                : "bg-surface-2 text-fg-muted hover:text-fg",
            )}
          >
            <page.icon className="size-4" /> {page.label}
          </button>
        );
      })}
    </div>
  );

  // The same frame as every tool page: what you've made scrolls above, and the
  // prompt box stays at the bottom, so it doesn't jump when Generate opens the tool.
  return (
    <div className="flex h-[calc(100dvh-8.5rem)] flex-col sm:h-dvh">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div
          className={cn(
            "mx-auto grid w-full max-w-[var(--page-max,96rem)] px-4 pb-6 sm:px-8",
            hasRecent ? "gap-6 pt-6 lg:gap-8 lg:pt-8" : "gap-10 pt-8 lg:pt-12",
          )}
        >
          <section
            className={cn(
              "grid justify-items-center text-center",
              hasRecent ? "gap-3 sm:gap-4" : "gap-5",
            )}
          >
            <p className="marker text-primary-text -rotate-2 text-xl">*make it with AI*</p>
            <TallText
              center
              className={cn(
                "pb-[0.12em]",
                hasRecent
                  ? "text-5xl min-[400px]:text-6xl sm:text-7xl"
                  : "text-6xl min-[400px]:text-7xl sm:text-8xl",
              )}
            >
              Let&apos;s create
            </TallText>
            <p className={cn("text-fg-muted max-w-lg", hasRecent && "max-sm:hidden")}>
              Images, video, music and words for your releases, with Google and OpenAI. Every run
              shows its price first, in coins: one coin is one cent.
            </p>
            {signedIn && balance.data && (
              <Link
                href="/coins"
                className="text-fg-muted hover:text-fg flex items-center gap-1.5 text-sm font-semibold"
              >
                <Coins className="text-primary-text size-4" />
                {balance.data.coins.toLocaleString("en-US")} coins · top up
              </Link>
            )}
          </section>

          {/* Nothing made yet: the same starting ideas an empty tool page shows. */}
          {!hasRecent && !recent.isLoading && (
            <div className="mx-auto w-full max-w-3xl">
              <IdeaList
                ideas={tool === "MUSIC" ? MUSIC_IDEAS : TOOL_COPY[tool].ideas}
                onPick={setPrompt}
              />
            </div>
          )}

          {hasRecent && <RecentStrip runs={recent.data!.items.slice(0, 10)} />}
        </div>
      </div>

      <div className="shrink-0 px-4 pt-2 pb-4 sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          {start.error && (
            <p role="alert" className="text-danger mb-2 px-2 text-sm">
              {start.error.message}{" "}
              {/needs \d+ coins/.test(start.error.message) && (
                <Link href="/coins" className="font-semibold underline">
                  Top up
                </Link>
              )}
            </p>
          )}
          {tool === "MUSIC" ? (
            <div className="grid gap-2">
              {chips}
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  router.push(`/music?prompt=${encodeURIComponent(prompt)}`);
                }}
                className="studio-prompt bg-surface/95 grid gap-2 rounded-[1.6rem] border-2 p-3 shadow-[0_10px_40px_-20px_rgb(0_0_0/0.5)]"
              >
                <textarea
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  rows={2}
                  aria-label="Prompt"
                  placeholder="Describe the music: the genre, mood, instruments and tempo…"
                  className="placeholder:text-fg-faint min-h-14 w-full resize-none bg-transparent px-2 pt-1 text-[15px] outline-none"
                />
                <button
                  type="submit"
                  className="bg-primary text-primary-foreground flex h-10 items-center gap-2 justify-self-end rounded-full px-4 text-sm font-bold"
                >
                  Continue in Music <ArrowRight className="size-4" />
                </button>
              </form>
            </div>
          ) : (
            <Composer
              tool={tool}
              prompt={prompt}
              onPrompt={setPrompt}
              settings={settings}
              onSettings={setSettings}
              busy={start.isPending}
              placeholder={TOOL_COPY[tool].placeholder}
              above={chips}
              autoFocus
              onSubmit={() => {
                if (!signedIn) return openSignIn(true);
                start.mutate(buildInput(tool, prompt, settings));
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Your latest creations as one row of small tiles, as wide as the prompt box,
 * so they sit above it instead of being cut off by it. Scrolls sideways.
 */
function RecentStrip({ runs }: { runs: Run[] }) {
  return (
    <section className="mx-auto grid w-full max-w-3xl gap-2.5">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <p className="marker text-primary-text -rotate-2 text-lg">*recent*</p>
        <Link href="/library" className="text-fg-muted hover:text-fg text-sm font-semibold">
          See all
        </Link>
      </div>
      <ul className="-mx-4 flex snap-x scroll-px-4 [scrollbar-width:none] gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0">
        {runs.map((run) => (
          <li key={run.id} className="w-36 shrink-0 snap-start sm:w-40">
            <RecentTile run={run} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function RecentTile({ run }: { run: Run }) {
  const page = TOOL_PAGES[run.type];
  const first = run.status === "SUCCEEDED" ? run.outputs[0] : undefined;
  const working = run.status === "QUEUED" || run.status === "RUNNING";
  return (
    <Link
      href={`${page.href}#run-${run.id}`}
      title={run.prompt}
      className={cn(
        "group bg-surface hover:border-fg/40 grid overflow-hidden rounded-2xl border-2 text-left transition-colors",
        run.status === "FAILED" && "opacity-60",
      )}
    >
      <div className="bg-surface-2 relative aspect-[4/3] overflow-hidden">
        {first?.type === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element -- a small tile from storage
          <img
            src={first.url}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : first?.type === "video" ? (
          <video
            src={first.url}
            muted
            playsInline
            preload="metadata"
            className="size-full object-cover"
          />
        ) : first?.type === "text" ? (
          <span className="text-fg-muted line-clamp-4 p-3 text-[11px] leading-snug">
            {first.text}
          </span>
        ) : (
          <span className="text-primary-text grid size-full place-items-center">
            {working ? (
              <Loader2 className="size-6 animate-spin" />
            ) : (
              <page.icon className="size-7" />
            )}
          </span>
        )}
        <span className="bg-bg/85 absolute bottom-1.5 left-1.5 grid size-6 place-items-center rounded-full backdrop-blur">
          <page.icon className="size-3.5" />
          <span className="sr-only">{page.label}</span>
        </span>
      </div>
      <span className="grid gap-0.5 px-2.5 py-2">
        <span className="truncate text-[13px] font-semibold first-letter:uppercase">
          {run.prompt}
        </span>
        <span className="text-fg-faint truncate text-[11px]">
          {run.status === "FAILED"
            ? "Didn't work"
            : working
              ? "Making it…"
              : timeAgo(run.createdAt)}
        </span>
      </span>
    </Link>
  );
}
