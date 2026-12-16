import { createClient } from "@/lib/supabase/client";

export type ReportTarget = { postId: string } | { replyId: string };

export const REPORT_REASONS = [
  "Inappropriate or gross",
  "Mean or bullying",
  "Spam",
  "Something else",
] as const;

export class ReportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReportError";
  }
}

export async function sendReport(target: ReportTarget, reason: string): Promise<void> {
  const { error } = await createClient()
    .from("reports")
    .insert({
      post_id: "postId" in target ? target.postId : null,
      reply_id: "replyId" in target ? target.replyId : null,
      reason: reason.trim().slice(0, 200),
    });
  if (!error) return;
  // 23505 = you already reported this, which is fine
  if (error.code === "23505") return;
  // P0001 = the hourly limit from the rate-limit trigger
  if (error.code === "P0001") throw new ReportError("You've sent a lot of reports in the last hour. Try again later.");
  throw new ReportError("We couldn't send your report. Please try again.");
}
