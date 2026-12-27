import { createFileRoute } from '@tanstack/react-router';

import { InterviewPage } from '@/pages/interview';
import { SPACE_TOP_COLOR } from '@/shared/config';

export const Route = createFileRoute('/_authenticated/_app-shell/interview/')({
  component: InterviewPage,
  staticData: {
    browserTopColor: SPACE_TOP_COLOR,
    statusBarStyle: 'light',
    swipeBack: false,
  },
});
