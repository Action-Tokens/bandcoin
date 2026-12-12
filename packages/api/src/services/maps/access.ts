import type { Db } from "@bandcoin/db";
import { AppError, ErrorCodes } from "@bandcoin/errors";

/**
 * Who may do what with custom maps, in one place:
 * - an artist: their own maps;
 * - an admin: every map, and the site's own maps (no artist).
 * Maps the caller can't touch are RESOURCE_NOT_FOUND, so their existence isn't revealed.
 */

export type MapCtx = {
  db: Db;
  session: { user: { id: string; role?: string | null } };
};

/** A map's owner: an artist, or the site (artistId null). */
export type MapOwner = { artistId: string | null };

export type OwnerInput = "me" | "site" | { artistId: string };

const isAdmin = (ctx: MapCtx) => ctx.session.user.role === "ADMIN";

const notFound = () => new AppError(ErrorCodes.RESOURCE_NOT_FOUND, { message: "Map not found" });

/** The owner a list or create acts for. */
export async function resolveOwner(
  ctx: MapCtx,
  owner: OwnerInput,
): Promise<MapOwner & { viaAdmin: boolean }> {
  if (owner === "site") {
    if (!isAdmin(ctx)) throw new AppError(ErrorCodes.AUTH_ADMIN_ONLY);
    return { artistId: null, viaAdmin: true };
  }
  if (owner === "me") {
    const artist = await ctx.db.artist.findUnique({
      where: { userId: ctx.session.user.id },
      select: { id: true, status: true },
    });
    if (!artist) throw new AppError(ErrorCodes.AUTH_NOT_A_CREATOR);
    if (artist.status !== "APPROVED")
      throw new AppError(ErrorCodes.AUTH_FORBIDDEN, {
        message: "Your artist profile is waiting for approval.",
      });
    return { artistId: artist.id, viaAdmin: false };
  }
  if (!isAdmin(ctx)) throw new AppError(ErrorCodes.AUTH_ADMIN_ONLY);
  const artist = await ctx.db.artist.findUnique({
    where: { id: owner.artistId },
    select: { id: true },
  });
  if (!artist) throw new AppError(ErrorCodes.RESOURCE_NOT_FOUND, { message: "Artist not found" });
  return { artistId: artist.id, viaAdmin: true };
}

/**
 * Whether the caller may edit a map owned by `map.artistId`: `"owner"` for their own artist
 * page, `"admin"` for an admin, null for neither.
 */
export async function editAccess(
  ctx: MapCtx,
  map: { artistId: string | null },
): Promise<"owner" | "admin" | null> {
  if (map.artistId) {
    const own = await ctx.db.artist.findUnique({
      where: { userId: ctx.session.user.id },
      select: { id: true },
    });
    if (own?.id === map.artistId) return "owner";
  }
  return isAdmin(ctx) ? "admin" : null;
}

/** A map the caller may edit, with whether that's through admin rights. */
export async function loadMapForEdit(ctx: MapCtx, id: string) {
  const map = await ctx.db.customMap.findUnique({
    where: { id },
    select: { id: true, artistId: true },
  });
  if (!map) throw notFound();
  const access = await editAccess(ctx, map);
  if (!access) throw notFound();
  return { ...map, viaAdmin: access === "admin" };
}
