// These are exact public origins, never host suffixes. Update this deployment
// manifest when moving to a new site. Other sites on a shared hosting domain
// must not become trusted just because their hostname has the same suffix.
export const DEPLOYMENT_ORIGINS: readonly string[] = [
  "https://careeros-fyzqdtou.manus.space",
];

export function configuredOrigins(additional = process.env.CAREEROS_PUBLIC_ORIGINS ?? ""): ReadonlySet<string> {
  const origins = new Set(DEPLOYMENT_ORIGINS);
  for (const candidate of additional.split(",")) {
    const value = candidate.trim();
    if (!value || value.includes("*")) continue;
    try {
      const url = new URL(value);
      if (url.protocol === "https:" && url.origin === value) origins.add(value);
    } catch { /* Invalid configuration is never trusted. */ }
  }
  return origins;
}
