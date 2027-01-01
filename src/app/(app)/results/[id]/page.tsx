"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { FileQuestion, RotateCcw } from "lucide-react";
import type { PracticeSession } from "@/types";
import { getSession } from "@/services/sessions.service";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ExamGradeCard } from "@/components/results/exam-grade-card";
import { BacFrancaisResultCard } from "@/components/results/bac-francais-result-card";
import { MetricsGrid } from "@/components/results/metrics-grid";
import { FillerWordsCard } from "@/components/results/filler-words-card";
import { PauseCard } from "@/components/results/pause-card";
import { StructureCard } from "@/components/results/structure-card";
import { Insights, QuestionsCard } from "@/components/results/insights";
import { FactCheckCard } from "@/components/results/fact-check-card";
import { VideoPresenceGrid } from "@/components/results/video-presence-grid";
import { TranscriptCard } from "@/components/results/transcript-card";
import { ImprovedVersionCard } from "@/components/results/improved-version-card";
import { ResultsTabs } from "@/components/results/results-tabs";
import { ChallengeReportView } from "@/components/results/challenge-report";
import { ChallengeResult } from "@/components/results/challenge-result";
import { useDict } from "@/lib/i18n";
import { fr } from "@/lib/i18n/translations";
import { hapticSuccess } from "@/lib/native";
import { AppResult } from "@/components/results/app-result";
import { useNativeApp } from "@/hooks/use-native-app";
import { useImmersive } from "@/hooks/use-immersive";
import { usePremium } from "@/hooks/use-premium";
import { isResultLockable } from "@/lib/plans";
import { noteFreshResult } from "@/lib/feedback";

type TabKey = "overview" | "metrics" | "transcript" | "improved" | "questions";

export default function ResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const d = useDict();
  const { id } = use(params);
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>("overview");
  // In the app the result opens as a summary; the full report is on demand.
  const native = useNativeApp();
  const [detailOpen, setDetailOpen] = useState(false);
  const detailRef = useRef<HTMLDivElement>(null);
  useImmersive(native && !loading && session !== null);
  const premium = usePremium();
  const router = useRouter();
  // Just finished (not reopened from the history): without Premium, the
  // practice leads straight to the Premium screen, which shows the score.
  const [justMade, setJustMade] = useState(false);
  const toPaywall =
    justMade && session !== null && isResultLockable(session) && !premium.loading && !premium.isPremium;
  useEffect(() => {
    if (toPaywall && session) router.replace(`/premium?from=result&id=${session.id}`);
  }, [toPaywall, session, router]);

  // A just-made practice whose result is really seen (not on the way to the
  // Premium screen): leaving it may ask what they thought.
  const seen =
    justMade && session !== null && !toPaywall && !(isResultLockable(session) && premium.loading);
  useEffect(() => {
    if (seen && session) noteFreshResult(session);
  }, [seen, session]);

  useEffect(() => {
    if (detailOpen) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [detailOpen]);

  useEffect(() => {
    getSession(id)
      .then((result) => {
        setSession(result);
        const fresh = result !== null && Date.now() - new Date(result.createdAt).getTime() < 2 * 60_000;
        setJustMade(fresh);
        // A little "done!" buzz in the app right after finishing a challenge.
        if (fresh && result?.mode === "challenge") {
          hapticSuccess();
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  // Also while Premium is still loading for a result that may go to the paywall.
  if (loading || toPaywall || (justMade && session !== null && isResultLockable(session) && premium.loading)) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48" />
        <Skeleton className="h-10 w-80" />
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  // Free plan: newer results show the score only (see isResultLockable).
  // Until the plan is known nothing is shown either way, so a Premium user
  // never sees a flash of the locked view, nor a free user the analysis.
  const lockable = session !== null && isResultLockable(session);
  if (lockable && premium.loading) {
    return <Skeleton className="mx-auto h-72 max-w-md" />;
  }
  const locked = lockable && !premium.isPremium;

  if (!session) {
    return (
      <EmptyState
        icon={FileQuestion}
        title={d.results.notFoundTitle}
        description={d.results.notFoundDescription}
        action={
          <Link href="/dashboard">
            <Button variant="secondary">{d.results.backToDashboard}</Button>
          </Link>
        }
      />
    );
  }

  const { analysis } = session;
  const isExamMode =
    session.mode === "brevet-oral" ||
    session.mode === "bac-francais-oral" ||
    session.mode === "grand-oral";

  // Challenges are judged on their own rubric — no "improved version" of a
  // reading or audience questions for a 1-minute story.
  const challengeEval = session.mode === "challenge" ? analysis.challengeEval : undefined;
  // The new result of a challenge. The ones from before keep the screen they
  // had, and so does a locked one.
  if (challengeEval?.report && !locked) {
    return <ChallengeReportView key={session.id} session={session} evaluation={challengeEval} report={challengeEval.report} />;
  }
  const tabs: { key: TabKey; label: string }[] = challengeEval
    ? [
        { key: "overview", label: d.challenges.result.tabResult },
        { key: "transcript", label: d.results.tabTranscript },
      ]
    : [
        { key: "overview", label: d.results.tabOverview },
        { key: "metrics", label: d.results.tabMetrics },
        { key: "transcript", label: d.results.tabTranscript },
        { key: "improved", label: d.results.tabImproved },
        { key: "questions", label: d.results.tabQuestions },
      ];

  const examExtras = isExamMode && (
    <>
      <ExamGradeCard
        overallScore={analysis.overallScore}
        durationSeconds={session.durationSeconds}
        grade20={analysis.bacFrancais?.grade20}
      />
      <Link
        href={`/exam?mode=${session.mode}&repeat=${session.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        {fr.examMode.redoExam}
      </Link>
    </>
  );

  const detail = (
    <>
      <ResultsTabs
        tabs={tabs}
        active={tab}
        onChange={(key) => setTab(key as TabKey)}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          {tab === "overview" && challengeEval && (
            <ChallengeResult evaluation={challengeEval} />
          )}

          {tab === "overview" && !challengeEval && (
            <div className="space-y-4">
              {analysis.bacFrancais && (
                <BacFrancaisResultCard evaluation={analysis.bacFrancais} />
              )}
              <div className="grid gap-4 lg:grid-cols-2">
                <StructureCard structure={analysis.structure} />
                <FillerWordsCard fillerWords={analysis.fillerWords} />
                {analysis.pauses && <PauseCard pauses={analysis.pauses} />}
              </div>
              <FactCheckCard claims={analysis.factCheck} />
              {analysis.video && (
                <div className="space-y-3">
                  <h2 className="text-sm font-medium text-muted">
                    {d.results.presenceTitle}
                  </h2>
                  <VideoPresenceGrid video={analysis.video} />
                </div>
              )}
              <Insights analysis={analysis} />
            </div>
          )}

          {tab === "metrics" && <MetricsGrid metrics={analysis.metrics} />}

          {tab === "transcript" && (
            <TranscriptCard transcript={analysis.transcript} />
          )}

          {tab === "improved" && (
            <ImprovedVersionCard improvedVersion={analysis.improvedVersion} />
          )}

          {tab === "questions" && (
            <QuestionsCard
              analysis={analysis}
              questionsLabel={d.results.questionsSubtitle[session.mode]}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </>
  );

  // The short result first, on the website and in the app; the full
  // report opens underneath on demand.
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <AppResult
        session={session}
        locked={locked}
        onSeeDetail={() => {
          if (detailOpen) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          else setDetailOpen(true);
        }}
      />
      {!locked && examExtras}
      {detailOpen && !locked && (
        <div ref={detailRef} className="scroll-mt-[calc(env(safe-area-inset-top)+4.5rem)] space-y-4 pt-3">
          <h2 className="text-xl font-bold tracking-tight">{d.appUi.detail}</h2>
          <p className="selectable text-sm leading-relaxed text-muted">{analysis.summary}</p>
          {detail}
        </div>
      )}
    </div>
  );
}
