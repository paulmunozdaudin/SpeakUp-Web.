"use client";

import { useDict } from "@/lib/i18n";
import { cleanName, NAME_MAX } from "@/lib/onboarding";
import type { ScreenProps } from "./steps";
import { MainButton, Screen } from "./ui";

/** Optional: every text with the name has a version without it. */
export function NameScreen({ answers, update, next }: ScreenProps) {
  const o = useDict().onboarding;
  const name = cleanName(answers.name ?? "");

  /** With the keyboard away, the next screen has all the room. */
  function go(value: string | undefined) {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    next({ name: value });
  }

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        if (name) go(name);
      }}
    >
      <Screen
        title={o.nameTitle}
        footer={
          <MainButton type="submit" disabled={!name}>
            {o.continue}
          </MainButton>
        }
      >
        <input
          type="text"
          value={answers.name ?? ""}
          onChange={(event) => update({ name: event.target.value })}
          placeholder={o.name}
          aria-label={o.name}
          maxLength={NAME_MAX}
          autoComplete="given-name"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          className="mt-5 min-h-14 w-full rounded-2xl! border-2 border-border bg-surface px-4 text-[18px] font-semibold outline-none! placeholder:font-normal placeholder:text-muted focus:border-accent"
        />
        <button
          type="button"
          onClick={() => go(undefined)}
          className="mt-1 flex min-h-11 cursor-pointer items-center self-start text-[15px] font-medium text-muted"
        >
          {o.preferNot}
        </button>
      </Screen>
    </form>
  );
}
