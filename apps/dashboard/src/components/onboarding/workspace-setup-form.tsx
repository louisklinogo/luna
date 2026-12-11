"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/workspace-button";
import { Input, Select, SelectItem } from "@/components/workspace-fields";
import { createWorkspaceAction, type WorkspaceSetupState } from "@/app/onboarding/actions";
import {
  BUSINESS_TYPE_OTHER,
  BUSINESS_TYPE_PRESETS,
  formatTimezoneLabel,
  resolveTimezoneOptions,
} from "@/lib/workspace-options";

const initialState: WorkspaceSetupState = { error: null };
const subscribeToTimezone = () => () => {};
const getDeviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Accra";
const getServerTimezone = () => "Africa/Accra";

export function WorkspaceSetupForm() {
  const [state, formAction, isPending] = useActionState(createWorkspaceAction, initialState);
  const deviceTimezone = useSyncExternalStore(subscribeToTimezone, getDeviceTimezone, getServerTimezone);
  const [industryKey, setIndustryKey] = useState<string>("Bespoke menswear & tailoring");
  const [customIndustry, setCustomIndustry] = useState("");
  const [timezoneOverride, setTimezoneOverride] = useState<string>();

  const timezoneOptions = resolveTimezoneOptions(deviceTimezone);
  const selectedTimezone = timezoneOverride ?? deviceTimezone;
  const showCustomIndustry = industryKey === BUSINESS_TYPE_OTHER;

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <Input
        name="workspaceName"
        label="Business name"
        placeholder="Business name"
        autoComplete="organization"
        maxLength={120}
        isRequired
      />
      <div>
        <span className="mb-1.5 block text-sm font-medium text-foreground">Business type</span>
        <Select
          aria-label="Business type"
          placeholder="Select a business type"
          selectedKey={industryKey ?? null}
          onSelectionChange={(key) => setIndustryKey(String(key))}
        >
          {BUSINESS_TYPE_PRESETS.map((preset) => (
            <SelectItem key={preset} id={preset} textValue={preset}>
              {preset}
            </SelectItem>
          ))}
          <SelectItem id={BUSINESS_TYPE_OTHER} textValue="Other">
            Other
          </SelectItem>
        </Select>
        <input
          type="hidden"
          name="industry"
          value={showCustomIndustry ? customIndustry : (industryKey ?? "")}
        />
      </div>
      {showCustomIndustry ? (
        <Input
          label="Describe your business"
          placeholder="Bespoke menswear atelier, tailoring, fashion house..."
          hint="Use the description that fits your business."
          maxLength={120}
          value={customIndustry}
          onChange={setCustomIndustry}
          isRequired
        />
      ) : (
        <p className="text-sm text-muted-foreground">Use the description that fits your business.</p>
      )}
      <div>
        <span className="mb-1.5 block text-sm font-medium text-foreground">Business time zone</span>
        <Select
          aria-label="Business time zone"
          selectedKey={selectedTimezone}
          onSelectionChange={(key) => setTimezoneOverride(String(key))}
        >
          {timezoneOptions.map((zone) => (
            <SelectItem key={zone} id={zone} textValue={zone}>
              {formatTimezoneLabel(zone)}
            </SelectItem>
          ))}
        </Select>
        <input type="hidden" name="timezone" value={selectedTimezone} />
        <p className="mt-1.5 text-sm text-muted-foreground">
          Appointments and reminders use this time zone. You can change it later.
        </p>
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">{state.error}</p>
      ) : null}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Creating workspace..." : "Create workspace"}
      </Button>
    </form>
  );
}
