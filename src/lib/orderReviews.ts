import type { ReviewStatus } from "@/data/reviews";
import { supabase } from "@/lib/supabase";

export { reviewAuthorName } from "@/lib/reviewAuthor";

export type MyReview = { id: string; orderId: string; status: ReviewStatus };

export const REVIEW_MIN_CHARS = 10;
export const REVIEW_MAX_CHARS = 600;

export async function fetchMyReviews(userId: string): Promise<MyReview[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("reviews")
    .select("id, order_id, status")
    .eq("user_id", userId)
    .not("order_id", "is", null);
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id as string,
    orderId: row.order_id as string,
    status: (row.status as ReviewStatus) ?? "pendiente",
  }));
}

/** Crea la opinión como pendiente. Lanza un Error con mensaje listo para mostrar. */
export async function submitOrderReview(input: {
  userId: string;
  orderId: string;
  author: string;
  rating: number;
  text: string;
}): Promise<MyReview> {
  if (!supabase) throw new Error("No hay conexión con el servidor.");
  const text = input.text.trim();
  if (text.length < REVIEW_MIN_CHARS) throw new Error(`Cuéntanos un poco más (mínimo ${REVIEW_MIN_CHARS} letras).`);
  const { data, error } = await supabase
    .from("reviews")
    .insert({
      author: input.author,
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      text: text.slice(0, REVIEW_MAX_CHARS),
      published_at: new Date().toISOString().slice(0, 10),
      visible: false,
      status: "pendiente",
      source: "cliente",
      user_id: input.userId,
      order_id: input.orderId,
    })
    .select("id, order_id, status")
    .single();
  if (error) {
    if (error.code === "23505") throw new Error("Ya enviaste tu opinión de este pedido.");
    throw new Error("No se pudo enviar tu opinión. Inténtalo de nuevo.");
  }
  return { id: data.id as string, orderId: data.order_id as string, status: "pendiente" };
}
