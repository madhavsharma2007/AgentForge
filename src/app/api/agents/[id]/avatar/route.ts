import { NextRequest, NextResponse } from "next/server";
import { requireAgentAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const MAX_SIZE = 5 * 1024 * 1024; // 5MB

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await requireAgentAccess(req, params.id, "editor");
    const form = await req.formData();
    const file = form.get("file");

    if (!file || !(file instanceof File)) {
      throw new HttpError(400, "No image file provided.");
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      throw new HttpError(400, "Only PNG, JPEG, WebP, or GIF images are allowed.");
    }
    if (file.size > MAX_SIZE) {
      throw new HttpError(400, "Avatar image must be 5 MB or smaller.");
    }

    const db = getSupabaseAdmin();
    const ext = file.type.split("/")[1] === "jpeg" ? "jpg" : file.type.split("/")[1];
    const path = `${params.id}/${Date.now()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadErr } = await db.storage
      .from("avatars")
      .upload(path, buffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadErr) {
      throw new HttpError(
        500,
        `Avatar upload failed: ${uploadErr.message}. Ensure the 'avatars' bucket exists in Supabase Storage.`
      );
    }

    const { data: pub } = db.storage.from("avatars").getPublicUrl(path);
    const avatarUrl = pub.publicUrl;

    await db
      .from("agents")
      .update({ avatar_type: "image", avatar_url: avatarUrl })
      .eq("id", params.id);

    return NextResponse.json({ avatar_url: avatarUrl });
  } catch (err) {
    return handleApiError(err);
  }
}
