import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { saveAppUserSchema } from "./access.shared";
import { z } from "zod";

export const getStaffDirectory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { listAppUsers } = await import("./users.server");
    return listAppUsers(context.supabase, context.userId);
  });

export const deleteAppUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => z.object({ id: z.string().uuid() }).parse(value))
  .handler(async ({ data, context }) => {
    const { deleteAppUser: remove } = await import("./users.server");
    return remove(context.supabase, context.userId, data.id);
  });

export const saveAppUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => saveAppUserSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { saveAppUser: save } = await import("./users.server");
    return save(context.supabase, context.userId, data);
  });

export const setAppUserRegions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) =>
    z
      .object({
        email: z.string().trim().email(),
        regions: z.array(z.string().trim().min(1).max(200)).max(200),
      })
      .parse(value),
  )
  .handler(async ({ data, context }) => {
    const { setAppUserRegions: setRegions } = await import("./users.server");
    return setRegions(context.supabase, context.userId, data.email, data.regions);
  });
