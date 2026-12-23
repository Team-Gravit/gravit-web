import { isNativeUserAgent } from '@repo/bridge-protocol';

import type { router as appRouter } from '../router/router';

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

/**
 * 화면이 바뀔 때마다 GA4에 페이지 조회를 보낸다. 앱 시작 시 한 번 호출한다.
 * 측정 ID가 없으면 스크립트도 불러오지 않는다.
 *
 * GA4 「향상된 측정」의 「브라우저 기록 이벤트 기반 페이지 조회」는 꺼야 한다. 켜면 중복 집계된다.
 */
export function startGoogleAnalytics(router: typeof appRouter, measurementId: string): void {
  if (!measurementId) {
    return;
  }

  let previousPathname: string | undefined;
  let previousPageUrl: string | undefined;

  router.subscribe('onResolved', ({ toLocation }) => {
    // 탭·페이지 번호처럼 쿼리만 바뀐 이동은 세지 않는다.
    if (toLocation.pathname === previousPathname) {
      return;
    }

    // 실제 주소에는 OAuth code나 탈퇴 인증 코드가 있을 수 있어 `/units/$unitId` 같은 라우트 경로만 보낸다.
    const routePath = router.state.matches.at(-1)?.fullPath ?? '/';
    const pageUrl = `${window.location.origin}${routePath}`;
    const page = {
      page_location: pageUrl,
      page_referrer: previousPageUrl ?? document.referrer.split(/[?#]/)[0],
    };

    // 스크롤 같은 자동 수집 이벤트에도 실제 주소 대신 이 값이 쓰이게 한다.
    gtag('set', page);
    if (previousPageUrl === undefined) {
      loadGoogleAnalytics(measurementId);
    }
    gtag('event', 'page_view', page);

    previousPathname = toLocation.pathname;
    previousPageUrl = pageUrl;
  });
}

function loadGoogleAnalytics(measurementId: string): void {
  gtag('js', new Date());
  gtag('set', 'user_properties', {
    app_platform: isNativeUserAgent(navigator.userAgent) ? 'app' : 'web',
  });
  gtag('config', measurementId, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.append(script);
}

// gtag.js는 배열이 아니라 `arguments` 객체만 명령으로 처리한다.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function gtag(..._command: unknown[]): void {
  window.dataLayer = window.dataLayer ?? [];
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
}
