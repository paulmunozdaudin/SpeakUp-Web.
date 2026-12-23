"use client";

/**
 * The person's own profile in Firestore (profiles/{user id}): name and
 * first-run answers. Written once, the first time the account signs up or
 * signs in; firestore.rules only let each person touch their own.
 */

import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore/lite";
import { getDb } from "@/lib/firebase/client";
import { getOnboarding, type OnboardingAnswers } from "@/lib/onboarding";

/** Best effort: a profile that couldn't be saved is saved on the next sign-in. */
export async function ensureProfile(userId: string, fullName: string | null): Promise<void> {
  const db = getDb();
  if (!db) return;
  try {
    const ref = doc(db, "profiles", userId);
    // The server may have created it first, with the referral code only.
    if ((await getDoc(ref)).data()?.createdAt) return;
    const onboarding = getOnboarding();
    await setDoc(
      ref,
      {
        fullName: (fullName ?? "").slice(0, 200),
        ...(onboarding ? { onboarding } : {}),
        createdAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    console.error("[profile] not saved:", error);
  }
}

/** The first-run answers kept on the account, for a new device. */
export async function loadAccountOnboarding(userId: string): Promise<OnboardingAnswers | null> {
  const db = getDb();
  if (!db) return null;
  const data = (await getDoc(doc(db, "profiles", userId))).data();
  return (data?.onboarding as OnboardingAnswers | undefined) ?? null;
}
