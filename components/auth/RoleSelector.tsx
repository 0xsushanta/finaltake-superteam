"use client";

import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";

const roles = [
  {
    value: "YOUTUBER" as const,
    label: "Creator",
    description: "Share footage, approve the cut, publish to YouTube.",
  },
  {
    value: "EDITOR" as const,
    label: "Editor",
    description: "Receive footage, upload cuts, work through notes.",
  },
];

export default function RoleSelector({
  value,
  onChange,
  inviteOnly = false,
}: {
  value: string;
  onChange: (role: string) => void;
  inviteOnly?: boolean;
}) {
  return (
    <RadioGroup
      aria-label="Account role"
      value={value}
      onValueChange={(next) => next && onChange(next)}
      className="auth-role-list"
    >
      {roles.map((role) => {
        return (
          <label
            key={role.value}
            className="auth-role-option"
          >
            <span className="auth-role-copy">
              <span className="auth-role-title">{role.label}</span>
              <span className="auth-role-description">{role.description}</span>
            </span>
            <Radio value={role.value} disabled={inviteOnly && role.value !== "EDITOR"} className="auth-role-radio">
              <RadioIndicator className="auth-role-indicator" />
            </Radio>
          </label>
        );
      })}
    </RadioGroup>
  );
}
