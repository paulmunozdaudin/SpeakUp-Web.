import { BookOpen, Ban, Eye, Lightbulb, MessageCircle, Shuffle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ChallengeType } from "@/types";

export const CHALLENGE_ICONS: Record<ChallengeType, LucideIcon> = {
  improvise: Shuffle,
  reading: BookOpen,
  explain: Lightbulb,
  noFillers: Ban,
  story: MessageCircle,
  eyeContact: Eye,
};

/** One colour per challenge, so lists and screens read at a glance. */
export const CHALLENGE_COLORS: Record<ChallengeType, string> = {
  improvise: "#8b7cf8",
  reading: "#38bdf8",
  explain: "#fbbf24",
  noFillers: "#f472b6",
  story: "#34d399",
  eyeContact: "#22d3ee",
};
