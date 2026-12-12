import type { Db } from "@bandcoin/db";
import { templateSupports3d } from "@bandcoin/map-style";

/**
 * Layer designs: a pin layer may have its own map design, and an owner (an artist, or the site)
 * has a base look shown when no designed layer is on. These are the columns list views need and
 * how they're shown.
 */

export const DESIGN_SELECT = {
  id: true,
  publishedBy: true,
  publishedVersion: true,
  template: true,
  thumbnailUrl: true,
} as const;

/** A design as the portal shows it. `published`: only a published design changes the map. */
export type LayerDesign = {
  id: string;
  published: boolean;
  version: number;
  has3d: boolean;
  thumbnailUrl: string | null;
};

export function presentDesign(
  row:
    | {
        id: string;
        publishedBy: string | null;
        publishedVersion: number;
        template: string;
        thumbnailUrl: string | null;
      }
    | null
    | undefined,
): LayerDesign | null {
  if (!row) return null;
  return {
    id: row.id,
    // Unpublishing clears publishedBy (see customMaps().unpublish).
    published: row.publishedBy !== null,
    version: row.publishedVersion,
    has3d: templateSupports3d(row.template),
    thumbnailUrl: row.thumbnailUrl,
  };
}

/** An owner's base look (the live map that isn't a layer's design), whatever its state. */
export async function baseDesign(db: Pick<Db, "customMap">, artistId: string | null) {
  return presentDesign(
    await db.customMap.findFirst({
      where: { artistId, layerId: null, isLive: true },
      select: DESIGN_SELECT,
    }),
  );
}

/**
 * What a fan's map loads as its base look: the artist's own published base look when asked for
 * one, else the site's. `{ id, version, has3d }` or null.
 */
export async function fanBaseLook(db: Pick<Db, "customMap">, artistId?: string) {
  for (const owner of artistId ? [artistId, null] : [null]) {
    const d = await baseDesign(db, owner);
    if (d?.published) return { id: d.id, version: d.version, has3d: d.has3d };
  }
  return null;
}
