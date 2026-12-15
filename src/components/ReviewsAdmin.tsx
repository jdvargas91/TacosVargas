import { useState } from "react";
import { Check, Eye, EyeOff, Pencil, Plus, Save, ShieldCheck, Star, Trash2, X } from "lucide-react";
import { DateField } from "@/components/ui/DateField";
import { FieldLabel } from "@/components/ui/FieldLabel";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { useReviews } from "@/context/ReviewsContext";
import { useToast } from "@/context/ToastContext";
import type { Review } from "@/data/reviews";

function emptyReview(): Review {
  return {
    id: `rev-${Date.now()}`,
    author: "",
    rating: 5,
    text: "",
    publishedAt: new Date().toISOString().slice(0, 10),
    visible: true,
  };
}

const ratingOptions = [5, 4, 3, 2, 1].map((n) => ({
  value: String(n),
  label: `${n} estrella${n === 1 ? "" : "s"}`,
}));

export function ReviewsAdmin() {
  const { reviews, upsert, remove, moderate } = useReviews();
  const toast = useToast();
  const [draft, setDraft] = useState<Review>(emptyReview());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const pending = reviews.filter((review) => review.status === "pendiente");
  const listed = reviews.filter((review) => (review.status ?? "aprobada") === "aprobada");

  async function decide(review: Review, status: "aprobada" | "rechazada") {
    setBusyId(review.id);
    try {
      await moderate(review.id, status);
      toast.success(
        status === "aprobada" ? "Opinión publicada" : "Opinión rechazada",
        status === "aprobada"
          ? `La opinión de ${review.author} ya se ve en el sitio.`
          : `La opinión de ${review.author} no se publicará.`,
      );
    } catch (err) {
      toast.error("Opinión no actualizada", err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(review: Review) {
    setEditingId(review.id);
    setDraft(review);
  }

  function reset() {
    setEditingId(null);
    setDraft(emptyReview());
  }

  async function submit() {
    if (!draft.author.trim() || !draft.text.trim()) {
      toast.error("Revisa la opinión", "Autor y texto son obligatorios.");
      return;
    }
    setError(null);
    const wasEdit = Boolean(editingId);
    try {
      await upsert({
        ...draft,
        author: draft.author.trim(),
        text: draft.text.trim(),
        rating: Math.min(5, Math.max(1, Number(draft.rating) || 5)),
      });
      toast.success(
        wasEdit ? "Opinión actualizada" : "Opinión creada",
        wasEdit ? "Los cambios ya están guardados." : "La opinión se agregó correctamente.",
      );
      reset();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo guardar";
      setError(msg);
      toast.error(wasEdit ? "Opinión no actualizada" : "Opinión no creada", msg);
    }
  }

  return (
    <div className="mt-2 space-y-8">
      {error ? <p className="text-ember">{error}</p> : null}

      {pending.length > 0 ? (
        <section aria-labelledby="opiniones-pendientes" className="space-y-3">
          <h2 id="opiniones-pendientes" className="flex items-center gap-2 font-display text-2xl text-ink">
            <ShieldCheck size={22} className="text-ember" aria-hidden />
            Por revisar
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-terracotta px-2 text-sm font-bold text-white">
              {pending.length}
            </span>
          </h2>
          <p className="text-sm text-clay">
            Opiniones de clientes con un pedido Pagado. Se publican solo cuando las apruebas.
          </p>
          <ul className="space-y-3">
            {pending.map((review) => (
              <li key={review.id} className="rounded-[10px] border-2 border-terracotta/40 bg-smoke p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-xl leading-none text-ink">{review.author}</p>
                  <span className="inline-flex items-center gap-1 text-sm font-medium text-ink">
                    <Star size={14} className="fill-gold text-gold" aria-hidden />
                    {review.rating} de 5
                  </span>
                </div>
                <p className="mt-3 text-base leading-relaxed text-ink">{review.text}</p>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:flex">
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => void decide(review, "aprobada")}
                    className="btn-accent h-11 px-4 text-sm"
                  >
                    <Check size={16} aria-hidden />
                    Aprobar y publicar
                  </button>
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => void decide(review, "rechazada")}
                    className="btn-secondary h-11 px-4 text-sm"
                  >
                    <X size={16} aria-hidden />
                    Rechazar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <form
        className="card-shadow grid gap-4 rounded-[10px] border border-ink/8 bg-smoke p-5 md:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <h2 className="font-display text-2xl text-ink">{editingId ? "Editar opinión" : "Nueva opinión"}</h2>

        <label className="text-sm text-clay">
          <FieldLabel required>Autor</FieldLabel>
          <input
            value={draft.author}
            onChange={(event) => setDraft({ ...draft, author: event.target.value })}
            className="mt-2 h-11 w-full rounded-[10px] border border-ink/15 bg-white px-3 text-ink"
            required
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-clay">
            <FieldLabel required>Puntuación</FieldLabel>
            <Select
              className="mt-2"
              value={String(draft.rating)}
              onValueChange={(v) => setDraft({ ...draft, rating: Number(v) })}
              options={ratingOptions}
              aria-label="Puntuación de 1 a 5"
            />
          </label>
          <label className="text-sm text-clay">
            <FieldLabel required>Fecha</FieldLabel>
            <DateField
              className="mt-2"
              value={draft.publishedAt}
              onChange={(publishedAt) => setDraft({ ...draft, publishedAt })}
            />
          </label>
        </div>

        <label className="text-sm text-clay">
          <FieldLabel required>Comentario</FieldLabel>
          <textarea
            value={draft.text}
            onChange={(event) => setDraft({ ...draft, text: event.target.value })}
            className="mt-2 min-h-24 w-full rounded-[10px] border border-ink/15 bg-white px-3 py-2 text-ink"
            required
          />
        </label>

        <Switch
          checked={draft.visible}
          onCheckedChange={(visible) => setDraft({ ...draft, visible })}
          label="Visible en el sitio"
          description="Si está apagado, la opinión no aparece en la página pública."
        />

        <div className="flex w-full gap-3 sm:justify-end">
          <button type="button" onClick={reset} className="btn-secondary h-11 min-w-0 flex-1 px-5 text-sm sm:flex-none">
            <X size={16} aria-hidden />
            Cancelar
          </button>
          <button type="submit" className="btn-accent h-11 min-w-0 flex-1 px-5 sm:flex-none">
            {editingId ? <Save size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
            {editingId ? "Guardar cambios" : "Publicar"}
          </button>
        </div>
      </form>

      <ul className="space-y-4">
        {listed.map((review) => (
          <li key={review.id} className="card-shadow rounded-[10px] border border-ink/8 bg-smoke p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="font-display text-xl leading-none text-ink">{review.author}</p>
              <span
                className={
                  review.visible
                    ? "shrink-0 rounded-full bg-emerald-600/10 px-2.5 py-1 text-xs font-semibold text-emerald-900"
                    : "shrink-0 rounded-full bg-ink/8 px-2.5 py-1 text-xs font-semibold text-clay"
                }
              >
                {review.visible ? "Visible" : "Oculta"}
              </span>
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-clay">
              <span className="inline-flex items-center gap-1 font-medium text-ink">
                <Star size={14} className="fill-gold text-gold" aria-hidden />
                {review.rating} de 5
              </span>
              <span className="text-ink/25" aria-hidden>
                ·
              </span>
              <time dateTime={review.publishedAt}>{review.publishedAt}</time>
            </p>
            <p className="mt-3 text-base leading-relaxed text-ink">{review.text}</p>
            <div className="mt-4 grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <button type="button" onClick={() => startEdit(review)} className="btn-secondary h-11 w-full px-4 text-sm sm:w-auto">
                <Pencil size={16} aria-hidden />
                Editar
              </button>
              <button
                type="button"
                onClick={() => void upsert({ ...review, visible: !review.visible })}
                className="btn-secondary h-11 w-full px-4 text-sm sm:w-auto"
              >
                {review.visible ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                {review.visible ? "Ocultar" : "Mostrar"}
              </button>
              <button
                type="button"
                onClick={() => {
                  void (async () => {
                    try {
                      await remove(review.id);
                      toast.success("Opinión eliminada", `Se quitó la opinión de ${review.author}.`);
                    } catch (err) {
                      toast.error(
                        "Opinión no eliminada",
                        err instanceof Error ? err.message : "No se pudo borrar",
                      );
                    }
                  })();
                }}
                className="col-span-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-terracotta/35 px-4 text-sm font-medium text-terracotta sm:col-span-1 sm:w-auto"
              >
                <Trash2 size={16} aria-hidden />
                Borrar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
