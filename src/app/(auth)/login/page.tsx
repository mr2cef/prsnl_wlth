"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState } from "react";

import { FormError } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formText } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";

export default function LoginPage() {
  const router = useRouter();
  const [state, signIn, pending] = useActionState<{ error?: string; done?: boolean }, FormData>(
    async (_prev, form) => {
      try {
        const { error: authError } = await authClient.signIn.email({
          email: formText(form, "email"),
          password: formText(form, "password"),
        });
        if (authError) return { error: authError.message ?? "Invalid email or password" };
      } catch {
        return { error: "Could not reach the server. Try again." };
      }
      // push loads the dynamic page fresh; a refresh after it loaded it a second time
      router.push("/dashboard");
      // Stays disabled while the dashboard loads
      return { done: true };
    },
    {},
  );
  const busy = pending || state.done === true;

  return (
    <Card className="w-full">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl">Sign in</CardTitle>
        <CardDescription>Enter your email and password to access your depots</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(e) => {
            // Without the automatic reset, a failed attempt keeps the email
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            startTransition(() => signIn(form));
          }}
          className="space-y-4"
        >
          <FormError message={!pending && state.error} />

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
              autoComplete="email"
              disabled={busy}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              disabled={busy}
            />
          </div>

          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
