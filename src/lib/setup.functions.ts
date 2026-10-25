import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { strongPassword } from "@/lib/password";

/**
 * First-run setup. Public endpoints that only work while the system has
 * no administrator; afterwards they refuse every request.
 */

async function adminCount() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count, error } = await supabaseAdmin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  if (error) throw new Error("Could not check the setup status.");
  return count ?? 0;
}

export const getSetupStatus = createServerFn({ method: "GET" }).handler(async () => {
  return { needsSetup: (await adminCount()) === 0 };
});

const bootstrapSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
  password: strongPassword,
  businessRole: z.enum(["executive_manager", "finance", "technical"]),
});

export const bootstrapAdmin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => bootstrapSchema.parse(input))
  .handler(async ({ data }) => {
    if ((await adminCount()) > 0) {
      throw new Error("Setup is already complete. Ask your administrator for an invitation.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName },
    });
    if (error || !created.user) {
      throw new Error(error?.message ?? "Could not create the administrator account.");
    }
    const userId = created.user.id;

    await supabaseAdmin
      .from("profiles")
      .upsert({ id: userId, full_name: data.fullName, email: data.email, is_active: true });

    const { error: roleError } = await supabaseAdmin.from("user_roles").insert([
      { user_id: userId, role: "admin" },
      { user_id: userId, role: data.businessRole },
    ]);
    if (roleError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error("Could not assign administrator access. Please try again.");
    }

    await supabaseAdmin.from("audit_log").insert({
      table_name: "system",
      record_id: userId,
      action: "BOOTSTRAP_ADMIN",
      new_data: {
        email: data.email,
        full_name: data.fullName,
        roles: ["admin", data.businessRole],
      },
      actor_id: userId,
    });

    return { ok: true };
  });
