"use client";

interface PasswordStrengthBarProps {
  password: string;
}

function getPasswordStrength(password: string): "weak" | "medium" | "strong" {
  if (password.length < 8) return "weak";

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
    segments: ["bg-red-500", "bg-muted", "bg-muted"],
    label: "Weak",
    labelClass: "text-red-500",
  },
  medium: {
    segments: ["bg-yellow-500", "bg-yellow-500", "bg-muted"],
    label: "Medium",
    labelClass: "text-yellow-500",
  },
  strong: {
    segments: ["bg-green-500", "bg-green-500", "bg-green-500"],
    label: "Strong",
    labelClass: "text-green-500",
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
