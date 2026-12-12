import { AppError, ErrorCodes, isAppError } from "@bandcoin/errors";
import { uploadBufferToS3 } from "@bandcoin/storage";

import { ownerPlacement } from "../placement";

import type { Context, SessionUser } from "../../context";
import { enqueueJob } from "../jobs/queue";
import { usdToMicro, type AiCall, type JobAi } from "@bandcoin/ai";

import { holdCoins } from "./balance";
import { LIVE_MODEL } from "./live";
import { type MusicKind, MUSIC_MODELS, type MusicProvider, lyriaProvider } from "./lyria";
import { loadPricing, musicPrices } from "./pricing";
import { failRun, keepRun } from "./run";
import {
  chargesCoins,
  giveBackStudioRoute,
  MUSIC_AI_KIND,
  routeStudioRun,
  studioAiRequest,
} from "./route";

/**
 * Studio's music runs: a clip or a full song from a prompt. Starting one
 * prices it, holds the coins and queues it for the worker (a song can take
 * minutes). The worker asks Lyria, saves the audio to storage and keeps the
 * coins; if anything fails the coins come back. Nothing is retried, so a run
 * is never paid for twice.
 */
type ServiceCtx = Pick<Context, "db" | "activity">;

const TOOL: Record<MusicKind, "MUSIC_CLIP" | "MUSIC_SONG"> = {
  CLIP: "MUSIC_CLIP",
  SONG: "MUSIC_SONG",
};
const LABEL: Record<MusicKind, string> = { CLIP: "Music clip", SONG: "Full song" };
export const MAX_PROMPT = 2000;
/** A run not finished after this long belonged to a worker that stopped: refunded. */
export const STUCK_AFTER_MS = 20 * 60_000;
/** A live jam can sit paused for a while, so it gets longer before it counts as left behind. */
export const LIVE_STUCK_AFTER_MS = 3 * 60 * 60_000;

export type MusicOutput = { type: "audio"; url: string; mimeType: string; lyrics: string | null };

export async function startMusic(
  ctx: ServiceCtx,
  user: SessionUser,
  input: { kind: MusicKind; prompt: string },
) {
  const prompt = input.prompt.trim();
  if (prompt.length < 3 || prompt.length > MAX_PROMPT)
    throw new AppError(ErrorCodes.VALIDATION_FAILED, {
      message: `Describe the music in 3 to ${MAX_PROMPT.toLocaleString("en-US")} characters.`,
    });
  // Who pays: the person's own Gemini key, a free daily use (verified email), or coins.
  const request = await studioAiRequest(ctx, user, MUSIC_AI_KIND[input.kind], {
    provider: "gemini",
    model: MUSIC_MODELS[input.kind],
  });
  const route = await routeStudioRun(ctx, request);
  const coins = chargesCoins(route) ? musicPrices(await loadPricing(ctx))[TOOL[input.kind]] : 0;
  const artist = await ctx.db.artist.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  const generation = await ctx.db.generation.create({
    data: {
      userId: user.id,
      artistId: artist?.id ?? null,
      type: "MUSIC",
      prompt,
      model: MUSIC_MODELS[input.kind],
      status: "QUEUED",
      cost: coins,
      message: LABEL[input.kind],
    },
    select: { id: true },
  });
  ctx.activity.set({ targetType: "Generation", targetId: generation.id, amount: String(coins) });
  try {
    if (coins > 0)
      await holdCoins(ctx, {
        userId: user.id,
        generationId: generation.id,
        coins,
        note: `${LABEL[input.kind]}: ${prompt.slice(0, 80)}`,
      });
    await enqueueJob(
      ctx.db,
      "studio.music",
      { generationId: generation.id, ai: route, kind: input.kind },
      { maxAttempts: 1 },
    );
  } catch (error) {
    // Not enough coins (or the queue failed): the run never starts, and a free use comes back.
    await ctx.db.generation.delete({ where: { id: generation.id } });
    await giveBackStudioRoute(ctx, request, route);
    throw error;
  }
  return { generationId: generation.id, coins, billing: route.billing };
}

/** The worker's `studio.music`: one queued run, start to finish. */
export async function runMusic(
  ctx: Pick<Context, "db">,
  generationId: string,
  deps: {
    /** A fixed provider (tests); the worker passes `ai` instead, which brings the right key. */
    provider?: MusicProvider;
    ai?: JobAi;
    upload?: typeof uploadBufferToS3;
  },
) {
  // Take the run once: a second worker finds it already running.
  const { count } = await ctx.db.generation.updateMany({
    where: { id: generationId, status: "QUEUED" },
    data: { status: "RUNNING", progress: 10 },
  });
  if (count !== 1) return { generationId, outcome: "SKIPPED" as const };
  const generation = await ctx.db.generation.findUniqueOrThrow({
    where: { id: generationId },
    select: { prompt: true, model: true, userId: true, artistId: true },
  });
  const kind: MusicKind = generation.model === MUSIC_MODELS.SONG ? "SONG" : "CLIP";
  try {
    const { ai } = deps;
    const result = ai
      ? await ai.run(async (call: AiCall) => {
          const started = Date.now();
          const made = await lyriaProvider(call.apiKey).generate({
            kind,
            prompt: generation.prompt,
          });
          const pricing = await loadPricing(ctx);
          await call.log(
            { units: 1 },
            {
              model: MUSIC_MODELS[kind],
              costMicroUsd: usdToMicro(pricing.apiCostUsd[TOOL[kind]] ?? 0),
              durationMs: Date.now() - started,
            },
          );
          return made;
        })
      : await deps.provider!.generate({ kind, prompt: generation.prompt });
    const url = await (deps.upload ?? uploadBufferToS3)(result.audio, result.mimeType, {
      keyPrefix: "studio-music-",
      placement: ownerPlacement(generation, "generated"),
    });
    const outputs: MusicOutput[] = [
      { type: "audio", url, mimeType: result.mimeType, lyrics: result.lyrics },
    ];
    await ctx.db.generation.update({
      where: { id: generationId },
      data: { status: "SUCCEEDED", progress: 100, outputs },
    });
    await keepRun(ctx, generationId);
    return { generationId, outcome: "DONE" as const, url };
  } catch (error) {
    const reason =
      isAppError(error) && error.message
        ? error.message
        : "The music service had a problem. Your coins came back; try again in a moment.";
    console.error("[studio] music run failed", { generationId, error });
    await deps.ai?.refundFree();
    await failRun(ctx, generationId, reason);
    return { generationId, outcome: "FAILED" as const, reason };
  }
}

/** Runs a stopped worker left behind: failed and refunded, so coins are never held forever. */
export async function sweepStuckRuns(ctx: Pick<Context, "db">, now = new Date()) {
  const stuck = await ctx.db.generation.findMany({
    where: {
      status: { in: ["QUEUED", "RUNNING"] },
      OR: [
        { model: { not: LIVE_MODEL }, updatedAt: { lt: new Date(now.getTime() - STUCK_AFTER_MS) } },
        {
          model: LIVE_MODEL,
          updatedAt: { lt: new Date(now.getTime() - LIVE_STUCK_AFTER_MS) },
        },
      ],
    },
    select: { id: true },
    take: 100,
  });
  for (const { id } of stuck)
    await failRun(ctx, id, "This run took too long and was stopped. Your coins came back.");
  return { refunded: stuck.length };
}

const generationSelect = {
  id: true,
  type: true,
  prompt: true,
  model: true,
  status: true,
  progress: true,
  message: true,
  cost: true,
  outputs: true,
  error: true,
  createdAt: true,
} as const;

function shaped<T extends { cost: { toString(): string }; outputs: unknown }>(row: T) {
  return {
    ...row,
    cost: Number(row.cost.toString()),
    outputs: (row.outputs ?? []) as MusicOutput[],
  };
}

/** One of your runs, to watch it finish. */
export async function getGeneration(
  ctx: Pick<Context, "db">,
  user: SessionUser,
  generationId: string,
) {
  const row = await ctx.db.generation.findFirst({
    where: { id: generationId, userId: user.id },
    select: generationSelect,
  });
  if (!row) throw new AppError(ErrorCodes.RESOURCE_NOT_FOUND, { message: "Run not found" });
  return shaped(row);
}

/** Your latest music runs, newest first. */
export async function recentMusic(ctx: Pick<Context, "db">, user: SessionUser) {
  const rows = await ctx.db.generation.findMany({
    where: { userId: user.id, type: "MUSIC" },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: generationSelect,
  });
  return rows.map(shaped);
}
