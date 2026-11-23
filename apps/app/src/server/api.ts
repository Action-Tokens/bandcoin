import { headers } from "next/headers";
import { cache } from "react";

import {
  appRouter,
  type ChainGateway,
  createCallerFactory,
  createChainGateway,
  createContext,
  liveSession,
} from "@bandcoin/api";
import { sessionUserOf } from "@bandcoin/auth";
import { db } from "@bandcoin/db/server";

import { getSession } from "./auth";

let gateway: ChainGateway | null = null;
/** Created on first use, so a missing chain setting fails the request that needs it, not the build. */
export const chainGateway = () => (gateway ??= createChainGateway(db));

/** The tRPC context for one request: the session, chain access and request facts for the activity log. */
export async function createAppContext(requestHeaders: Headers) {
  return createContext({
    db,
    chain: chainGateway(),
    app: "app",
    session: await liveSession(db, sessionUserOf(await getSession())),
    headers: requestHeaders,
  });
}

/** Calls the API from server components, once per request: `const api = await serverApi(); await api.account.me()`. */
export const serverApi = cache(async () =>
  createCallerFactory(appRouter)(await createAppContext(new Headers(await headers()))),
);
