"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ChannelOption, RoleOption } from "@/lib/types";
import { SettingRow } from "./kit";
import { ChannelPicker, RolePicker } from "./pickers";

export function Field({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="grid content-start gap-2">
      <Label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs leading-relaxed text-muted-foreground/60">{hint}</p>}
    </div>
  );
}

const PLACEHOLDER: Record<ChannelOption["type"], string> = {
  text: "Escolher canal de texto",
  voice: "Escolher canal de voz",
  category: "Escolher categoria",
};

export function ChannelSelect({
  value,
  onChange,
  channels,
  type,
  disabled,
  id,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  channels: ChannelOption[];
  type: ChannelOption["type"];
  disabled?: boolean;
  id?: string;
}) {
  return (
    <ChannelPicker
      id={id}
      channels={channels}
      types={[type]}
      selected={value ? [value] : []}
      onChange={(ids) => onChange(ids[0] ?? null)}
      placeholder={PLACEHOLDER[type]}
      disabled={disabled}
    />
  );
}

export function RoleSelect({
  value,
  onChange,
  roles,
  disabled,
  id,
  noneLabel = "Escolher cargo",
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  roles: RoleOption[];
  disabled?: boolean;
  id?: string;
  noneLabel?: string;
}) {
  return <RolePicker id={id} roles={roles} selected={value ? [value] : []} onChange={(ids) => onChange(ids[0] ?? null)} placeholder={noneLabel} disabled={disabled} />;
}

export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
  disabled,
  id,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  id: string;
}) {
  return (
    <SettingRow label={label} description={hint} htmlFor={id}>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </SettingRow>
  );
}
