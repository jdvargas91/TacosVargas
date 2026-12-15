import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "@/lib/supabase";

export type UserRole = "cliente" | "vendedor" | "admin";

const OAUTH_PENDING_KEY = "vargas_oauth_pending";

type AuthContextValue = {
  configured: boolean;
  loading: boolean;
  user: User | null;
  role: UserRole;
  isStaff: boolean;
  isAdmin: boolean;
  isVendedor: boolean;
  displayName: string | null;
  signInGoogle: (redirectTo: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function roleFromProfile(value: string | null | undefined): UserRole {
  if (value === "admin" || value === "vendedor" || value === "cliente") return value;
  return "cliente";
}

/** Solo tras un login OAuth pendiente: si caímos en / o /login, ir a /cuenta. */
function redirectPostLoginIfNeeded() {
  if (sessionStorage.getItem(OAUTH_PENDING_KEY) !== "1") return;
  const path = window.location.pathname;
  if (path === "/" || path === "/login") {
    window.location.replace("/cuenta");
  }
}

/** Páginas que se ven igual con o sin sesión: al salir no hace falta cambiar de página. */
function isPublicPath(path: string) {
  return path === "/" || path === "/terminos" || path === "/privacidad" || path.startsWith("/producto/");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // Mientras se cierra sesión desde una página privada no se actualiza el estado:
  // si no, la página (Mis pedidos, Cuenta, Sistema) mostraría el aviso "Continuar con Google" antes de salir.
  const leavingRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>("cliente");
  const [displayName, setDisplayName] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const client = supabase;

    async function sync(nextUser: User | null) {
      setUser(nextUser);
      if (!nextUser) {
        setRole("cliente");
        setDisplayName(null);
        setLoading(false);
        return;
      }

      const { data: claimed, error: claimError } = await client.rpc("claim_team_invite");
      if (!claimError && claimed && typeof claimed === "object" && "role" in claimed) {
        const profile = claimed as { role: string; display_name: string | null };
        setRole(roleFromProfile(profile.role));
        setDisplayName(profile.display_name);
        setLoading(false);
        return;
      }

      const { data } = await client
        .from("profiles")
        .select("role, display_name")
        .eq("user_id", nextUser.id)
        .maybeSingle();

      if (data) {
        setRole(roleFromProfile(data.role));
        setDisplayName(data.display_name);
      } else {
        const { data: staff } = await client.from("staff").select("user_id").eq("user_id", nextUser.id).maybeSingle();
        setRole(staff ? "admin" : "cliente");
        setDisplayName(
          typeof nextUser.user_metadata.full_name === "string"
            ? nextUser.user_metadata.full_name
            : nextUser.email ?? null,
        );
      }
      setLoading(false);
    }

    // getSession() espera initializePromise (incluye exchange PKCE de ?code=).
    void client.auth.getSession().then(({ data }) => {
      void sync(data.session?.user ?? null);
    });

    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" && leavingRef.current) return;
      void sync(session?.user ?? null);
      // Solo SIGNED_IN (OAuth recién hecho). INITIAL_SESSION en cada carga del home
      // no debe expulsar al staff de / hacia /cuenta.
      if (event === "SIGNED_IN" && session) {
        redirectPostLoginIfNeeded();
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const isStaff = role === "admin" || role === "vendedor";
  const isAdmin = role === "admin";
  const isVendedor = role === "vendedor";

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: supabaseConfigured,
      loading,
      user,
      role,
      isStaff,
      isAdmin,
      isVendedor,
      displayName,
      signInGoogle: async (redirectTo: string) => {
        if (!supabase) throw new Error("Supabase no está configurado");
        sessionStorage.setItem(OAUTH_PENDING_KEY, "1");
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo },
        });
        if (error) {
          sessionStorage.removeItem(OAUTH_PENDING_KEY);
          throw error;
        }
      },
      signOut: async () => {
        if (!supabase) return;
        sessionStorage.removeItem(OAUTH_PENDING_KEY);
        const leaving = !isPublicPath(window.location.pathname);
        leavingRef.current = leaving;
        try {
          await supabase.auth.signOut();
        } catch (error) {
          leavingRef.current = false;
          throw error;
        }
        // Desde una página privada se vuelve al inicio con una carga limpia, sin pasar por el aviso de acceso.
        if (leaving) window.location.replace("/");
      },
    }),
    [displayName, isAdmin, isStaff, isVendedor, loading, role, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}

export { OAUTH_PENDING_KEY };
