"use client";

import { AppProfile } from "@/components/profile/app-profile";

/** The same Profile on the website and in the app; everything that can be
 *  changed (account, subscription, language, legal) lives in Settings. */
export default function ProfilePage() {
  return <AppProfile />;
}
