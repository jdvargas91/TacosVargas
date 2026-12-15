import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { ProductsProvider } from "@/context/ProductsContext";
import { ReviewsProvider } from "@/context/ReviewsContext";
import { SiteContentProvider } from "@/context/SiteContentContext";
import { ToastProvider } from "@/context/ToastContext";
import { CookieNotice } from "@/components/CookieNotice";
import { HashScroll } from "@/components/HashScroll";
import { OAuthCallbackRedirect } from "@/components/OAuthCallbackRedirect";
import { ConsentProvider } from "@/context/ConsentContext";
import { Home } from "@/pages/Home";
import { ProductDetail } from "@/pages/ProductDetail";
import { NotFound } from "@/pages/NotFound";
import { Privacidad } from "@/pages/Privacidad";
import { Terminos } from "@/pages/Terminos";

// Páginas privadas/operativas: no hacen falta para ver la portada ni las fichas (que sí van prerenderizadas).
const Pedido = lazy(() => import("@/pages/Pedido").then((m) => ({ default: m.Pedido })));
const MisPedidos = lazy(() => import("@/pages/MisPedidos").then((m) => ({ default: m.MisPedidos })));
const Sistema = lazy(() => import("@/pages/Sistema").then((m) => ({ default: m.Sistema })));
const Login = lazy(() => import("@/pages/Login").then((m) => ({ default: m.Login })));
const Cuenta = lazy(() => import("@/pages/Cuenta").then((m) => ({ default: m.Cuenta })));

function RouteFallback() {
  return (
    <div className="grid min-h-svh place-items-center bg-paper" role="status" aria-live="polite">
      <span className="sr-only">Cargando…</span>
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-ink/15 border-t-terracotta" aria-hidden />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SiteContentProvider>
        <ProductsProvider>
          <CartProvider>
            <ReviewsProvider>
              <ToastProvider>
                <BrowserRouter>
                  <ConsentProvider>
                  <HashScroll />
                  <OAuthCallbackRedirect />
                  <CookieNotice />
                  <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/producto/:id" element={<ProductDetail />} />
                    <Route path="/pedido" element={<Pedido />} />
                    <Route path="/pedir" element={<Navigate to="/pedido" replace />} />
                    <Route path="/mis-pedidos" element={<MisPedidos />} />
                    <Route path="/cuenta" element={<Cuenta />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/terminos" element={<Terminos />} />
                    <Route path="/privacidad" element={<Privacidad />} />
                    <Route path="/sistema" element={<Sistema />} />
                    <Route path="/sistema/:seccion" element={<Sistema />} />
                    <Route path="/admin" element={<Navigate to="/sistema" replace />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                  </Suspense>
                  </ConsentProvider>
                </BrowserRouter>
              </ToastProvider>
            </ReviewsProvider>
          </CartProvider>
        </ProductsProvider>
      </SiteContentProvider>
    </AuthProvider>
  );
}
