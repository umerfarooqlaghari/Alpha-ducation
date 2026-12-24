"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { allowed, TOO_MANY } from "@/lib/limit";
import { callApi, callApiAsUser, endSession, startSession } from "@/lib/session";

/** Which site the links in emails lead to. */
const TEACHING = true;
const UNREACHABLE = "We can't reach the server right now. Try again in a minute.";

type FieldName = "fullName" | "email" | "password";

export type AuthState = {
  errors: Partial<Record<FieldName | "form", string>>;
  email: string;
};

export async function signUp(_: AuthState, form: FormData) {
  return authenticate("register", {
    fullName: text(form, "fullName").trim(),
    email: text(form, "email").trim(),
    password: text(form, "password"),
    teaching: TEACHING,
  });
}

export async function logIn(_: AuthState, form: FormData) {
  return authenticate("login", {
    email: text(form, "email").trim(),
    password: text(form, "password"),
  });
}

export async function logOut() {
  await endSession();
  redirect("/login");
}

function text(form: FormData, name: FieldName) {
  return String(form.get(name) ?? "");
}

export async function resetPassword(token: string, _: AuthState, form: FormData) {
  return authenticate("reset", { token, password: text(form, "password") });
}

export type SentState = { sent?: boolean; error?: string };

/** Says the same whether or not the address has an account, so nobody can find out who has one. */
export async function forgotPassword(_: SentState, form: FormData): Promise<SentState> {
  if (!(await allowed("LOGIN_LIMIT"))) return { error: TOO_MANY };
  const response = await callApi("/auth/forgot", asJson({ email: text(form, "email").trim(), teaching: TEACHING })).catch(() => null);
  return response?.ok ? { sent: true } : { error: UNREACHABLE };
}

export async function sendConfirmation(): Promise<SentState> {
  if (!(await allowed("LOGIN_LIMIT"))) return { error: TOO_MANY };
  const response = await callApiAsUser("/auth/send-confirmation", asJson({ teaching: TEACHING })).catch(() => null);
  return response?.ok ? { sent: true } : { error: "The email couldn't be sent. Try again in a few minutes." };
}

export async function confirmEmail(token: string): Promise<{ error?: string }> {
  if (!(await allowed("LOGIN_LIMIT"))) return { error: TOO_MANY };
  const response = await callApiAsUser("/auth/confirm", asJson({ token })).catch(() => null);
  if (response?.status === 400) {
    return { error: "This link is too old, or it was made for another account. Send yourself a new one at the top of the page." };
  }
  if (!response?.ok) return { error: UNREACHABLE };
  // The notice is in the layout, which a redirect alone leaves as it was.
  refresh();
  redirect("/dashboard");
}

function asJson(body: object): RequestInit {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

async function authenticate(
  endpoint: "register" | "login" | "reset",
  body: { fullName?: string; email?: string; token?: string; password: string; teaching?: boolean },
): Promise<AuthState> {
  const fail = (errors: AuthState["errors"]) => ({ errors, email: body.email ?? "" });
  if (!(await allowed("LOGIN_LIMIT"))) return fail({ form: TOO_MANY });

  try {
    const response = await callApi(`/auth/${endpoint}`, asJson(body));

    if (response.status === 401) {
      return fail({
        form: "Wrong email or password. After 5 wrong passwords, login is locked for 5 minutes.",
      });
    }
    if (response.status === 400) {
      return fail(toFieldErrors((await response.json()).errors));
    }
    if (!response.ok) throw new Error(`API returned ${response.status}`);

    await startSession((await response.json()).token);
  } catch (error) {
    console.error(`${endpoint} failed:`, error);
    return fail({ form: UNREACHABLE });
  }

  redirect("/dashboard");
}

/** The API sends a list from Identity, or a field-to-list object from model validation. */
function toFieldErrors(apiErrors: string[] | Record<string, string[]>) {
  const messages = Object.values(apiErrors).flat();
  const errors: AuthState["errors"] = {};

  const password = messages.filter((m) => /^(The )?Password/.test(m));
  if (password.length > 0) {
    // Drops Identity's "('0'-'9')" style notes.
    errors.password = password.map((m) => m.replace(/ \(.*\)/, "")).join(" ");
  }

  if (messages.some((m) => m.startsWith("The FullName"))) {
    errors.fullName = "Enter your full name.";
  }

  // Identity reports email problems twice, because the email is also the username.
  const email = messages.filter((m) => /^(The )?(Email|Username)/.test(m));
  if (email.some((m) => m.includes("already taken"))) {
    errors.email = "This email already has an Edlumio account. Log in with it instead: it works here too.";
  } else if (email.length > 0) {
    errors.email = "Enter a valid email address.";
  }

  if (Object.keys(errors).length === 0) errors.form = messages.join(" ");
  return errors;
}
