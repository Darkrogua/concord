"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_TIMEZONE, getUserTimezone, subscribeTimezone } from "./timezone";

export function useUserTimezone() {
  return useSyncExternalStore(subscribeTimezone, getUserTimezone, () => DEFAULT_TIMEZONE);
}
