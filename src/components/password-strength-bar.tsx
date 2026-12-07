"use client";

interface PasswordStrengthBarProps {
  password: string;
}

/** Shorter passwords are rejected when a password is changed. */
export const MIN_PASSWORD_LENGTH = 8;

function getPasswordStrength(password: string): "weak" | "medium" | "strong" {
  if (password.length < MIN_PASSWORD_LENGTH) return "weak";

  let score = 0;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 2) return "weak";
  if (score <= 3) return "medium";
  return "strong";
}

const strengthConfig = {
  weak: {
    segments: ["bg-loss", "bg-muted", "bg-muted"],
    label: "Weak",
    labelClass: "text-loss",
  },
  medium: {
    segments: ["bg-warn", "bg-warn", "bg-muted"],
    label: "Medium",
    labelClass: "text-warn",
  },
  strong: {
    segments: ["bg-gain", "bg-gain", "bg-gain"],
    label: "Strong",
    labelClass: "text-gain",
  },
};

export function PasswordStrengthBar({ password }: PasswordStrengthBarProps) {
  if (!password) {
    return (
      <div className="flex gap-1">
        <div className="h-1.5 flex-1 rounded bg-muted" />
        <div className="h-1.5 flex-1 rounded bg-muted" />
        <div className="h-1.5 flex-1 rounded bg-muted" />
      </div>
    );
  }

  const strength = getPasswordStrength(password);
  const config = strengthConfig[strength];

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-1">
        {config.segments.map((segmentClass, i) => (
          <div key={i} className={`h-1.5 flex-1 rounded ${segmentClass}`} />
        ))}
      </div>
      <span className={`text-xs ${config.labelClass}`}>{config.label}</span>
    </div>
  );
}
