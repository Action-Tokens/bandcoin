import { unstable_cache } from "next/cache";

import { appRouter, createCallerFactory, createContext } from "@bandcoin/api";
import { db } from "@bandcoin/db/server";

import { chainGateway } from "./api";

/** Seconds a Home payload is reused before the next visit rebuilds it. */
const HOME_TTL = 60;

/**
 * Home's data (`catalog.home`), shared by every visitor for up to a minute. It doesn't depend on who
 * is asking, so it's built with no session and no request headers: that is what lets it live in
 * Next's data cache, across requests and server instances. New listings, plays and bounties reach
 * Home within `HOME_TTL`; call `revalidateTag("home")` to show them sooner.
 */
export const cachedHome = unstable_cache(
  async () =>
    createCallerFactory(appRouter)(
      createContext({ db, chain: chainGateway(), app: "app", session: null }),
    ).catalog.home(),
  ["app:catalog.home"],
  { revalidate: HOME_TTL, tags: ["home"] },
);
