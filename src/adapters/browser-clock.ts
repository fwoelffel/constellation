import type { Clock } from "@/application/ports";

const pad = (n: number) => String(n).padStart(2, "0");

// The local calendar day: toISOString() would give the UTC one.
export function createBrowserClock(): Clock {
  return {
    today() {
      const now = new Date();
      return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    },
    now: () => new Date().toISOString(),
  };
}
