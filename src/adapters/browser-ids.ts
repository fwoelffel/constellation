import type { IdGenerator } from "@/application/ports";

export function createBrowserIds(): IdGenerator {
  return { next: () => crypto.randomUUID() };
}
