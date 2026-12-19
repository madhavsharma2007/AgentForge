import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { sendEmailNotification } from "@/lib/email";
import { getAppUrl } from "@/lib/utils";

const inviteSchema = z.object({
  email: z.string().trim().email(),
  role: z.enum(["admin", "editor", "viewer"]),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { workspaceId, user } = await requireWorkspaceAccess(req, params.id, "admin");
    const body = inviteSchema.parse(await req.json());
    const email = body.email.toLowerCase();
    const db = getSupabaseAdmin();

    const { data: existingUser } = await db
      .from("users")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    const { data: ws } = await db
      .from("workspaces")
      .select("name")
      .eq("id", workspaceId)
      .single();

    const { data: member, error } = await db
      .from("workspace_members")
      .upsert(
        {
          workspace_id: workspaceId,
          user_id: existingUser?.id || null,
          email,
          role: body.role,
          status: existingUser?.id ? "active" : "invited",
          invited_at: new Date().toISOString(),
        },
        { onConflict: "workspace_id,email" }
      )
      .select("*")
      .single();

    if (error) throw new HttpError(500, error.message);

    // Optional invite email
    const link = `${getAppUrl()}/login`;
    const mailRes = await sendEmailNotification({
      to: email,
      subject: `You're invited to ${ws?.name || "a workspace"} on AgentForge`,
      text: `${user.name || user.email} invited you as ${body.role}. Sign in at ${link} to collaborate.`,
      html: `<p><strong>${user.name || user.email}</strong> invited you to <strong>${
        ws?.name || "a workspace"
      }</strong> as <strong>${body.role}</strong>.</p><p><a href="${link}">Sign in to AgentForge</a></p>`,
    });

    return NextResponse.json({ member, emailSent: mailRes.sent }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
