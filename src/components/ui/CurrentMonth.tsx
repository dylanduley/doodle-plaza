"use client";

import { useSyncExternalStore } from "react";

const monthName = () => new Date().toLocaleString("en-US", { month: "long" });
const subscribe = () => () => {};

/**
 * The visitor's current month, e.g. "December". The page is pre-rendered at deploy time,
 * so the month is filled in by the browser rather than baked into the HTML.
 */
export function CurrentMonth({ fallback }: { fallback: string }) {
  return useSyncExternalStore(subscribe, monthName, () => fallback);
}
