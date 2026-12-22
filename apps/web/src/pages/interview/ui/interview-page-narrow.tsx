import { useRefetchActiveQueries } from '@/shared/api';
import { PullToRefresh } from '@/shared/ui/pull-to-refresh';
import {
  INTERVIEW_BANNER_TOP_BACKGROUND,
  InterviewBanner,
  InterviewSummaryCard,
  RecentSessionsCard,
  ScoreTrendCard,
  WeakTopicsCard,
} from '@/widgets/interview-dashboard';

export function InterviewPageNarrow() {
  const refetchActiveQueries = useRefetchActiveQueries();

  return (
    // 당겨서 새로고침할 때 배너 위로 드러나는 여백을 배너 상단색과 잇는다.
    <div
      data-slot="interview-page"
      data-layout="narrow"
      className="flex min-h-full flex-col"
      style={{ background: INTERVIEW_BANNER_TOP_BACKGROUND }}
    >
      <PullToRefresh onRefresh={refetchActiveQueries} className="flex-1" isUnderStatusBar>
        <div className="flex flex-1 flex-col bg-bg-2">
          <InterviewBanner layout="narrow" />
          <main className="flex flex-1 flex-col gap-3 p-4">
            <InterviewSummaryCard layout="narrow" />
            <RecentSessionsCard />
            <WeakTopicsCard />
            <ScoreTrendCard />
          </main>
        </div>
      </PullToRefresh>
    </div>
  );
}
