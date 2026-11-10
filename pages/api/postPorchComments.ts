import supabase from "lib/supabase";
import supabaseAdmin from "lib/supabase/supabaseAdmin";
import { sameEmail } from "lib/auth/email";
import { createWriteHandler, parsePorchSourceId } from "lib/comments/handlers";

/**
 * Notifies the Porch update's author about a new comment. The actor is the
 * verified commenter (never a client-supplied email). The message no longer
 * contains the actor's email address.
 */
async function notifyPorchAuthor({ sourceId, actorEmail }: { sourceId: string | number; actorEmail: string }) {
  const { data: porch, error } = await supabase.from("porch").select("email").eq("new_id", sourceId).maybeSingle();
  if (error) {
    console.error("Failed to load Porch update for notification:", error.message);
    return;
  }
  const recipientEmail = porch?.email;
  if (!recipientEmail || sameEmail(recipientEmail, actorEmail)) return;

  const { error: insertError } = await supabaseAdmin.from("notifications").insert([
    {
      recipient_email: recipientEmail,
      actor_email: actorEmail,
      type: "porch_comment",
      source_id: String(sourceId),
      message: "A community member commented on your Porch update.",
      is_read: false,
    },
  ]);
  if (insertError) console.error("Failed to create notification:", insertError.message);
}

export default createWriteHandler({ table: "porch-comments", parseSourceId: parsePorchSourceId, onCreated: notifyPorchAuthor });
