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
  const [error, signIn, pending] = useActionState<string | null, FormData>(async (_prev, form) => {
    try {
      const { error: authError } = await authClient.signIn.email({
        email: formText(form, "email"),
        password: formText(form, "password"),
      });
      if (authError) return authError.message ?? "Invalid email or password";
    } catch {
      return "Could not reach the server. Try again.";
    }
    router.push("/dashboard");
    router.refresh();
    return null;
  }, null);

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
          <FormError message={error} />

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
              autoComplete="email"
              disabled={pending}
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
              disabled={pending}
            />
          </div>

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
