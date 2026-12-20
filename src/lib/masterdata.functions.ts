import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { deleteMasterSchema, saveMasterSchema } from "./masterdata.shared";

export const getMasterData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireAccess } = await import("./access.server");
    const { listMasterData } = await import("./masterdata.server");
    return listMasterData(await requireAccess(context.supabase, context.userId));
  });

export const saveMasterItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => saveMasterSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { saveMasterItem: save } = await import("./masterdata.server");
    return save(data, await requireAccess(context.supabase, context.userId));
  });

export const deleteMasterItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => deleteMasterSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { deleteMasterItem: remove } = await import("./masterdata.server");
    return remove(data.kind, data.id, await requireAccess(context.supabase, context.userId));
  });

export const masterDataQuery = queryOptions({
  queryKey: ["master-data"],
  queryFn: () => getMasterData(),
  staleTime: 60_000,
});
