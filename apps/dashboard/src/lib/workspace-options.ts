// Shared preset options for workspace business profile fields (onboarding + settings).
// Stored values stay free-form text in the workspace row; these lists only
// constrain what the UI offers. No schema change is needed to edit them.

export const BUSINESS_TYPE_OTHER = "other";

export const BUSINESS_TYPE_PRESETS = [
  "Bespoke menswear & tailoring",
  "Fashion & tailoring",
  "Bridal & ceremonial couture",
  "Ready-to-wear & alterations",
  "Beauty & grooming",
  "Wellness & spa",
  "Photography & media",
  "Events & entertainment",
  "Consulting & professional services",
] as const;

// Curated IANA zones covering the regions Luna workspaces operate in.
// Keep the list short for quick selection. Add the device zone at runtime
// when it is missing (see resolveTimezoneOptions).
export const TIMEZONE_OPTIONS = [
  "Africa/Accra",
  "UTC",
  "Africa/Lagos",
  "Africa/Nairobi",
  "Africa/Johannesburg",
  "Africa/Cairo",
  "Africa/Casablanca",
  "Europe/London",
  "Europe/Paris",
  "Europe/Amsterdam",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "America/Toronto",
  "Asia/Dubai",
] as const;

export function isValidTimezone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export function resolveTimezoneOptions(deviceTimezone?: string): string[] {
  if (
    deviceTimezone &&
    !TIMEZONE_OPTIONS.includes(deviceTimezone as (typeof TIMEZONE_OPTIONS)[number]) &&
    isValidTimezone(deviceTimezone)
  ) {
    return [deviceTimezone, ...TIMEZONE_OPTIONS];
  }
  return [...TIMEZONE_OPTIONS];
}

export function formatTimezoneLabel(zone: string): string {
  return zone.replace(/_/g, " ");
}
export function isBespokeCatalog(industry: string, name: string) {
  return /^cimantikos\b/i.test(name.trim()) || /\b(bespoke|couture)\b/i.test(industry);
}
