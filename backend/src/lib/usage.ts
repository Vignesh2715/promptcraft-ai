// Remembers WHICH user and route an AI call belongs to, without passing them through every function.
import { AsyncLocalStorage } from "node:async_hooks";
export type UsageContext = { userId: string; route: string };
export const usageContext = new AsyncLocalStorage<UsageContext>();
