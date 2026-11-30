"use client";

import Link from "next/link";
import { ArrowRight, GraduationCap, Mic, Sparkles, Zap } from "lucide-react";
import { useUser } from "@/hooks/use-user";
import { useSessions } from "@/hooks/use-sessions";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { StatsCards } from "@/components/dashboard/stats-cards";
import { ProgressChart } from "@/components/dashboard/progress-chart";
import { SessionListItem } from "@/components/dashboard/session-list-item";
import { toSummary } from "@/services/sessions.service";
import { useDict } from "@/lib/i18n";
import { AppProgress } from "@/components/dashboard/app-progress";
import { useNativeApp } from "@/hooks/use-native-app";

/** The app has its own Progress tab; this is the website's dashboard. */
export default function DashboardPage() {
  return useNativeApp() ? <AppProgress /> : <WebDashboard />;
}

function WebDashboard() {
  const d = useDict();
  const { user } = useUser();
  const { sessions, stats, loading } = useSessions();

  const firstName = (
    user?.user_metadata?.full_name as string | undefined
  )?.split(" ")[0];
  const recent = sessions.slice(0, 4);

  // Latest session vs. the average of the ones before it → "recent improvement".
  const improvement =
    sessions.length >= 2
      ? sessions[0].analysis.overallScore -
        Math.round(
          sessions
            .slice(1)
            .reduce((sum, s) => sum + s.analysis.overallScore, 0) /
            (sessions.length - 1),
        )
      : null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {firstName ? `${d.dashboard.welcome}, ${firstName}` : d.dashboard.welcome}
        </h1>
        <p className="mt-1 text-sm text-muted">{d.dashboard.todayQuestion}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Link href="/practice?section=presentation">
          <Button size="lg" className="w-full">
            <Mic className="h-4.5 w-4.5" />
            {d.dashboard.startNewPractice}
          </Button>
        </Link>
        <Link href="/challenges">
          <Button size="lg" variant="secondary" className="w-full">
            <Zap className="h-4.5 w-4.5" />
            {d.dashboard.startChallenge}
          </Button>
        </Link>
        <Link href="/exam">
          <Button size="lg" variant="secondary" className="w-full">
            <GraduationCap className="h-4.5 w-4.5" />
            {d.dashboard.startExamPrep}
          </Button>
        </Link>
      </div>

      {improvement !== null && improvement > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-success/30 bg-success/10 px-5 py-4 text-sm">
          <Sparkles className="h-5 w-5 shrink-0 text-success" />
          <p>
            <span className="font-semibold text-success">
              +{improvement} {d.dashboard.improvementPrefix}
            </span>{" "}
            {d.dashboard.improvementSuffix}
          </p>
        </div>
      )}

      <div>
        <h2 className="mb-3 text-sm font-medium text-muted">
          {d.dashboard.progress}
        </h2>
        <StatsCards stats={stats} loading={loading} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <ProgressChart trend={stats.scoreTrend} />

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-muted">
              {d.dashboard.recentSessions}
            </h2>
            {sessions.length > 0 && (
              <Link
                href="/history"
                className="inline-flex items-center gap-1 text-sm text-accent hover:underline"
              >
                {d.dashboard.viewAll}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : recent.length === 0 ? (
            <EmptyState
              icon={Mic}
              title={d.dashboard.emptyTitle}
              description={d.dashboard.emptyDescription}
              action={
                <Link href="/practice">
                  <Button>{d.common.startPracticing}</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {recent.map((session) => (
                <SessionListItem
                  key={session.id}
                  session={toSummary(session)}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
