import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { api } from "../lib/api";
import type { Session } from "@supabase/supabase-js";

interface MeProfile {
  profile: {
    id: string;
    email: string;
    preferred_currency: string;
    subscription_period: string | null;
    subscription_expires_at: string | null;
    tier?: "business" | "enterprise";
  };
  subscriptionActive: boolean;
  isSuperAdmin: boolean;
}

interface BusinessProfile {
  id: string;
  business_name: string;
  business_type: string | null;
  currency: string;
}

interface AuthContextValue {
  session: Session | null;
  profile: MeProfile["profile"] | null;
  subscriptionActive: boolean;
  business: BusinessProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<MeProfile["profile"] | null>(null);
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!session?.access_token) return;
    try {
      const me = await api<MeProfile>("/api/me", session.access_token);
      setProfile(me.profile);
      setSubscriptionActive(me.subscriptionActive);
    } catch {
      // token may be stale; keep last known state
    }
    try {
      const biz = await api<{ profile: BusinessProfile | null }>("/api/business/profile", session.access_token).catch(() => ({ profile: null }));
      setBusiness(biz.profile);
    } catch {
      setBusiness(null);
    }
  }, [session?.access_token]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const signIn = async (email: string, password: string): Promise<string | null> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setBusiness(null);
  };

  return (
    <AuthContext.Provider value={{ session, profile, subscriptionActive, business, loading, signIn, signOut, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
