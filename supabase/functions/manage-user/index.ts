import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const ROLES = ["user", "region_admin", "super_admin"] as const;
type Role = (typeof ROLES)[number];

const BOOTSTRAP_ADMIN_EMAIL = "admin@app.local";
const MIN_PASSWORD_LENGTH = 6;
// The username becomes the local part of "<username>@app.local", so keep it email-safe.
const USERNAME_PATTERN = /^[A-Za-z0-9._-]{2,64}$/;

type Payload = {
  action?: string;
  username?: string;
  password?: string;
  role?: string;
  regions?: string[];
  userId?: string;
  newTempPassword?: string;
};

function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token || token.split(".").length !== 3) {
      return json({ error: "Unauthorized" }, 401);
    }

    const adminKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!adminKey) {
      return json({ error: "Server configuration error" }, 500);
    }
    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", adminKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1. Verify the caller's JWT.
    const { data: claimsData, error: verifyError } = await admin.auth.getClaims(token);
    const claims = claimsData?.claims;
    if (verifyError || !claims?.sub) {
      return json({ error: "Unauthorized" }, 401);
    }

    // 2. Confirm the caller is a Super Admin.
    //    SECURITY: `user_metadata` can be edited by the signed-in user themselves
    //    (supabase.auth.updateUser({ data: { role: "super_admin" } })), so it must never
    //    grant admin rights. Only the app_users table, the bootstrap admin email, or
    //    `app_metadata` (writable only with the service-role key) are trusted.
    const claimRecord = claims as Record<string, unknown>;
    const email = typeof claims.email === "string" ? claims.email.toLowerCase() : "";
    const appMetaRole = asRecord(claimRecord["app_metadata"])["role"];
    const { data: callerRow, error: roleError } = await admin
      .from("app_users")
      .select("id,role,active")
      .eq("user_id", claims.sub)
      .maybeSingle();
    if (roleError) {
      console.error(roleError);
      return json({ error: "Server error" }, 500);
    }
    // When the caller has an app_users row, that row decides (so demoting or
    // deactivating a Super Admin takes effect immediately).
    const isSuperAdmin = callerRow
      ? callerRow.active === true && callerRow.role === "super_admin"
      : email === BOOTSTRAP_ADMIN_EMAIL || appMetaRole === "super_admin";
    if (!isSuperAdmin) {
      return json({ error: "Super Admin access is required." }, 403);
    }

    const body = (await req.json().catch(() => ({}))) as Payload;
    const action = body.action;

    // ---------------------------------------------------------------- create
    if (action === "create") {
      const username = (body.username ?? "").trim();
      const password = body.password ?? "";
      const role = body.role ?? "user";
      if (!USERNAME_PATTERN.test(username)) {
        return json(
          {
            error:
              "Username must be 2–64 characters: letters, numbers, dots, dashes or underscores.",
          },
          400,
        );
      }
      if (password.length < MIN_PASSWORD_LENGTH) {
        return json({ error: "The temporary password must be at least 6 characters." }, 400);
      }
      if (!isRole(role)) {
        return json({ error: "Unknown role." }, 400);
      }
      const regions = [...new Set(body.regions ?? [])]
        .map((region) => String(region).trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b));
      if (role !== "super_admin" && regions.length === 0) {
        return json({ error: "Assign at least one region." }, 400);
      }

      const newEmail = `${username.toLowerCase()}@app.local`;
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email: newEmail,
        password,
        email_confirm: true,
        ban_duration: "none",
        user_metadata: { username, role, must_change_password: true },
        // Trusted copy of the role: only the service-role key can write app_metadata.
        app_metadata: { role },
      });
      if (createError || !created?.user) {
        console.error(createError);
        return json({ error: "Couldn't create the user. The username may already exist." }, 400);
      }
      const authUser = created.user;

      // If anything below fails, remove what we created so no orphaned login is left behind.
      let appUserId: string | undefined;
      const rollback = async () => {
        if (appUserId) {
          await admin.from("app_user_regions").delete().eq("app_user_id", appUserId);
        }
        await admin.from("app_users").delete().eq("user_id", authUser.id);
        await admin.auth.admin.deleteUser(authUser.id);
      };

      // Link a pre-added "waiting for account" row with the same email, or insert a new one.
      const { data: pending, error: pendingError } = await admin
        .from("app_users")
        .select("id")
        .ilike("email", newEmail)
        .maybeSingle();
      if (pendingError) {
        console.error(pendingError);
        await rollback();
        return json({ error: "Couldn't save the user's profile. Nothing was created." }, 500);
      }
      const values = {
        user_id: authUser.id,
        email: newEmail,
        full_name: username,
        role,
        active: true,
      };
      const saved = pending
        ? await admin.from("app_users").update(values).eq("id", pending.id).select("id").single()
        : await admin.from("app_users").insert(values).select("id").single();
      if (saved.error || !saved.data) {
        console.error(saved.error);
        await rollback();
        return json({ error: "Couldn't save the user's profile. Nothing was created." }, 500);
      }
      appUserId = saved.data.id;

      // Replace regions so a linked pre-added row doesn't keep stale ones.
      const { error: clearError } = await admin
        .from("app_user_regions")
        .delete()
        .eq("app_user_id", appUserId);
      if (clearError) {
        console.error(clearError);
        await rollback();
        return json({ error: "Couldn't save the user's regions. Nothing was created." }, 500);
      }
      if (role !== "super_admin") {
        const { error: regionsError } = await admin
          .from("app_user_regions")
          .insert(regions.map((region_name) => ({ app_user_id: appUserId, region_name })));
        if (regionsError) {
          console.error(regionsError);
          await rollback();
          return json({ error: "Couldn't save the user's regions. Nothing was created." }, 500);
        }
      }
      return json({ ok: true, userId: authUser.id }, 200);
    }

    // -------------------------------------------------------- reset_password
    if (action === "reset_password") {
      const userId = (body.userId ?? "").trim();
      const newTempPassword = body.newTempPassword ?? "";
      if (!userId) {
        return json({ error: "This person doesn't have a sign-in account yet." }, 400);
      }
      if (newTempPassword.length < MIN_PASSWORD_LENGTH) {
        return json({ error: "The temporary password must be at least 6 characters." }, 400);
      }
      const { data: existing, error: getError } = await admin.auth.admin.getUserById(userId);
      if (getError || !existing?.user) {
        return json({ error: "Couldn't find that user." }, 404);
      }
      const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
        password: newTempPassword,
        user_metadata: {
          ...(existing.user.user_metadata ?? {}),
          must_change_password: true,
        },
      });
      if (updateError) {
        console.error(updateError);
        return json({ error: "Couldn't reset the password." }, 400);
      }
      return json({ ok: true }, 200);
    }

    return json({ error: "Unknown action." }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: "Unexpected server error." }, 500);
  }
});

function json(data: unknown, status: number) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
