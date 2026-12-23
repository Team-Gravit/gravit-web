import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from '@tanstack/react-router';

import { startGoogleAnalytics } from '@/app/analytics/google-analytics';
import { AuthProvider } from '@/app/auth/auth-provider';
import { connectNativeForegroundToFocus } from '@/app/query/native-foreground-focus';
import { QueryProvider } from '@/app/query/query-provider';
import { router } from '@/app/router/router';
import { syncBrowserTopColor } from '@/app/viewport/browser-top-color';
import { markNativeApp } from '@/app/viewport/native-app-marker';
import { lockNativeAppZoom } from '@/app/viewport/native-app-zoom';
import { syncNativeStatusBarStyle } from '@/app/viewport/native-status-bar';
import { syncNativeSwipeBack } from '@/app/viewport/native-swipe-back';
import { getGaMeasurementId } from '@/shared/config';
import { Toaster } from '@/shared/ui/toast';
import '@/app/styles/index.css';

markNativeApp(document, navigator.userAgent);
lockNativeAppZoom(document, navigator.userAgent);
syncNativeStatusBarStyle(router);
syncNativeSwipeBack(router);
syncBrowserTopColor(router, document);
connectNativeForegroundToFocus();
startGoogleAnalytics(router, getGaMeasurementId());

const rootElement = document.getElementById('app');

if (!rootElement) {
  throw new Error('Root element #app was not found');
}

async function enableMocking() {
  if (import.meta.env.VITE_ENABLE_API_MOCKING !== 'true') return;

  const { worker } = await import('@/shared/api/mocks/browser');
  await worker.start({ onUnhandledRequest: 'bypass' });
}

void enableMocking().then(() => {
  createRoot(rootElement).render(
    <StrictMode>
      <QueryProvider>
        <AuthProvider>
          <RouterProvider router={router} />
          <Toaster />
        </AuthProvider>
      </QueryProvider>
    </StrictMode>,
  );
});
