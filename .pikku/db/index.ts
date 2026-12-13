/**
 * Subpath entry — `#pikku/db` resolves here.
 *
 * Forwards `@pikku/core/db` so `db/tables.ts` reaches Pikku through the
 * generated alias like the rest of the app. Written before `db/tables.ts` is
 * loaded, so it exists on a fresh clone.
 */

export * from '@pikku/core/db'
