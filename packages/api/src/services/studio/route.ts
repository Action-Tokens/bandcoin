import {
  refundJobRoute,
  routeForJob,
  type AiRequest,
  type JobAiRoute,
  type Provider as AiProvider,
  type QuotaKind,
  type SqlDb,
} from "@bandcoin/ai";

import type { Context, SessionUser } from "../../context";
import type { GenerateInput } from "./generate-input";
import type { Provider } from "./models";

/**
 * Who pays for a Studio run, in this order: the person's own key for that provider (no coins),
 * then one of their free daily uses on the platform's keys (no coins; music and video need a
 * verified email), then Studio coins. Admins run on the platform's keys, no coins.
 */
type Db = Pick<Context, "db">;

export const aiProviderOf = (provider: Provider): AiProvider =>
  provider === "google" ? "gemini" : "openai";

/** The slot, free-allowance kind and usage-log name of a generation tool. */
export function generateAiKind(tool: GenerateInput["tool"]) {
  switch (tool) {
    case "IMAGE":
      return { slot: "image", quota: "image", operation: "studio.image" } as const;
    case "VIDEO":
      return { slot: "video", quota: "video", operation: "studio.video" } as const;
    default:
      return { slot: "text", quota: "text", operation: "studio.text" } as const;
  }
}

export const MUSIC_AI_KIND = {
  CLIP: { slot: "music", quota: "musicClip", operation: "studio.music" },
  SONG: { slot: "music", quota: "musicSong", operation: "studio.music" },
} as const satisfies Record<string, { slot: "music"; quota: QuotaKind; operation: string }>;

/** The request as the AI package wants it (also what the worker needs to find the same route). */
export async function studioAiRequest(
  ctx: Db,
  user: SessionUser,
  kind: { slot: AiRequest["slot"]; quota: QuotaKind; operation: string },
  force: { provider: AiProvider; model: string },
): Promise<AiRequest> {
  const row = await ctx.db.user.findUnique({
    where: { id: user.id },
    select: { emailVerifiedAt: true },
  });
  return {
    userId: user.id,
    isAdmin: user.role === "ADMIN",
    slot: kind.slot,
    quota: kind.quota,
    operation: kind.operation,
    provider: force.provider,
    model: force.model,
    verified: Boolean(row?.emailVerifiedAt),
  };
}

export const routeStudioRun = (ctx: Db, request: AiRequest): Promise<JobAiRoute> =>
  routeForJob(ctx.db, request, { allowCoins: true });

export const giveBackStudioRoute = (ctx: Db, request: AiRequest, route: JobAiRoute) =>
  refundJobRoute(ctx.db, request, route);

/** Coins are charged only when the run is on the platform's key and paid for. */
export const chargesCoins = (route: JobAiRoute) => route.billing === "coins";
