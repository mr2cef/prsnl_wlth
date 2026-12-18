"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toastError } from "@/lib/api-client";

/** A generated temporary password, shown once, with a copy button. */
export function TempPasswordField({ password }: { password: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  // Without HTTPS the clipboard API is missing; selecting the field still allows copying
  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch (err) {
      toastError(err, "Could not copy; select the password and copy it by hand");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Label>Temporary password</Label>
      <div className="flex gap-2">
        <Input
          value={password}
          readOnly
          className="font-mono"
          onClick={(e) => e.currentTarget.select()}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={copy}
          title="Copy to clipboard"
        >
          {copied ? <Check className="h-4 w-4 text-gain" /> : <Copy className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}
