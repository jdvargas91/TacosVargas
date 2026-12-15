import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Ban,
  Calendar,
  ExternalLink,
  CheckCircle2,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  MapPin,
  Maximize2,
  Package,
  PanelRightOpen,
  Plus,
  Receipt,
  Replace,
  Search,
  ShoppingBag,
  Store,
  Truck,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Select } from "@/components/ui/Select";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { formatMxn, formatOrderCode } from "@/lib/format";
import {
  ORDER_STATUS_MARK,
  ORDER_STATUS_RAIL,
  ORDER_STATUS_TONES,
  orderStatusLabel,
  orderStatusChoices,
  type OrderStatus,
} from "@/lib/orderStatus";
import { supabase, type OrderRow } from "@/lib/supabase";
import { cn } from "@/lib/cn";

type SourceFilter = "todos" | "web" | "mostrador";
type Period = "day" | "week" | "month" | "all";
type TabId = "proceso" | "entregado";

const PAGE_SIZE = 12;
const OPEN_COUNTER = new Set(["recibido", "en_preparacion"]);

const STATUS_ICONS: Record<OrderStatus, LucideIcon> = {
  recibido: Inbox,
  en_preparacion: Clock,
  en_camino: Truck,
  entregado: ShoppingBag,
  cancelado: Ban,
};

const TZ = "America/Mexico_City";
/** Colima/Manzanillo usan UTC-6 fijo (México ya no aplica horario de verano). */
const MX_OFFSET = "-06:00";

function groupOf(order: OrderRow): TabId {
  if (order.status === "entregado") return "entregado";
  return "proceso";
}

function mexicoTodayIso() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Instante UTC del inicio del período seleccionado (en hora de México). */
function periodStart(period: Period): Date | null {
  if (period === "all") return null;
  const iso = mexicoTodayIso();
  const [y, m, d] = iso.split("-").map(Number);
  if (period === "day") return new Date(`${iso}T00:00:00${MX_OFFSET}`);
  if (period === "month") {
    const mm = String(m).padStart(2, "0");
    return new Date(`${y}-${mm}-01T00:00:00${MX_OFFSET}`);
  }
  // Semana: lunes como inicio.
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const delta = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(Date.UTC(y, m - 1, d + delta));
  const ys = monday.getUTCFullYear();
  const ms = String(monday.getUTCMonth() + 1).padStart(2, "0");
  const ds = String(monday.getUTCDate()).padStart(2, "0");
  return new Date(`${ys}-${ms}-${ds}T00:00:00${MX_OFFSET}`);
}

const sourceFilterOptions = [
  { value: "todos", label: "Web y mostrador" },
  { value: "web", label: "Solo web" },
  { value: "mostrador", label: "Solo mostrador" },
];

const periodOptions: { id: Period; label: string }[] = [
  { id: "day", label: "Día" },
  { id: "week", label: "Semana" },
  { id: "month", label: "Mes" },
  { id: "all", label: "Todos" },
];

const tabMeta: { id: TabId; label: string; icon: typeof ChefHat }[] = [
  { id: "proceso", label: "En proceso", icon: ChefHat },
  { id: "entregado", label: "Pagados", icon: CheckCircle2 },
];

export function PedidosPanel() {
  const toast = useToast();
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [tab, setTab] = useState<TabId>("proceso");
  const [period, setPeriod] = useState<Period>("day");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("todos");
  const [nameQuery, setNameQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderRow | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [payingId, setPayingId] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error: queryError }) => {
        if (queryError) setError(queryError.message);
        else setOrders((data as OrderRow[]) ?? []);
      });
  }, []);

  useEffect(() => {
    if (!lightboxUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxUrl(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxUrl]);

  const nameNeedle = nameQuery.trim().toLowerCase();

  // Base: filtros de origen y nombre (comunes a todas las pestañas).
  const base = useMemo(
    () =>
      orders.filter((order) => {
        if (order.status === "cancelado") return false;
        const bySource = sourceFilter === "todos" || (order.source ?? "web") === sourceFilter;
        const byName =
          !nameNeedle || (order.customer_name ?? "").toLowerCase().includes(nameNeedle);
        return bySource && byName;
      }),
    [orders, sourceFilter, nameNeedle],
  );

  // El filtro de período solo aplica a pedidos entregados.
  // Los pedidos en proceso son "en vivo" y se muestran siempre.
  const start = useMemo(() => periodStart(period), [period]);
  const inPeriod = (order: OrderRow) => !start || new Date(order.created_at) >= start;

  const counts = useMemo(() => {
    const acc: Record<TabId, number> = { proceso: 0, entregado: 0 };
    for (const order of base) {
      const g = groupOf(order);
      if (g !== "proceso" && !inPeriod(order)) continue;
      acc[g] += 1;
    }
    return acc;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, start]);

  const visible = base.filter((order) => {
    if (groupOf(order) !== tab) return false;
    if (tab !== "proceso" && !inPeriod(order)) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [tab, period, sourceFilter, nameNeedle]);

  async function markPaid(id: string) {
    setPayingId(id);
    await updateStatus(id, "entregado");
    setPayingId(null);
  }

  async function confirmCancelOrder() {
    if (!supabase || !cancelTarget) return;
    const id = cancelTarget.id;
    const previous = orders.find((item) => item.id === id) ?? cancelTarget;
    if (previous.status === "entregado") {
      toast.error("Pedido no cancelado", "Un pedido Pagado no se puede cancelar.");
      setCancelTarget(null);
      return;
    }
    setCancellingId(id);
    const { error: rpcError } = await supabase.rpc("staff_cancel_order", { p_order_id: id });
    if (rpcError) {
      const missing = /could not find the function|PGRST202|schema cache/i.test(rpcError.message);
      if (!missing) {
        setError(rpcError.message);
        toast.error("Pedido no cancelado", rpcError.message);
        setCancellingId(null);
        return;
      }
      // Fallback si aún no está el RPC: cancela el estado y, si hay permiso, restaura stock.
      const { error: updateError } = await supabase.from("orders").update({ status: "cancelado" }).eq("id", id);
      if (updateError) {
        setError(updateError.message);
        toast.error("Pedido no cancelado", updateError.message);
        setCancellingId(null);
        return;
      }
      for (const item of previous.items ?? []) {
        if (!item?.id || !item.qty) continue;
        await supabase.rpc("adjust_product_stock", {
          p_product_id: item.id,
          p_delta: item.qty,
          p_reason: "Cancelación de pedido",
        });
      }
    }
    setOrders((current) => current.map((item) => (item.id === id ? { ...item, status: "cancelado" } : item)));
    toast.success("Pedido cancelado", "El pedido salió de proceso y el stock volvió al menú.");
    setCancellingId(null);
    setCancelTarget(null);
  }

  async function updateStatus(id: string, status: OrderRow["status"]) {
    if (!supabase) return;
    const previous = orders.find((item) => item.id === id);
    if (status === "cancelado") {
      if (previous) setCancelTarget(previous);
      return;
    }

    const { error: updateError } = await supabase.from("orders").update({ status }).eq("id", id);
    if (updateError) {
      setError(updateError.message);
      toast.error("Pedido no actualizado", updateError.message);
      return;
    }
    const nextGroup = previous ? groupOf({ ...previous, status }) : null;
    const moved = previous != null && nextGroup !== groupOf(previous);
    setOrders((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));
    toast.success(
      "Pedido actualizado",
      moved
        ? `Estado: ${orderStatusLabel(status, previous?.source)}. Ahora está en ${nextGroup === "entregado" ? "Pagados" : "En proceso"}.`
        : `Estado: ${orderStatusLabel(status, previous?.source)}.`,
    );
  }

  async function uploadProof(orderId: string, file: File, replacing = false) {
    if (!supabase || !user) return;
    if (!file.type.startsWith("image/")) {
      toast.error(replacing ? "Comprobante no cambiado" : "Comprobante no subido", "Usa una imagen JPG o PNG.");
      return;
    }
    setUploadingId(orderId);
    setError(null);
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${user.id}/${orderId}-${Date.now()}.${ext}`;
    const { error: upError } = await supabase.storage.from("payment-proofs").upload(path, file, {
      contentType: file.type || "image/jpeg",
    });
    if (upError) {
      setError(upError.message);
      toast.error(replacing ? "Comprobante no cambiado" : "Comprobante no subido", upError.message);
      setUploadingId(null);
      return;
    }
    const { data: pub } = supabase.storage.from("payment-proofs").getPublicUrl(path);
    const { error: updateError } = await supabase
      .from("orders")
      .update({ payment_proof_url: pub.publicUrl })
      .eq("id", orderId);
    if (updateError) {
      setError(updateError.message);
      toast.error(replacing ? "Comprobante no cambiado" : "Comprobante no guardado", updateError.message);
      setUploadingId(null);
      return;
    }
    setOrders((current) =>
      current.map((item) => (item.id === orderId ? { ...item, payment_proof_url: pub.publicUrl } : item)),
    );
    toast.success(
      replacing ? "Comprobante actualizado" : "Comprobante guardado",
      "La foto quedó guardada en el pedido.",
    );
    setUploadingId(null);
  }

  const order = orders.find((item) => item.id === selectedId) ?? null;
  const selected = order;
  const isCounter = order?.source === "mostrador";
  const canEditCounter = Boolean(order && isCounter && OPEN_COUNTER.has(order.status));
  const code = order ? formatOrderCode(order.order_number, order.id) : "";
  const customerName = order?.customer_name?.trim() || "Sin nombre";
  const hasProof = Boolean(order?.payment_proof_url);
  const flow = order ? orderStatusChoices(order.source, order.status) : [];
  const statusValues = order ? (flow.includes(order.status) ? flow : [order.status, ...flow]) : [];
  const statusOptions = statusValues.map((status) => ({ value: status, label: orderStatusLabel(status, order?.source) }));
  const StatusIcon = order ? STATUS_ICONS[order.status] : Inbox;
  const isPaid = order?.status === "entregado";
  const isCancelled = order?.status === "cancelado";
  const needsAttention = Boolean(order) && !isPaid && !isCancelled;
  const canCancel = needsAttention;

  return (
    <div className="mt-2 space-y-5 px-1">
      {error ? <p className="text-ember">{error}</p> : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
      <Link
        to="/sistema/mostrador"
        style={{ boxShadow: "none" }}
        className="btn-accent order-first h-12 shrink-0 sm:order-last sm:h-auto"
      >
        <Plus size={18} aria-hidden />
        Añadir pedido
      </Link>
      {/* Pestañas por estado */}
      <div
        className="flex min-w-0 flex-1 gap-1 rounded-[10px] border border-ink/10 bg-paper/80 p-1"
        role="tablist"
        aria-label="Agrupar pedidos"
      >
        {tabMeta.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[9px] px-3 text-sm font-semibold transition",
                active ? "bg-terracotta text-white shadow-sm" : "text-clay hover:bg-ink/5 hover:text-ink",
              )}
            >
              <Icon size={16} aria-hidden />
              <span className="truncate">{item.label}</span>
              <span
                className={cn(
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums",
                  active ? "bg-white/25 text-white" : "bg-terracotta/15 text-ember",
                )}
              >
                {counts[item.id]}
              </span>
            </button>
          );
        })}
      </div>
      </div>

      {/* Filtros */}
      <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-2 lg:flex lg:flex-wrap">
        <div className="block min-w-0 text-sm text-clay lg:min-w-[12rem] lg:max-w-xs lg:flex-1">
          <span className="mb-2 block font-medium text-ink/80">Cliente</span>
          <label className="relative block">
            <span className="sr-only">Buscar por nombre de cliente</span>
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-clay"
              aria-hidden
            />
            <input
              value={nameQuery}
              onChange={(e) => setNameQuery(e.target.value)}
              placeholder="Buscar por nombre…"
              className="h-11 w-full rounded-[10px] border border-ink/15 bg-white pl-10 pr-3 text-ink focus-visible:border-terracotta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/35"
            />
          </label>
        </div>
        <div className="block min-w-0 text-sm text-clay lg:w-56">
          <span className="mb-2 block font-medium text-ink/80" aria-hidden>Origen</span>
          <Select
            value={sourceFilter}
            onValueChange={(v) => setSourceFilter(v as SourceFilter)}
            options={sourceFilterOptions}
            aria-label="Filtrar por origen"
          />
        </div>
      </div>

      {/* Filtro de período (solo histórico) */}
      {tab !== "proceso" ? (
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex flex-wrap gap-1 rounded-[10px] border border-ink/10 bg-paper/80 p-1"
            role="group"
            aria-label="Filtrar por período"
          >
            {periodOptions.map((opt) => {
              const active = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPeriod(opt.id)}
                  className={cn(
                    "h-11 rounded-[7px] px-3 text-sm font-semibold transition",
                    active ? "bg-ink text-paper shadow-sm" : "text-clay hover:bg-ink/5 hover:text-ink",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="text-sm text-clay">
            {visible.length} pedido{visible.length === 1 ? "" : "s"}
          </p>
        </div>
      ) : (
        <p className="text-sm text-clay">
          {visible.length} pedido{visible.length === 1 ? "" : "s"} en vivo
        </p>
      )}

      {visible.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-ink/15 bg-smoke/60 px-6 py-12 text-center">
          <Package className="mx-auto text-clay" size={28} aria-hidden />
          <p className="mt-3 text-clay">
            {tab === "proceso" ? "No hay pedidos en curso ahora mismo." : "No hay pedidos en este período."}
          </p>
          {tab === "proceso" ? (
            <Link to="/sistema/mostrador" className="btn-accent mt-4 h-11">
              <Plus size={16} aria-hidden />
              Añadir pedido
            </Link>
          ) : null}
        </div>
      ) : null}

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {pageItems.map((order) => {
          const code = formatOrderCode(order.order_number, order.id);
          const customerName = order.customer_name?.trim() || "Sin nombre";
          const StatusIcon = STATUS_ICONS[order.status];
          const needsAttention = order.status !== "entregado" && order.status !== "cancelado";
          const time = new Date(order.created_at).toLocaleTimeString("es-MX", {
            hour: "numeric",
            minute: "2-digit",
          });
          const count = order.items.reduce((sum, item) => sum + (item.qty ?? 0), 0);
          return (
            <li key={order.id} className="order-card relative flex min-w-0 flex-col overflow-hidden rounded-[10px] bg-smoke">
              <span
                className={cn("absolute inset-y-0 left-0 z-10 w-1.5", ORDER_STATUS_RAIL[order.status])}
                aria-hidden
              />
              {/* Atajo con el mouse; el botón "Detalles" de abajo es el acceso para teclado y lector de pantalla. */}
              <div
                onClick={() => setSelectedId(order.id)}
                className="relative flex w-full flex-1 cursor-pointer flex-col py-3 pl-4 pr-3 text-left transition hover:bg-paper"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="line-clamp-2 min-h-[2.6rem] min-w-0 text-lg font-bold leading-tight text-ink md:min-h-[3rem] md:text-xl">
                    {customerName}
                  </span>
                  {order.source === "mostrador" && needsAttention ? (
                    <Link
                      to={`/sistema/mostrador?edit=${order.id}`}
                      onClick={(event) => event.stopPropagation()}
                      aria-label={`Abrir en mostrador el pedido ${code} de ${customerName}`}
                      className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[8px] border border-ink/15 bg-white px-2.5 text-sm font-semibold text-ink transition hover:border-ink/30 hover:bg-paper"
                    >
                      <ExternalLink size={14} aria-hidden />
                      Abrir
                    </Link>
                  ) : null}
                </span>
                <span className="mt-1.5 text-2xl font-extrabold tabular-nums leading-none text-ember md:text-[1.7rem]">
                  {formatMxn(order.total_cents)}
                </span>
                <span className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-[6px] border px-1.5 py-0.5 text-xs font-semibold",
                      ORDER_STATUS_TONES[order.status],
                      needsAttention && order.status === "recibido" && order.source !== "mostrador" && "status-attention",
                    )}
                  >
                    <StatusIcon size={12} aria-hidden />
                    {orderStatusLabel(order.status, order.source)}
                  </span>
                  <span className="text-xs font-medium tabular-nums text-clay">{code}</span>
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-xs text-clay">
                  {order.source === "mostrador" ? <Store size={11} aria-hidden /> : null}
                  <span className="truncate">
                    {order.source === "mostrador" ? "Mostrador" : "Web"} · {time} · {count} art.
                  </span>
                </span>
              </div>
              <div className="mx-3 mb-3 ml-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedId(order.id)}
                  aria-haspopup="dialog"
                  aria-label={`Ver detalles del pedido ${code} de ${customerName}, ${formatMxn(order.total_cents)}, ${orderStatusLabel(order.status, order.source)}`}
                  className={cn(
                    "inline-flex h-11 items-center justify-center gap-1.5 rounded-[8px] border border-ink/15 bg-white px-3 text-sm font-semibold text-ink transition hover:border-ink/30 hover:bg-paper",
                    needsAttention ? "shrink-0" : "flex-1",
                  )}
                >
                  <PanelRightOpen size={16} aria-hidden />
                  Detalles
                </button>
                {needsAttention ? (
                  <button
                    type="button"
                    disabled={payingId === order.id}
                    onClick={() => void markPaid(order.id)}
                    aria-label={`Marcar como pagado el pedido ${code} de ${customerName}`}
                    className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-emerald-600/40 bg-emerald-500/12 px-2 text-sm font-bold text-emerald-900 transition hover:border-emerald-600 hover:bg-emerald-500/25 disabled:opacity-60"
                  >
                    <CheckCircle2 size={16} aria-hidden />
                    <span className="truncate">{payingId === order.id ? "Guardando…" : "Marcar pagado"}</span>
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {totalPages > 1 ? (
        <nav className="flex items-center justify-between gap-3" aria-label="Paginación de pedidos">
          <button
            type="button"
            onClick={() => setPage(currentPage - 1)}
            disabled={currentPage === 1}
            className="btn-secondary h-11 px-3 text-sm"
          >
            <ChevronLeft size={16} aria-hidden />
            Anterior
          </button>
          <p className="text-sm text-clay" aria-live="polite">
            Página <span className="font-bold text-ink">{currentPage}</span> de {totalPages}
            <span className="hidden sm:inline"> · {visible.length} pedidos</span>
          </p>
          <button
            type="button"
            onClick={() => setPage(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="btn-secondary h-11 px-3 text-sm"
          >
            Siguiente
            <ChevronRight size={16} aria-hidden />
          </button>
        </nav>
      ) : null}

      {selected && order ? (
        <OrderDrawer label={`Pedido ${code} de ${customerName}`} onClose={() => setSelectedId(null)}>
          {/* Identidad del pedido: nombre, precio y folio */}
          <header className="border-b border-ink/10 bg-paper py-5 pl-6 pr-16">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={cn("grid h-10 w-10 place-items-center rounded-[10px]", ORDER_STATUS_MARK[order.status])}
                aria-hidden
              >
                <StatusIcon size={20} strokeWidth={2} />
              </span>
              <p className="font-display text-3xl leading-none tracking-wide text-ink">{code}</p>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-sm font-semibold",
                  isCounter ? "border-ember/30 bg-ember/10 text-ember" : "border-ink/15 bg-white text-clay",
                )}
              >
                {isCounter ? <Store size={13} aria-hidden /> : null}
                {isCounter ? "Mostrador" : "Web"}
              </span>
            </div>
            <p className="mt-4 break-words text-3xl font-extrabold leading-[1.1] text-ink">{customerName}</p>
            <p className="mt-3 inline-flex items-center gap-2 text-base text-clay">
              <Calendar size={16} aria-hidden />
              {new Date(order.created_at).toLocaleString("es-MX", { dateStyle: "long", timeStyle: "short" })}
            </p>
          </header>

          {/* Estado */}
          <section
            className={cn(
              "border-b px-6 py-4",
              isPaid
                ? "border-emerald-600/25 bg-emerald-500/18"
                : needsAttention
                  ? "border-ember/40 bg-ember/15"
                  : "border-ink/10 bg-ink/[0.04]",
            )}
          >
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className={cn("text-base font-bold", isPaid ? "text-emerald-800" : needsAttention ? "text-ember" : "text-clay")}>
                Estado del pedido
              </h3>
              {needsAttention ? <p className="text-sm text-clay">Para cerrarlo, elige Pagado</p> : null}
            </div>
            <Select
              value={statusValues.includes(order.status) ? order.status : statusValues[0]}
              onValueChange={(v) => void updateStatus(order.id, v as OrderRow["status"])}
              options={statusOptions}
              disabled={isCancelled}
              aria-label={
                needsAttention
                  ? `Estado del pedido ${code}. Para cerrarlo elige Pagado.`
                  : `Estado del pedido ${code}`
              }
              triggerClassName={cn(
                "h-14 bg-white text-base font-semibold text-ink",
                isPaid
                  ? "border-emerald-600/45 hover:border-emerald-600"
                  : needsAttention
                    ? "border-ember/55 hover:border-ember"
                    : "border-ink/15 hover:border-ink/25",
              )}
            />
          </section>

          {/* Artículos */}
          <section className="px-6 py-5">
            <h3 className="flex items-center gap-2 text-base font-bold text-ink">
              Artículos
              <span className="inline-flex items-center gap-1 text-sm font-medium text-clay">
                <MapPin size={14} aria-hidden />
                Recoger en el local
              </span>
            </h3>
            <ul className="mt-3 overflow-hidden rounded-[10px] border border-ink/10 bg-paper/70">
              {order.items.map((item, idx) => (
                <li
                  key={`${order.id}-${item.id}-${idx}`}
                  className="flex items-center gap-3 border-b border-ink/10 px-3.5 py-3 last:border-b-0"
                >
                  <span className="w-9 shrink-0 text-lg font-extrabold tabular-nums text-ink">{item.qty}×</span>
                  <span className="min-w-0 flex-1 text-lg font-semibold leading-snug text-ink">{item.name}</span>
                  {item.tortillas || item.size || item.flavor ? (
                    <span className="flex shrink-0 flex-wrap justify-end gap-1">
                      {item.tortillas ? (
                        <span className="rounded-full border border-terracotta/25 bg-gold/15 px-2 py-0.5 text-xs font-semibold text-ink">
                          {item.tortillas} tort.
                        </span>
                      ) : null}
                      {item.flavor ? (
                        <span className="rounded-full border border-terracotta/25 bg-gold/15 px-2 py-0.5 text-xs font-semibold text-ink">
                          {item.flavor}
                        </span>
                      ) : null}
                      {item.size ? (
                        <span className="rounded-full border border-terracotta/25 bg-gold/15 px-2 py-0.5 text-xs font-semibold text-ink">
                          {item.size === "grande" ? "Grande" : "Chica"}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-baseline justify-between text-lg">
              <span className="font-medium text-clay">Total</span>
              <span className="text-4xl font-extrabold tabular-nums text-ember">{formatMxn(order.total_cents)}</span>
            </p>
          </section>

          {/* Comprobante */}
          <section className="border-t border-ink/10 px-6 py-5">
            <h3 className="flex items-center gap-2 text-base font-bold text-ink">
              <Receipt size={18} aria-hidden />
              Comprobante
              <span className="text-sm font-medium text-clay">opcional si pagó por transferencia</span>
            </h3>
            {hasProof ? (
              <div className="mt-3 flex items-stretch gap-3 rounded-[10px] border-2 border-dashed border-ink/25 bg-paper/60 p-3">
                <button
                  type="button"
                  onClick={() => setLightboxUrl(order.payment_proof_url!)}
                  className="group relative h-28 w-28 shrink-0 overflow-hidden rounded-[8px] border border-ink/10 bg-white"
                  aria-label="Ampliar comprobante de pago"
                >
                  <img
                    src={order.payment_proof_url!}
                    alt="Comprobante de pago"
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                  <span className="absolute inset-0 grid place-items-center bg-carbon/0 transition group-hover:bg-carbon/45">
                    <Maximize2 size={20} className="text-white opacity-0 transition group-hover:opacity-100" aria-hidden />
                  </span>
                </button>
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                  <p className="text-base font-semibold text-ink">Comprobante guardado</p>
                  <label
                    className={cn(
                      "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-ink/15 bg-white px-3 text-sm font-semibold text-ink transition hover:border-ink/30 focus-within:ring-2 focus-within:ring-terracotta/40",
                      uploadingId === order.id && "pointer-events-none opacity-60",
                    )}
                  >
                    <Replace size={16} aria-hidden />
                    {uploadingId === order.id ? "Cambiando…" : "Cambiar foto"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={uploadingId === order.id}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void uploadProof(order.id, file, true);
                      }}
                    />
                  </label>
                </div>
              </div>
            ) : (
              <label
                className={cn(
                  "mt-3 flex h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-ink/30 bg-paper/60 px-4 text-center transition hover:border-terracotta hover:bg-terracotta/5 focus-within:border-terracotta focus-within:ring-2 focus-within:ring-terracotta/40",
                  uploadingId === order.id && "pointer-events-none opacity-60",
                )}
              >
                <Upload size={28} className="text-clay" aria-hidden />
                <span className="text-lg font-bold text-ink">
                  {uploadingId === order.id ? "Subiendo…" : "Subir comprobante"}
                </span>
                <span className="text-sm text-clay">Toca para elegir una foto JPG, PNG o WebP</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={uploadingId === order.id}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void uploadProof(order.id, file);
                  }}
                />
              </label>
            )}
          </section>

          {/* Acciones fijas al pie */}
          {canCancel || canEditCounter ? (
            <footer className="sticky bottom-0 mt-auto flex gap-3 border-t border-ink/10 bg-smoke px-6 py-4">
              {canCancel ? (
                <button
                  type="button"
                  disabled={cancellingId === order.id}
                  onClick={() => setCancelTarget(order)}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[10px] border border-terracotta/40 bg-white px-4 text-base font-semibold text-ember transition hover:border-terracotta hover:bg-terracotta/5 disabled:opacity-50"
                >
                  <Ban size={18} aria-hidden />
                  {cancellingId === order.id ? "Cancelando…" : "Cancelar"}
                </button>
              ) : null}
              {canEditCounter ? (
                <Link
                  to={`/sistema/mostrador?edit=${order.id}`}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[10px] border border-ink/20 bg-white px-4 text-base font-semibold text-ink transition hover:border-ink/40 hover:bg-paper"
                >
                  <ExternalLink size={18} aria-hidden />
                  Abrir
                </Link>
              ) : null}
            </footer>
          ) : null}
        </OrderDrawer>
      ) : null}

      {/* Lightbox del comprobante */}
      {lightboxUrl ? (
        <div
          className="fixed inset-0 z-[70] grid place-items-center bg-carbon/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Comprobante en tamaño completo"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => setLightboxUrl(null)}
            className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full border border-white/30 text-white transition hover:bg-white/10"
          >
            <X size={20} />
          </button>
          <img
            src={lightboxUrl}
            alt="Comprobante de pago"
            className="max-h-[88vh] max-w-full rounded-xl object-contain shadow-[0_24px_60px_rgb(0_0_0_/0.5)]"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancelar pedido"
        body={
          cancelTarget
            ? `¿Seguro que quieres cancelar el pedido ${formatOrderCode(cancelTarget.order_number, cancelTarget.id)}? Esta acción no se puede deshacer.`
            : "¿Seguro que quieres cancelar este pedido? Esta acción no se puede deshacer."
        }
        confirmLabel="Sí, cancelar"
        cancelLabel="Volver"
        busy={Boolean(cancelTarget && cancellingId === cancelTarget.id)}
        onCancel={() => {
          if (!cancellingId) setCancelTarget(null);
        }}
        onConfirm={() => void confirmCancelOrder()}
      />
    </div>
  );
}


function OrderDrawer({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-40">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Cerrar detalle"
        className="absolute inset-0 bg-carbon/45"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="drawer-in @container absolute inset-y-0 right-0 flex w-[min(30rem,100vw)] flex-col overflow-y-auto border-l border-ink/10 bg-smoke shadow-[-12px_0_40px_rgb(30_23_16_/0.18)]"
      >
        <button
          ref={closeRef}
          type="button"
          aria-label="Cerrar detalle"
          onClick={onClose}
          className="absolute right-3 top-3 z-20 grid h-11 w-11 place-items-center rounded-full border border-ink/15 bg-white text-ink transition hover:border-ink/30"
        >
          <X size={18} aria-hidden />
        </button>
        {children}
      </aside>
    </div>
  );
}
