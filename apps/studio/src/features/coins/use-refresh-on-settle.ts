"use client";

import { useEffect, useRef } from "react";

import { api } from "~/trpc/react";

/**
 * Refreshes the coin balance, history and usage when a run finishes. A run
 * that fails gives its coins back on the server, so without this the balance
 * on screen stays low after "your coins came back" until something else
 * refetches it.
 */
export function useRefreshCoinsOnSettle(working: number) {
  const utils = api.useUtils();
  const last = useRef(working);
  useEffect(() => {
    if (working < last.current)
      void Promise.all([
        utils.coins.balance.invalidate(),
        utils.coins.ledger.invalidate(),
        utils.coins.usage.invalidate(),
      ]);
    last.current = working;
  }, [working, utils]);
}
