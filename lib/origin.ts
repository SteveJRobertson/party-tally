/** The public address players scan. */
export function publicOrigin(headers: Headers): string {
  // Vercel's per-deployment addresses can sit behind a login, so always share the public one.
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return `${headers.get("x-forwarded-proto") ?? "http"}://${headers.get("host")}`;
}
