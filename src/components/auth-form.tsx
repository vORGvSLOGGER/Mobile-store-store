"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Wrench } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { AuthFormState } from "@/lib/auth/actions";
import { signIn, signUp } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

interface Labels {
  title: string;
  email: string;
  password: string;
  fullName: string;
  submit: string;
  altText: string;
  altCta: string;
  invalidCredentials: string;
  genericError: string;
  checkEmail: string;
  appName: string;
}

export function AuthForm({
  mode,
  locale,
  labels,
}: {
  mode: "login" | "signup";
  locale: Locale;
  labels: Labels;
}) {
  const action = mode === "login" ? signIn.bind(null, locale) : signUp.bind(null, locale);
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(action, {});

  const errorText =
    state.error === "invalid"
      ? labels.invalidCredentials
      : state.error === "checkEmail"
        ? labels.checkEmail
        : state.error === "generic"
          ? labels.genericError
          : null;

  return (
    <div className="card p-8 shadow-sm">
      <div className="mb-6 flex items-center gap-2 text-lg font-bold text-brand-700">
        <Wrench className="h-5 w-5" />
        {labels.appName}
      </div>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">{labels.title}</h1>

      <form action={formAction} className="space-y-4">
        {mode === "signup" && (
          <div>
            <Label htmlFor="fullName">{labels.fullName}</Label>
            <Input id="fullName" name="fullName" required autoComplete="name" />
          </div>
        )}
        <div>
          <Label htmlFor="email">{labels.email}</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" dir="ltr" />
        </div>
        <div>
          <Label htmlFor="password">{labels.password}</Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            dir="ltr"
          />
        </div>

        {errorText && (
          <p
            className={
              state.error === "checkEmail"
                ? "rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700"
                : "rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
            }
          >
            {errorText}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={pending}>
          {labels.submit}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        {labels.altText}{" "}
        <Link
          href={`/${locale}/${mode === "login" ? "signup" : "login"}`}
          className="font-medium text-brand-600 hover:underline"
        >
          {labels.altCta}
        </Link>
      </p>
    </div>
  );
}
