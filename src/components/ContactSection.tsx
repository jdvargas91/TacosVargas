import { useId, useRef, useState, type FormEvent } from "react";
import { Mail, MapPin, MessageCircle, Phone, UtensilsCrossed } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { FieldLabel } from "@/components/ui/FieldLabel";
import { useSiteContent } from "@/context/SiteContentContext";
import { isValidPersonName } from "@/lib/validation";
import { whatsappUrl } from "@/lib/whatsapp";

const fieldClass = "contact-field mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 text-ink";

const starters = [
  { id: "duda", label: "Una duda", text: "Tengo una duda: " },
  { id: "especial", label: "Pedido especial", text: "Quiero un pedido especial: " },
  { id: "evento", label: "Un evento", text: "Quiero reservar un evento: " },
] as const;

function prettyPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.length >= 10 ? digits.slice(-10) : digits;
  if (local.length !== 10) return phone;
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

function telHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.length >= 10 ? digits.slice(-10) : digits;
  return local ? `tel:+52${local}` : "";
}

function waDigits(whatsapp: string, phone: string) {
  const fromWa = whatsapp.replace(/\D/g, "");
  if (fromWa) return fromWa;
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("52") ? digits : `52${digits}`;
}

function nameError(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "Escribe tu nombre.";
  if (!isValidPersonName(trimmed)) return "Usa solo letras, mínimo dos.";
  return null;
}

function messageError(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "Escribe el recado.";
  if (trimmed.length < 8) return "Cuéntalo en una frase.";
  if (trimmed.length > 500) return "Recorta el recado a 500 caracteres.";
  return null;
}

function recado(name: string, message: string) {
  return `Hola, soy ${name.trim()}.\n\n${message.trim()}`;
}

function mailHref(email: string, name?: string, message?: string) {
  const subject = "Recado para Vargas Tacos";
  const body = name && message ? recado(name, message) : "";
  const query = body
    ? `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    : `subject=${encodeURIComponent(subject)}`;
  return `mailto:${email}?${query}`;
}

export function ContactSection() {
  const { business } = useSiteContent();
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<{ name?: string; message?: string }>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<"ok" | "error">("ok");
  const nameRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const nameId = useId();
  const messageId = useId();
  const nameErrId = useId();
  const messageErrId = useId();
  const noticeId = useId();

  const phoneLabel = prettyPhone(business.phone);
  const callHref = telHref(business.phone);
  const whatsapp = waDigits(business.whatsapp, business.phone);
  const email = business.email.trim();

  function validate() {
    const next = {
      name: nameError(name) ?? undefined,
      message: messageError(message) ?? undefined,
    };
    setErrors(next);
    if (next.name) nameRef.current?.focus();
    else if (next.message) messageRef.current?.focus();
    return !next.name && !next.message;
  }

  function sendWhatsapp() {
    setNotice(null);
    if (!validate()) return;
    if (!whatsapp) {
      setNoticeTone("error");
      setNotice("Falta el número de WhatsApp. Usa el teléfono o el correo.");
      return;
    }
    const opened = window.open(whatsappUrl(recado(name, message), whatsapp), "_blank", "noopener,noreferrer");
    setNoticeTone(opened ? "ok" : "error");
    setNotice(
      opened
        ? "WhatsApp se abrió con tu recado. Confírmalo para enviarlo."
        : "El navegador bloqueó WhatsApp. Permite ventanas emergentes e inténtalo de nuevo.",
    );
  }

  function sendMail() {
    setNotice(null);
    if (!validate()) return;
    if (!email) {
      setNoticeTone("error");
      setNotice("Falta el correo. Escríbenos por WhatsApp o por teléfono.");
      return;
    }
    window.location.href = mailHref(email, name, message);
    setNoticeTone("ok");
    setNotice("Tu correo se abrió con el recado. Envíalo desde ahí.");
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    sendWhatsapp();
  }

  function applyStarter(text: string) {
    setMessage((current) => {
      const trimmed = current.trim();
      const replaceable = trimmed.length === 0 || starters.some((starter) => starter.text.trim() === trimmed);
      return replaceable ? text : current;
    });
    setNotice(null);
    messageRef.current?.focus();
  }

  return (
    <section id="contacto" className="surface-grain px-4 py-24 md:px-6">
      <div className="mx-auto grid max-w-6xl items-start gap-14 lg:grid-cols-2">
        <Reveal className="min-w-0">
          <h2 className="font-display text-4xl text-ink md:text-5xl">Escríbenos</h2>
          <span className="mark" aria-hidden />
          <p className="mt-6 max-w-[65ch] text-clay">
            Una duda, un pedido especial o la reserva de un evento. Escríbela a la hora que quieras: sale por
            WhatsApp o por correo.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {whatsapp ? (
              <a href={`https://wa.me/${whatsapp}`} className="btn-accent w-full sm:w-auto" target="_blank" rel="noreferrer">
                <MessageCircle size={18} aria-hidden />
                WhatsApp · {phoneLabel}
              </a>
            ) : null}
            {callHref ? (
              <a href={callHref} className="btn-secondary w-full sm:w-auto">
                <Phone size={18} aria-hidden />
                Llamar · {phoneLabel}
              </a>
            ) : null}
            {email ? (
              <a href={mailHref(email)} className="btn-secondary w-full sm:w-auto">
                <Mail size={18} aria-hidden />
                Escribir al correo
              </a>
            ) : null}
          </div>

          <p className="mt-8 max-w-[65ch] text-sm text-clay">El pedido se recoge en el local.</p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {business.location.mapsUrl ? (
              <a href={business.location.mapsUrl} className="btn-secondary w-full sm:w-auto" target="_blank" rel="noreferrer">
                <MapPin size={18} aria-hidden />
                Cómo llegar
              </a>
            ) : null}
            <a href="#menu" className="btn-secondary w-full sm:w-auto">
              <UtensilsCrossed size={18} aria-hidden />
              Ver menú
            </a>
          </div>

          <dl className="mt-10 divide-y divide-ink/10 border-y border-ink/10">
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:gap-6">
              <dt className="w-28 shrink-0 text-sm font-semibold text-ink">El local</dt>
              <dd className="text-clay">
                <p>
                  {business.hours.days}
                  <span className="mx-1.5 text-ink/30" aria-hidden>
                    ·
                  </span>
                  {business.hours.label}
                </p>
                <p className="mt-1">El recado puedes dejarlo a cualquier hora. En ese horario se recoge en el local.</p>
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:gap-6">
              <dt className="w-28 shrink-0 text-sm font-semibold text-ink">WhatsApp</dt>
              <dd>
                {whatsapp ? (
                  <a
                    className="text-clay underline decoration-terracotta/50 underline-offset-4 hover:text-ember"
                    href={`https://wa.me/${whatsapp}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {phoneLabel}
                  </a>
                ) : (
                  <span className="text-clay">{phoneLabel}</span>
                )}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:gap-6">
              <dt className="w-28 shrink-0 text-sm font-semibold text-ink">Correo</dt>
              <dd>
                {email ? (
                  <a className="break-all text-clay underline decoration-terracotta/50 underline-offset-4 hover:text-ember" href={mailHref(email)}>
                    {email}
                  </a>
                ) : (
                  <span className="text-clay">Sin correo publicado</span>
                )}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:gap-6">
              <dt className="w-28 shrink-0 text-sm font-semibold text-ink">Local</dt>
              <dd className="text-clay">
                <p>{business.location.label}</p>
                {business.location.landmark ? <p className="mt-1">{business.location.landmark}</p> : null}
              </dd>
            </div>
          </dl>
        </Reveal>

        <Reveal className="min-w-0" delay={0.08}>
          <form
            onSubmit={onSubmit}
            className="card-shadow rounded-[16px] bg-smoke px-5 py-6 md:px-7 md:py-8"
            noValidate
          >
            <h3 className="font-display text-3xl text-ink">Deja tu recado</h3>
            <p className="mt-3 max-w-[65ch] text-sm text-clay">
              Escribe tu nombre y el mensaje. Si quieres, empieza por una de estas y luego cámbiala.
            </p>
            <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Empezar el recado">
              {starters.map((starter) => {
                const pressed = message.trim() === starter.text.trim() || message.startsWith(starter.text);
                return (
                  <button
                    key={starter.id}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => applyStarter(starter.text)}
                    className={`inline-flex h-11 items-center rounded-full border px-4 text-sm font-semibold ${
                      pressed
                        ? "border-terracotta bg-terracotta text-white"
                        : "border-ink/15 bg-white text-ink hover:border-ink/30"
                    }`}
                  >
                    {starter.label}
                  </button>
                );
              })}
            </div>

            <label className="mt-6 block text-sm text-clay" htmlFor={nameId}>
              <FieldLabel required>Nombre</FieldLabel>
              <input
                ref={nameRef}
                id={nameId}
                value={name}
                onChange={(event) => {
                  const value = event.target.value;
                  setName(value);
                  setNotice(null);
                  setErrors((current) => {
                    if (!current.name) return current;
                    const next = nameError(value);
                    return next ? { ...current, name: next } : { ...current, name: undefined };
                  });
                }}
                className={`${fieldClass} h-12`}
                autoComplete="name"
                maxLength={80}
                placeholder="Ana López"
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? nameErrId : undefined}
                required
              />
              {errors.name ? (
                <p id={nameErrId} className="mt-1 text-sm text-ember">
                  {errors.name}
                </p>
              ) : null}
            </label>

            <label className="mt-4 block text-sm text-clay" htmlFor={messageId}>
              <FieldLabel required>Recado</FieldLabel>
              <textarea
                ref={messageRef}
                id={messageId}
                value={message}
                onChange={(event) => {
                  const value = event.target.value;
                  setMessage(value);
                  setNotice(null);
                  setErrors((current) => {
                    if (!current.message) return current;
                    const next = messageError(value);
                    return next ? { ...current, message: next } : { ...current, message: undefined };
                  });
                }}
                className={`${fieldClass} min-h-32 py-3`}
                maxLength={500}
                placeholder="Quiero tacos para un cumpleaños, o tengo una duda del menú."
                aria-invalid={errors.message ? true : undefined}
                aria-describedby={errors.message ? messageErrId : undefined}
                required
              />
              {errors.message ? (
                <p id={messageErrId} className="mt-1 text-sm text-ember">
                  {errors.message}
                </p>
              ) : null}
              {message.length > 0 ? (
                <p className="mt-1 text-right text-xs tabular-nums text-clay">{message.length}/500</p>
              ) : null}
            </label>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <button type="submit" className="btn-accent w-full sm:w-auto">
                <MessageCircle size={18} aria-hidden />
                Mandar por WhatsApp
              </button>
              <button type="button" className="btn-secondary w-full sm:w-auto" onClick={sendMail}>
                <Mail size={18} aria-hidden />
                Mandar por correo
              </button>
            </div>
            <p className="mt-4 max-w-[65ch] text-sm text-clay">
              Se abre WhatsApp o tu app de correo con el texto. El envío lo confirmas ahí.
            </p>
            {notice ? (
              <p id={noticeId} role="status" className={`mt-3 text-sm ${noticeTone === "error" ? "text-ember" : "text-ink"}`}>
                {notice}
              </p>
            ) : null}
          </form>
        </Reveal>
      </div>
    </section>
  );
}
