"use server";

import { redirect } from "next/navigation";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { getCustomerUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ensureReferralCode, recordReferral } from "@/lib/loyalty-server";
import { getSiteUrl, localePath } from "@/lib/site";
import { eq } from "drizzle-orm";

type AuthLocale = "es" | "en";

function localeOf(value: FormDataEntryValue | null): AuthLocale {
  return value === "en" ? "en" : "es";
}

function text(value: FormDataEntryValue | null): string {
  return String(value ?? "").trim();
}

function nextPath(value: FormDataEntryValue | null): string {
  const next = text(value);
  return next.startsWith("/") && !next.startsWith("//") ? next : "/cuenta";
}

function withQuery(path: string, params: Record<string, string>) {
  const search = new URLSearchParams(params).toString();
  return search ? `${path}?${search}` : path;
}

function authError(code: string | undefined, fallback: string) {
  if (!code) return fallback;
  if (code === "user_already_exists" || code === "email_exists") {
    return "email_taken";
  }
  if (code === "weak_password") return "weak_password";
  if (code === "over_email_send_rate_limit") return "rate_limit";
  return fallback;
}

export async function signUpCustomer(formData: FormData) {
  const locale = localeOf(formData.get("locale"));
  const next = nextPath(formData.get("next"));
  const fullName = text(formData.get("fullName"));
  const email = text(formData.get("email")).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const base = localePath(locale, "/cuenta/registro");
  const current = await getCustomerUser();

  if (current) redirect(localePath(locale, next));

  if (!fullName || !email || password.length < 8) {
    redirect(withQuery(base, { error: "missing", next }));
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, locale },
      emailRedirectTo: `${getSiteUrl()}${localePath(locale, "/cuenta/verificar")}`,
    },
  });

  if (error) {
    redirect(
      withQuery(base, {
        error: authError(error.code, "signup"),
        next,
      }),
    );
  }

  // Supabase devuelve un usuario sin identidades cuando el email ya existe.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    redirect(withQuery(base, { error: "email_taken", next }));
  }

  if (data.user) {
    try {
      await recordReferral(data.user.id, text(formData.get("ref")));
      await ensureReferralCode(data.user.id);
    } catch (referralError) {
      // Un fallo del programa de referidos nunca debe bloquear la cuenta.
      console.error("[signUpCustomer:referral]", referralError);
    }
  }

  if (data.session) {
    redirect(localePath(locale, next));
  }

  redirect(
    withQuery(localePath(locale, "/cuenta/verificar"), {
      email,
      next,
      sent: "1",
    }),
  );
}

export async function verifyCustomerCode(formData: FormData) {
  const locale = localeOf(formData.get("locale"));
  const next = nextPath(formData.get("next"));
  const email = text(formData.get("email")).toLowerCase();
  const token = text(formData.get("token"));
  const base = localePath(locale, "/cuenta/verificar");

  if (!email || !/^\d{6}$/.test(token)) {
    redirect(withQuery(base, { email, error: "code", next }));
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: "signup",
  });

  if (error) {
    redirect(withQuery(base, { email, error: "code", next }));
  }

  redirect(localePath(locale, next));
}

export async function resendCustomerCode(formData: FormData) {
  const locale = localeOf(formData.get("locale"));
  const next = nextPath(formData.get("next"));
  const email = text(formData.get("email")).toLowerCase();
  const base = localePath(locale, "/cuenta/verificar");

  if (!email) redirect(withQuery(base, { error: "missing", next }));

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${getSiteUrl()}${localePath(locale, "/cuenta/verificar")}`,
    },
  });

  redirect(
    withQuery(base, {
      email,
      next,
      sent: error ? "0" : "1",
      ...(error ? { error: "resend" } : {}),
    }),
  );
}

export async function signInCustomer(formData: FormData) {
  const locale = localeOf(formData.get("locale"));
  const next = nextPath(formData.get("next"));
  const email = text(formData.get("email")).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const base = localePath(locale, "/cuenta");

  if (!email || !password) {
    redirect(withQuery(base, { error: "missing", next }));
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.code === "email_not_confirmed") {
      redirect(
        withQuery(localePath(locale, "/cuenta/verificar"), {
          email,
          error: "unverified",
          next,
        }),
      );
    }

    redirect(withQuery(base, { error: "invalid", next }));
  }

  redirect(localePath(locale, next));
}

export async function signInWithGoogle(formData: FormData) {
  const locale = localeOf(formData.get("locale"));
  const next = nextPath(formData.get("next"));
  const base = localePath(locale, "/cuenta");
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${getSiteUrl()}${withQuery(
        localePath(locale, "/auth/callback"),
        { next },
      )}`,
      queryParams: { prompt: "select_account" },
    },
  });

  if (error || !data.url) {
    redirect(withQuery(base, { error: "google", next }));
  }

  redirect(data.url);
}

export async function requestPasswordReset(formData: FormData) {
  const locale = localeOf(formData.get("locale"));
  const email = text(formData.get("email")).toLowerCase();
  const base = localePath(locale, "/cuenta/recuperar");

  if (!email) redirect(withQuery(base, { error: "missing" }));

  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${getSiteUrl()}${withQuery(
      localePath(locale, "/auth/callback"),
      { next: "/cuenta/restablecer" },
    )}`,
  });

  // No revelamos si el email existe: la respuesta es siempre la misma.
  redirect(withQuery(base, { sent: "1" }));
}

export async function updateCustomerPassword(formData: FormData) {
  const locale = localeOf(formData.get("locale"));
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  const base = localePath(locale, "/cuenta/restablecer");

  if (password.length < 8) {
    redirect(withQuery(base, { error: "weak_password" }));
  }

  if (password !== confirm) {
    redirect(withQuery(base, { error: "password_mismatch" }));
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(localePath(locale, "/cuenta?error=login"));

  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    redirect(withQuery(base, { error: authError(error.code, "unknown") }));
  }

  redirect(localePath(locale, "/cuenta?ok=password"));
}

export async function signOutCustomer(formData: FormData) {
  const locale = localeOf(formData.get("locale"));
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(localePath(locale, "/"));
}

export async function updateCustomerProfile(formData: FormData) {
  const locale = localeOf(formData.get("locale"));
  const fullName = text(formData.get("fullName"));
  const phone = text(formData.get("phone"));
  const countryCode = text(formData.get("countryCode")).toUpperCase();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(localePath(locale, "/cuenta?error=login"));

  await db
    .update(profiles)
    .set({
      fullName: fullName || null,
      phone: phone || null,
      countryCode: countryCode || null,
      preferredLocale: locale,
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, user.id));

  redirect(localePath(locale, "/cuenta?ok=profile"));
}
