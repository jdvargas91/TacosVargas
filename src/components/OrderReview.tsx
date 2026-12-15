import { useId, useState } from "react";
import { CheckCircle2, Clock, ExternalLink, Send, Star } from "lucide-react";
import { REVIEW_MAX_CHARS, REVIEW_MIN_CHARS, submitOrderReview, type MyReview } from "@/lib/orderReviews";
import { cn } from "@/lib/cn";

const RATING_LABELS = ["Malo", "Regular", "Bien", "Muy bien", "Excelente"];

/** Opinión verificada: solo aparece en pedidos Pagados del propio cliente. */
export function OrderReview({
  orderId,
  userId,
  author,
  existing,
  onSubmitted,
}: {
  orderId: string;
  userId: string;
  author: string;
  existing: MyReview | undefined;
  onSubmitted: (review: MyReview) => void;
}) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const groupId = useId();
  const textId = useId();

  if (existing) {
    if (existing.status === "rechazada") return null;
    const published = existing.status === "aprobada";
    return (
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <p
          className={cn(
            "inline-flex items-center gap-2 rounded-[10px] border px-3 py-2 text-sm font-medium",
            published
              ? "border-emerald-600/25 bg-emerald-500/10 text-emerald-900"
              : "border-ink/10 bg-paper text-clay",
          )}
        >
          {published ? <CheckCircle2 size={16} aria-hidden /> : <Clock size={16} aria-hidden />}
          {published ? "Tu opinión ya está publicada. ¡Gracias!" : "Tu opinión está en revisión. Gracias por contarnos."}
        </p>
        <GoogleReviewLink label="Opinar también en Google" />
      </div>
    );
  }

  if (!open) {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-dashed border-ink/25 bg-paper/60 px-4 py-3">
        <p className="text-sm text-ink">¿Qué tal estuvo tu pedido? Tu opinión ayuda a otros clientes.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setOpen(true)} className="btn-secondary h-11 px-4 text-sm">
            <Star size={16} aria-hidden />
            Calificar mi pedido
          </button>
          <GoogleReviewLink label="Opinar en Google" />
        </div>
      </div>
    );
  }

  async function submit() {
    if (rating === 0) {
      setError("Elige de 1 a 5 estrellas.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSubmitted(await submitOrderReview({ userId, orderId, author, rating, text }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar tu opinión.");
      setBusy(false);
    }
  }

  return (
    <form
      className="mt-4 space-y-4 rounded-[10px] border border-ink/10 bg-paper/60 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      noValidate
    >
      <div>
        <p id={groupId} className="text-sm font-semibold text-ink">
          Tu calificación
        </p>
        <div role="radiogroup" aria-labelledby={groupId} className="mt-2 flex items-center gap-1">
          {RATING_LABELS.map((label, index) => {
            const value = index + 1;
            const active = value <= rating;
            return (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={rating === value}
                aria-label={`${value} ${value === 1 ? "estrella" : "estrellas"}: ${label}`}
                onClick={() => setRating(value)}
                className="grid h-11 w-11 place-items-center rounded-[10px] transition hover:bg-gold/15"
              >
                <Star
                  size={26}
                  strokeWidth={1.75}
                  className={active ? "fill-gold text-gold" : "text-clay"}
                  aria-hidden
                />
              </button>
            );
          })}
          <span className="ml-2 text-sm text-clay" aria-live="polite">
            {rating > 0 ? RATING_LABELS[rating - 1] : ""}
          </span>
        </div>
      </div>

      <div>
        <label htmlFor={textId} className="text-sm font-semibold text-ink">
          Cuéntanos cómo estuvo
        </label>
        <textarea
          id={textId}
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={REVIEW_MAX_CHARS}
          placeholder="Qué pediste, cómo te atendimos, qué volverías a pedir…"
          className="mt-2 min-h-28 w-full rounded-[10px] border border-ink/15 bg-white px-3 py-2 text-ink focus-visible:border-terracotta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/35"
        />
        <p className="mt-1 flex justify-between text-xs text-clay">
          <span>Mínimo {REVIEW_MIN_CHARS} letras. Se publica con tu nombre y la inicial del apellido: {author}.</span>
          <span className="tabular-nums">
            {text.length}/{REVIEW_MAX_CHARS}
          </span>
        </p>
      </div>

      {error ? (
        <p className="text-sm font-medium text-ember" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} disabled={busy} className="btn-secondary h-11 px-4 text-sm">
          Ahora no
        </button>
        <button type="submit" disabled={busy} className="btn-accent h-11 px-5 text-sm">
          <Send size={16} aria-hidden />
          {busy ? "Enviando…" : "Enviar opinión"}
        </button>
      </div>
    </form>
  );
}

function GoogleReviewLink({ label }: { label: string }) {
  return (
    <a
      href="/opinion"
      target="_blank"
      rel="noreferrer noopener"
      className="btn-secondary h-11 px-4 text-sm"
    >
      <ExternalLink size={16} aria-hidden />
      {label}
      <span className="sr-only"> (se abre en una pestaña nueva)</span>
    </a>
  );
}
