import { useEffect, useState } from 'react';

import { subscribeNativeEvent } from '@/shared/api';

/**
 * 앱/탭이 백그라운드(숨김)인지 반환한다. 백그라운드 진입 시 미디어를 멈추는 등에 쓴다.
 *
 * 진입(숨김)은 `visibilitychange`로 감지한다. 복귀는 iOS WKWebView가 `visibilitychange`를
 * 보내지 않는 경우가 있어, 네이티브가 보내는 `APP_FOREGROUND` 이벤트로 보완한다
 * (`use-withdrawal-completion`과 같은 패턴).
 */
export function useAppHidden(): boolean {
  const [isHidden, setIsHidden] = useState(() => document.visibilityState === 'hidden');

  useEffect(() => {
    const syncFromVisibility = () => setIsHidden(document.visibilityState === 'hidden');

    document.addEventListener('visibilitychange', syncFromVisibility);
    const unsubscribeForeground = subscribeNativeEvent('APP_FOREGROUND', () => setIsHidden(false));

    return () => {
      document.removeEventListener('visibilitychange', syncFromVisibility);
      unsubscribeForeground();
    };
  }, []);

  return isHidden;
}
