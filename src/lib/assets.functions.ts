import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  createAssetSchema,
  deleteAssetSchema,
  querySchema,
  updateAssetSchema,
} from "./assets.shared";

export const getAssetPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => querySchema.parse(d))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { fetchAssetPage } = await import("./assets.server");
    return fetchAssetPage(data, await requireAccess(context.supabase, context.userId));
  });

export const exportAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => querySchema.parse(d))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { fetchAllFiltered } = await import("./assets.server");
    return fetchAllFiltered(data, await requireAccess(context.supabase, context.userId));
  });

export const getFilterOptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireAccess } = await import("./access.server");
    const { fetchFilterOptions } = await import("./assets.server");
    return fetchFilterOptions(await requireAccess(context.supabase, context.userId));
  });

export const updateAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => updateAssetSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { updateAsset: save } = await import("./assets.server");
    return save(data, await requireAccess(context.supabase, context.userId));
  });

export const createAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => createAssetSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { createAsset: create } = await import("./assets.server");
    return create(data, await requireAccess(context.supabase, context.userId));
  });

export const deleteAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => deleteAssetSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { deleteAsset: remove } = await import("./assets.server");
    return remove(data.id, await requireAccess(context.supabase, context.userId));
  });
