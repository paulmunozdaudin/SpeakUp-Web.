"use client";

import { useEffect, useState } from "react";
import { createPracticeTracker, type PracticeTracker } from "@/lib/practice-tracking";

/** Counts the practice done on this page; leaving the page halfway counts
 *  as abandoned. */
export function usePracticeTracker(): PracticeTracker {
  const [tracker] = useState(createPracticeTracker);
  useEffect(() => () => tracker.leave(), [tracker]);
  return tracker;
}
