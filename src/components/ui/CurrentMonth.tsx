"use client";

import { useSyncExternalStore } from "react";

const monthName = () => new Date().toLocaleString("en-US", { month: "long" });
const subscribe = () => () => {};

// The home page is built at deploy time, so the browser fills in the month
// instead of it being stuck on the month of the last deploy.
export function CurrentMonth({ fallback }: { fallback: string }) {
  return useSyncExternalStore(subscribe, monthName, () => fallback);
}
