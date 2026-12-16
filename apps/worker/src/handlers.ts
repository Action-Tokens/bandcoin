import { jobAi, runAi, type JobAiRoute, type SqlDb } from "@bandcoin/ai";
import {
  type AgentRunPayload,
  createContext,
  dropDueHotspots,
  runDueWatches,
  runWatch,
  expireVanityLinks,
  checkDomains,
  generateAiKind,
  generateInput,
  importFacebookPost,
  type ImportPayload,
  runGeneration,
  agentModelForCall,
  agentModelForJob,
  pinTags,
  placePhoto,
  processMapStyleJob,
  runAgent,
  runMusic,
  runPinBatch,
  useGeoCache,
  endStaleNftListings,
  syncAllSubscribers,
  sweepStories,
  sweepStuckRuns,
  keepUnlocksAlive,
  reconcileOrders,
  syncUnlocks,
  type ChainGateway,
  type TranscodePart,
} from "@bandcoin/api";
import type { Db } from "@bandcoin/db";
import { AppError, ErrorCodes } from "@bandcoin/errors";

import { mediaIo, type MediaIo, transcodeItem } from "./media/transcode";
import type { JobHandler } from "./runner";

export type WorkerDeps = { db: Db; chain: ChainGateway; media?: MediaIo };

const PARTS: readonly TranscodePart[] = ["all", "preview", "stems"];

/** Every job type this worker runs. A type missing here is never taken from the queue. */
export function handlersFor(deps: WorkerDeps): Record<string, JobHandler> {
  const context = () => createContext({ ...deps, app: "worker", session: null });
  return {
    // Settle payments whose answer from Stellar was lost (see services/orders/reconcile).
    "order.reconcile": async () => ({ result: await reconcileOrders(context()) }),

    // Record NFT unlocks the app couldn't (see catalog/unlock-chain); not a payment, so it retries.
    "nft.unlocks": async () => ({ result: await syncUnlocks(context()) }),
    // A Studio music run: Lyria, then storage; coins kept or refunded (see studio/music). Never retried.
    "studio.music": async (job) => {
      const { generationId } = job.payload as { generationId?: unknown };
      if (typeof generationId !== "string")
        throw new AppError(ErrorCodes.VALIDATION_FAILED, {
          message: "studio.music needs a generationId",
        });
      const route = (job.payload as { ai?: JobAiRoute }).ai;
      if (!route)
        throw new AppError(ErrorCodes.VALIDATION_FAILED, {
          message: "studio.music has no AI route",
        });
      const kind = (job.payload as { kind?: unknown }).kind === "SONG" ? "musicSong" : "musicClip";
      const result = await runMusic(deps, generationId, {
        ai: jobAi(
          deps.db,
          { slot: "music", quota: kind, operation: "studio.music", generationId },
          route,
        ),
      });
      return { result, target: { type: "Generation", id: generationId } };
    },
    // A Studio image, video or writing run: the model's provider (Google or OpenAI), then storage; coins kept or refunded. Never retried.
    "studio.generate": async (job) => {
      const payload = job.payload as { generationId?: unknown; input?: unknown };
      const input = generateInput.safeParse(payload.input);
      if (typeof payload.generationId !== "string" || !input.success)
        throw new AppError(ErrorCodes.VALIDATION_FAILED, {
          message: "studio.generate needs a generationId and its input",
        });
      const route = (job.payload as { ai?: JobAiRoute }).ai;
      if (!route)
        throw new AppError(ErrorCodes.VALIDATION_FAILED, {
          message: "studio.generate has no AI route",
        });
      const result = await runGeneration(deps, payload.generationId, input.data, {
        ai: jobAi(
          deps.db,
          { ...generateAiKind(input.data.tool), generationId: payload.generationId },
          route,
        ),
      });
      return { result, target: { type: "Generation", id: payload.generationId } };
    },
    // One chat message to the map agent: OpenAI and Google, steps shown live, answer saved. Never retried.
    "agent.run": async (job) => {
      const payload = job.payload as {
        agentJobId?: unknown;
        conversationId?: unknown;
        artistId?: unknown;
      };
      if (
        typeof payload.agentJobId !== "string" ||
        typeof payload.conversationId !== "string" ||
        typeof payload.artistId !== "string"
      )
        throw new AppError(ErrorCodes.VALIDATION_FAILED, {
          message: "agent.run needs its run details",
        });
      useGeoCache(deps.db);
      const run = payload as AgentRunPayload;
      // The key was decided when the message was queued (see routeForJob): the person's own key,
      // or a free use. Without a route (a job queued before this existed) the run is refused.
      if (!run.ai)
        throw new AppError(ErrorCodes.VALIDATION_FAILED, {
          message: "agent.run has no AI route; ask again.",
        });
      const result = await runAgent(context(), run, {
        model: agentModelForJob(
          jobAi(deps.db, { slot: "agent", operation: "agent.run", jobId: run.agentJobId }, run.ai),
        ),
      });
      return { result, target: { type: "AgentJob", id: payload.agentJobId } };
    },
    // One "Ask AI" request in the map editor (plan, edits or a look). Never retried: ask again.
    "map.style": async (job) => {
      const { mapStyleJobId } = job.payload as { mapStyleJobId?: unknown };
      if (typeof mapStyleJobId !== "string")
        throw new AppError(ErrorCodes.VALIDATION_FAILED, {
          message: "map.style needs a mapStyleJobId",
        });
      await processMapStyleJob(deps.db, mapStyleJobId);
      return { target: { type: "MapStyleJob", id: mapStyleJobId } };
    },
    // Copies one new post from an artist's Facebook page (photos re-hosted). Safe to repeat: one post, once.
    "facebook.import": async (job) => {
      const payload = job.payload as ImportPayload & { artistId?: unknown };
      if (typeof payload.artistId !== "string" || typeof payload.fbPostId !== "string")
        throw new AppError(ErrorCodes.VALIDATION_FAILED, {
          message: "facebook.import needs an artistId and an fbPostId",
        });
      const result = await importFacebookPost(context(), payload.artistId, payload);
      return { result, target: { type: "FacebookPost", id: payload.fbPostId } };
    },
    // Pins an artist confirmed on an agent card, made one by one. A failed place is logged, never retried.
    "pins.batch": async (job) => {
      const { batchId } = job.payload as { batchId?: unknown };
      if (typeof batchId !== "string")
        throw new AppError(ErrorCodes.VALIDATION_FAILED, { message: "pins.batch needs a batchId" });
      const result = await runPinBatch(context(), batchId, {
        // A Google place's photo and link, and shared search tags: best effort, a failure leaves the pin plain.
        enrich: async (place) => {
          if (!place.gPlaceId) return place;
          const image =
            place.image ?? (await placePhoto(place.gPlaceId).catch(() => null)) ?? undefined;
          return {
            ...place,
            image,
            url: place.url ?? `https://www.google.com/maps/place/?q=place_id:${place.gPlaceId}`,
          };
        },
        // Shared tags are background work: the platform's key, logged to the artist, not counted.
        tags: async (place) => {
          const owner = await deps.db.pinBatchJob.findUnique({
            where: { id: batchId },
            select: { artist: { select: { userId: true } } },
          });
          if (!owner) return [];
          return runAi(
            deps.db,
            {
              userId: owner.artist.userId,
              isAdmin: false,
              platformOnly: true,
              slot: "agent",
              operation: "agent.web",
              // So the chat can show what this batch's tags cost.
              jobId: batchId,
            },
            (ai) =>
              pinTags(agentModelForCall(ai), {
                title: place.title,
                description: place.description,
                latitude: place.latitude,
                longitude: place.longitude,
                type: "LANDMARK",
              }),
          );
        },
      });
      return { result, target: { type: "PinBatchJob", id: batchId } };
    },
    // Refund Studio runs that a stopped worker never finished.
    "studio.sweep": async () => ({ result: await sweepStuckRuns(deps) }),
    // Clear stories that ended a day ago.
    "stories.sweep": async () => ({ result: await sweepStories(context()) }),
    // End resale listings of NFT copies the seller moved away.
    "resale.verify": async () => ({ result: await endStaleNftListings(context()) }),
    // Followers who trust an artist's fan token are subscribers; keep the saved flag true to the chain.
    "follows.sync": async () => ({ result: await syncAllSubscribers(context()) }),
    // Short-link reminders and freed names (see artist/vanity-expire); not a payment.
    "vanity.expire": async () => ({ result: await expireVanityLinks(context()) }),
    // Custom domains: ask the host, move status, ring the artist's bell (see services/domains).
    "domains.check": async () => ({ result: await checkDomains(context()) }),
    // Drop pins in hotspots whose next drop is due; a failed drop is reported, the rest carry on.
    "hotspot.drop": async () => ({ result: await dropDueHotspots(context()) }),
    // The daily event finder: every watch that is due (see services/event-finder), or one watch
    // an admin ran by hand ("Run now"). Never retried: a retry would search again.
    "event.finder": async (job) => {
      // Google answers are kept for a month, so a venue is looked up once.
      useGeoCache(deps.db);
      const { watchId } = job.payload as { watchId?: unknown };
      if (typeof watchId === "string") {
        const result = await runWatch(context(), watchId, { jobId: job.id, force: true });
        return { result };
      }
      return { result: await runDueWatches(context(), new Date(), job.id) };
    },
    // Keep the contract's unlock records from being archived.
    "nft.keep-alive": async () => ({ result: await keepUnlocksAlive(context()) }),

    // A song's stream, preview, waveform and stems (see media/transcode).
    "media.transcode": async (job) => {
      const payload = job.payload as { itemId?: unknown; part?: unknown };
      const part = PARTS.find((known) => known === payload.part) ?? "all";
      if (typeof payload.itemId !== "string")
        throw new AppError(ErrorCodes.VALIDATION_FAILED, {
          message: "media.transcode needs an itemId",
        });
      const result = await transcodeItem(deps.db, deps.media ?? mediaIo, {
        itemId: payload.itemId,
        part,
        lastAttempt: job.attempts >= job.maxAttempts,
      });
      return { result, target: { type: "Item", id: payload.itemId } };
    },
  };
}
