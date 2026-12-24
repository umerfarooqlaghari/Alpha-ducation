"use server";

import { redirect } from "next/navigation";
import { allowed, TOO_MANY } from "@/lib/limit";
import { callApi, endSession, startSession } from "@/lib/session";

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

async function authenticate(
  endpoint: "register" | "login",
  body: { fullName?: string; email: string; password: string },
): Promise<AuthState> {
  const fail = (errors: AuthState["errors"]) => ({ errors, email: body.email });
  if (!(await allowed("LOGIN_LIMIT"))) return fail({ form: TOO_MANY });

  try {
    const response = await callApi(`/auth/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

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
    return fail({
      form: "We can't reach the server right now. Try again in a minute.",
    });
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
