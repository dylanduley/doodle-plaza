import type { Post } from "@/lib/mock/data";
import type { Bitmap } from "@/lib/pixel/bitmap";
import { encodeBitmap } from "@/lib/pixel/codec";
import { createClient } from "@/lib/supabase/client";

export const CAPTION_MAX = 80;
const FEED_LIMIT = 30;

export type LivePost = Post & { authorId: string; createdAt: string; ago: string };

export type PostErrorKind = "network" | "no-profile" | "too-big";

export class PostError extends Error {
  readonly kind: PostErrorKind;
  constructor(kind: PostErrorKind, message: string) {
    super(message);
    this.kind = kind;
    this.name = "PostError";
  }
}

type PostRow = {
  id: string;
  author_id: string;
  plaza: string;
  caption: string | null;
  width: number;
  height: number;
  frames: string[];
  fps: number | null;
  created_at: string;
  author: { handle: string; display_name: string; avatar: string } | null;
  yeahs: { count: number }[];
  replies: { count: number }[];
};

// posts link to profiles twice (author, and via yeahs) and to replies twice (directly, and via reports), so name the links
const POST_FIELDS =
  "id, author_id, plaza, caption, width, height, frames, fps, created_at, author:profiles!posts_author_id_fkey(handle, display_name, avatar), yeahs(count), replies!replies_post_id_fkey(count)";

export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function toLivePost(row: PostRow): LivePost {
  const [first] = row.frames;
  return {
    id: row.id,
    authorId: row.author_id,
    createdAt: row.created_at,
    author: row.author?.handle ?? "unknown",
    authorName: row.author?.display_name,
    plaza: row.plaza,
    ago: timeAgo(row.created_at),
    caption: row.caption ?? undefined,
    body:
      row.frames.length > 1
        ? { type: "animation", frames: row.frames, width: row.width, height: row.height, fps: row.fps ?? 8 }
        : { type: "bitmap", data: first, width: row.width, height: row.height },
    yeahs: row.yeahs[0]?.count ?? 0,
    replyCount: row.replies[0]?.count ?? 0,
  };
}

/** Number of posts in each plaza. */
export async function fetchPlazaCounts(slugs: string[]): Promise<Record<string, number>> {
  const client = createClient();
  const results = await Promise.all(
    slugs.map((slug) => client.from("posts").select("id", { count: "exact", head: true }).eq("plaza", slug)),
  );
  if (results.some((r) => r.error)) throw new PostError("network", "We couldn't count the posts.");
  return Object.fromEntries(slugs.map((slug, i) => [slug, results[i].count ?? 0]));
}

export async function fetchPosts(filter: { plaza?: string; authorId?: string } = {}): Promise<LivePost[]> {
  let query = createClient().from("posts").select(POST_FIELDS).order("created_at", { ascending: false }).limit(FEED_LIMIT);
  if (filter.plaza) query = query.eq("plaza", filter.plaza);
  if (filter.authorId) query = query.eq("author_id", filter.authorId);

  const { data, error } = await query;
  if (error) throw new PostError("network", "We couldn't load the latest doodles.");
  return (data as unknown as PostRow[]).map(toLivePost);
}

/** Most-yeahed posts from the last 7 days, most popular first. */
export async function fetchPopularPosts(limit: number): Promise<LivePost[]> {
  const supabase = createClient();
  const { data: ids, error } = await supabase.rpc("popular_post_ids", { max_posts: limit });
  if (error) throw new PostError("network", "We couldn't load the popular doodles.");
  const order = (ids as string[] | null) ?? [];
  if (order.length === 0) return [];

  const { data, error: postsError } = await supabase.from("posts").select(POST_FIELDS).in("id", order);
  if (postsError) throw new PostError("network", "We couldn't load the popular doodles.");
  return (data as unknown as PostRow[])
    .map(toLivePost)
    .toSorted((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

export async function fetchPost(id: string): Promise<LivePost | null> {
  const { data, error } = await createClient().from("posts").select(POST_FIELDS).eq("id", id).maybeSingle();
  if (error) throw new PostError("network", "We couldn't load this doodle.");
  return data ? toLivePost(data as unknown as PostRow) : null;
}

export async function createPost(
  input: { frames: Bitmap[]; fps?: number; caption: string; plaza: string },
  options: { simulateNetworkError?: boolean } = {},
): Promise<{ id: string }> {
  if (options.simulateNetworkError) {
    // for /draw?simulateError=1
    await new Promise((resolve) => setTimeout(resolve, 600));
    throw new PostError("network", "We couldn't reach the plaza. Check your connection and try again.");
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new PostError("no-profile", "You need a profile to post.");

  const [first] = input.frames;
  const isAnimation = input.frames.length > 1;
  const caption = input.caption.trim().slice(0, CAPTION_MAX);

  const { data, error } = await supabase
    .from("posts")
    .insert({
      plaza: input.plaza,
      caption: caption || null,
      width: first.width,
      height: first.height,
      frames: input.frames.map(encodeBitmap),
      fps: isAnimation ? (input.fps ?? 8) : null,
    })
    .select("id")
    .single();

  if (error) {
    // 23503 = foreign key: signed in, but no profile row yet.
    if (error.code === "23503") throw new PostError("no-profile", "You need a profile to post.");
    // P0001 = the hourly limit from the rate-limit trigger
    if (error.code === "P0001") {
      throw new PostError("network", "You've posted a lot in the last hour. Take a short break and try again soon.");
    }
    // 23514 = a check constraint, most likely the size limit.
    if (error.code === "23514") {
      throw new PostError("too-big", "This animation is too big to post. Try removing some frames.");
    }
    throw new PostError("network", "We couldn't reach the plaza. Check your connection and try again.");
  }
  return { id: data.id };
}

export async function deletePost(id: string): Promise<void> {
  const { error } = await createClient().from("posts").delete().eq("id", id);
  if (error) throw new PostError("network", "We couldn't delete this doodle. Please try again.");
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// real posts use UUIDs, sample posts use ids like "p4"
export const isLivePostId = (id: string) => UUID.test(id);
