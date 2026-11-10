import { Facebook, Instagram, Mail, MapPin, MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandLogo } from "@/components/BrandLogo";
import { useConsent } from "@/context/ConsentContext";
import { useSiteContent } from "@/context/SiteContentContext";

function TikTokIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="currentColor">
      <path d="M14.5 3c.4 2.6 1.8 4.4 4.5 4.7v3.1c-1.5 0-2.9-.5-4.1-1.3v6.4c0 3.6-2.9 6.1-6.4 6.1S2 19.5 2 15.9c0-3.4 2.7-6 6.2-6.1v3.2c-1.6.1-2.9 1.4-2.9 3 0 1.7 1.3 3 3 3s3-1.4 3-3.1V3h3.2Z" />
    </svg>
  );
}

function prettyPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.length >= 10 ? digits.slice(-10) : digits;
  if (local.length !== 10) return phone;
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

const siteLinks = [
  { href: "/#inicio", label: "Inicio" },
  { href: "/#menu", label: "Menú" },
  { href: "/#quienes-somos", label: "Quiénes somos" },
  { href: "/#cocina", label: "Cocina" },
  { href: "/#galeria", label: "Galería" },
  { href: "/#resenas", label: "Reseñas" },
  { href: "/#ubicacion", label: "Ubicación" },
  { href: "/#contacto", label: "Contacto" },
];

export function Footer() {
  const { business } = useSiteContent();
  const { openSettings } = useConsent();
  const phoneLabel = prettyPhone(business.phone);
  const socials = [
    { href: business.socials.facebook, label: "Facebook", icon: Facebook },
    { href: business.socials.instagram, label: "Instagram", icon: Instagram },
    { href: business.socials.tiktok, label: "TikTok", icon: TikTokIcon },
  ].filter((social) => social.href && !social.href.endsWith("tiktok.com/") && social.href !== "https://www.tiktok.com/");

  return (
    <footer className="bg-carbon px-4 pb-10 pt-16 text-tortilla md:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-8 border-b border-tortilla/40 pb-10 md:flex-row md:items-end md:justify-between">
          <div className="max-w-[28rem]">
            <h2 className="font-display text-4xl text-tortilla md:text-5xl">Escríbenos</h2>
            <span className="mark" aria-hidden />
            <p className="mt-5 text-tortilla/80">
              Dudas, pedidos especiales y eventos. El recado sale cuando tú lo mandes, por WhatsApp o por correo.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a
              href={`https://wa.me/${business.whatsapp}`}
              className="btn-accent w-full sm:w-auto"
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={18} aria-hidden />
              WhatsApp · {phoneLabel}
            </a>
            <a href="/#contacto" className="btn-ghost w-full sm:w-auto">
              <Mail size={18} aria-hidden />
              Dejar un recado
            </a>
          </div>
        </div>

        <div className="grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <BrandLogo />
            <p className="mt-4 max-w-[24ch] text-sm text-tortilla/80">{business.slogan}</p>
            {socials.length > 0 ? (
              <ul className="mt-5 flex gap-2">
                {socials.map((social) => (
                  <li key={social.label}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={social.label}
                      className="grid h-11 w-11 place-items-center rounded-full bg-terracotta text-white transition hover:bg-[#dc5c38]"
                    >
                      <social.icon />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div>
            <p className="font-display text-xl text-tortilla">El local</p>
            <p className="mt-3 text-sm text-tortilla/80">{business.location.label}</p>
            {business.location.landmark ? (
              <p className="mt-2 text-sm text-tortilla/80">{business.location.landmark}</p>
            ) : null}
            <p className="mt-3 text-sm text-tortilla/80">
              {business.hours.days} · {business.hours.label}
            </p>
            {business.location.mapsUrl ? (
              <a
                href={business.location.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex h-11 items-center gap-2 text-sm font-semibold text-tortilla underline decoration-terracotta decoration-2 underline-offset-4"
              >
                <MapPin size={16} aria-hidden />
                Cómo llegar
              </a>
            ) : null}
          </div>

          <div>
            <p className="font-display text-xl text-tortilla">Para escribir</p>
            <p className="mt-3 text-sm text-tortilla/80">
              <a className="font-semibold text-tortilla hover:underline" href={`https://wa.me/${business.whatsapp}`}>
                WhatsApp {phoneLabel}
              </a>
            </p>
            <p className="mt-2 text-sm">
              <a className="break-all font-semibold text-tortilla hover:underline" href={`mailto:${business.email}`}>
                {business.email}
              </a>
            </p>
            <a
              href={`tel:+52${business.phone.replace(/\D/g, "").slice(-10)}`}
              className="mt-4 inline-flex h-11 items-center text-sm font-semibold text-tortilla underline decoration-terracotta decoration-2 underline-offset-4"
            >
              Llamar al local
            </a>
          </div>

          <nav aria-label="En el sitio">
            <p className="font-display text-xl text-tortilla">En el sitio</p>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
              {siteLinks.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="text-sm text-tortilla/80 hover:text-tortilla hover:underline">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="flex flex-col gap-3 border-t border-tortilla/40 pt-6 text-sm text-tortilla/80 sm:flex-row sm:items-center sm:justify-between">
          <p>
            {business.name} · {business.location.city}
          </p>
          <nav aria-label="Información legal" className="flex flex-wrap gap-x-4 gap-y-2">
            <Link to="/terminos" className="hover:text-tortilla hover:underline">
              Términos
            </Link>
            <Link to="/privacidad" className="hover:text-tortilla hover:underline">
              Privacidad
            </Link>
            <button type="button" onClick={openSettings} className="hover:text-tortilla hover:underline">
              Cookies
            </button>
          </nav>
        </div>
      </div>
    </footer>
  );
}
