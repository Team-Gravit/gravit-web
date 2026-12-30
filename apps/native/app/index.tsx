import { AppState, Linking, StyleSheet, View, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useRef, useState } from 'react';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import Constants from 'expo-constants';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar, type StatusBarStyle } from 'expo-status-bar';
import { isAllowedBridgeOrigin, NATIVE_USER_AGENT_MARKER } from '@repo/bridge-protocol';

import { createBridge } from '../bridge/create-bridge';
import { APP_VERSION, handleAppInfo } from '../bridge/handlers/app-info';
import { handleAuthLogin } from '../bridge/handlers/auth-login';
import { handleOpenSettings } from '../bridge/handlers/open-settings';
import { handlePushRegister } from '../bridge/handlers/push-register';
import {
  classifyWebLoadError,
  WebLoadErrorScreen,
  type WebLoadErrorKind,
} from '../components/web-load-error-screen';

const devHost = Constants.expoConfig?.hostUri?.split(':')[0];

const WEB_URL =
  process.env.EXPO_PUBLIC_WEB_URL ??
  (__DEV__ && devHost ? `http://${devHost}:5173` : 'https://gravit.inuappcenter.kr/');

/** 웹의 `native-status-bar.ts`에서 보내는 메시지 타입과 일치해야 한다. */
const STATUS_BAR_STYLE_MESSAGE_TYPE = 'statusBarStyle';

/** 웹 메시지에서 상태 표시줄 스타일을 읽는다. 형식이 다르거나 값이 `light`·`dark`가 아니면 `null`. */
function readStatusBarStyle(data: string): StatusBarStyle | null {
  try {
    const message: unknown = JSON.parse(data);
    if (
      typeof message === 'object' &&
      message !== null &&
      'type' in message &&
      message.type === STATUS_BAR_STYLE_MESSAGE_TYPE &&
      'style' in message &&
      (message.style === 'light' || message.style === 'dark')
    ) {
      return message.style;
    }
  } catch {
    // JSON으로 읽을 수 없는 메시지는 상태 표시줄 스타일로 처리하지 않는다.
  }
  return null;
}

/** 웹의 `native-swipe-back.ts`에서 보내는 메시지 타입과 일치해야 한다. */
const SWIPE_BACK_MESSAGE_TYPE = 'swipeBack';

/** 웹 메시지에서 뒤로 스와이프 허용 여부를 읽는다. 형식이 다르면 `null`. */
function readSwipeBackEnabled(data: string): boolean | null {
  try {
    const message: unknown = JSON.parse(data);
    if (
      typeof message === 'object' &&
      message !== null &&
      'type' in message &&
      message.type === SWIPE_BACK_MESSAGE_TYPE &&
      'enabled' in message &&
      typeof message.enabled === 'boolean'
    ) {
      return message.enabled;
    }
  } catch {
    // JSON으로 읽을 수 없는 메시지는 스와이프 설정으로 처리하지 않는다.
  }
  return null;
}

/** 웹이 `dest=local`로 인가 URL을 받으면 제공자가 이 origin으로 돌려보낸다. */
const LOCAL_DEV_ORIGIN = 'http://localhost:5173';

/**
 * 개발 중 OAuth 콜백의 `localhost`를 실제로 웹을 서빙하는 호스트로 바꾼다.
 *
 * 기기에서 `localhost`는 기기 자신이라 제공자의 리다이렉트가 도달하지 못한다. 호스트만 바꾸고
 * 경로·쿼리(`code`)는 그대로 두므로 웹의 코드 교환(`dest=local`)은 서버 검증을 그대로 통과한다.
 * 배포 앱은 웹과 콜백이 같은 도메인이라 해당하지 않는다. 바꿀 필요가 없으면 `null`.
 */
function rewriteLocalDevCallback(url: string): string | null {
  if (!__DEV__ || !url.startsWith(LOCAL_DEV_ORIGIN)) {
    return null;
  }

  return url.replace(LOCAL_DEV_ORIGIN, WEB_URL.replace(/\/+$/, ''));
}

/** `onShouldStartLoadWithRequest` 이벤트 중 쓰는 값. `isTopFrame`은 iOS 만 준다. */
interface ShouldStartLoadRequest {
  url: string;
  isTopFrame?: boolean;
}

/**
 * WebView 안에서 그대로 열 주소인지. 서비스 origin 과 빈 문서만 해당한다.
 * 앱의 소셜 로그인은 네이티브 SDK 로 하므로 제공자 인가 페이지를 WebView 에서 열 일이 없다.
 */
function isInAppUrl(url: string): boolean {
  return url === 'about:blank' || isAllowedBridgeOrigin(url, WEB_URL);
}

/**
 * 로드 결과와 무관하게 스플래시를 내리는 상한.
 * 서버가 응답 없이 멈추면 `onLoadEnd` 도 `onError` 도 오지 않아 스플래시에 갇힌다.
 */
const SPLASH_MAX_WAIT_MS = 10_000;

/** 앱 복귀 후 상태 표시줄 스타일을 다시 적용하는 지연 시간. 복귀 직후 적용은 따로 한다. */
const STATUS_BAR_REAPPLY_DELAYS_MS = [100, 300, 700, 1500];

/**
 * 스크롤 중 상태 표시줄 스타일을 다시 적용하는 최소 간격.
 * iOS 26 에서 앱 복귀 후 문서를 빠르게 스크롤하면 스타일이 기본값으로 돌아가므로 스크롤 중에도 덮는다.
 * iOS 가 고치면 제거한다.
 */
const STATUS_BAR_SCROLL_REAPPLY_INTERVAL_MS = 200;

function hideSplash() {
  SplashScreen.hide();
}

// WebView 는 이 화면 하나뿐이라 인스턴스와 브릿지를 모듈 스코프에 둔다. 렌더 안에서 ref 를
// 읽는 클로저를 만들면 react-compiler 린트(`react-hooks/refs`)에 걸린다.
let webView: WebView | null = null;

// 웹의 요청을 핸들러로 보내고 응답을 되돌려 준다. 봉투가 아닌 메시지(주입 스크립트의
// 에러 리포트)는 기존 콘솔 로그 경로로 남긴다.
const bridge = createBridge({
  handlers: {
    APP_INFO: handleAppInfo,
    AUTH_LOGIN: handleAuthLogin,
    OPEN_SETTINGS: handleOpenSettings,
    PUSH_REGISTER: handlePushRegister,
  },
  allowedUrl: WEB_URL,
  postMessage: (json) => webView?.postMessage(json),
  onUnhandled: (raw) => console.log('[WebView] browser event', raw),
});

export default function WebviewPage() {
  const insets = useSafeAreaInsets();
  const [webUri, setWebUri] = useState(WEB_URL);
  const [statusBarStyle, setStatusBarStyle] = useState<StatusBarStyle>('dark');
  // 탭 최상위 · 문제 풀이 · 온보딩처럼 스와이프로 나가면 안 되는 화면에서는 웹이 끄라고 알린다.
  const [isSwipeBackEnabled, setIsSwipeBackEnabled] = useState(true);
  const [loadError, setLoadError] = useState<WebLoadErrorKind | null>(null);
  // 값이 바뀌면 WebView를 새로 만든다. 실패한 페이지는 reload()로 다시 불러오지 않는 경우가 있다.
  const [webViewKey, setWebViewKey] = useState(0);

  const remountWebView = () => setWebViewKey((key) => key + 1);

  const handleRetry = () => {
    setLoadError(null);
    remountWebView();
  };

  useEffect(() => {
    const timer = setTimeout(hideSplash, SPLASH_MAX_WAIT_MS);

    return () => clearTimeout(timer);
  }, []);

  // 앱 복귀를 웹에 알린다. iOS WKWebView는 앱이 앞으로 와도 `visibilitychange`를 보내지 않는 경우가
  // 있어, 메일 앱에서 탈퇴를 확정하고 돌아온 것 같은 상황을 웹이 알아차리지 못한다.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        bridge.emit('APP_FOREGROUND', {});
      }
    });

    return () => subscription.remove();
  }, []);

  // iOS는 앱이 오래 백그라운드에 있다 돌아오면 상태 표시줄을 기본(검은 글자)으로 되돌리기도 한다.
  // `<StatusBar>`는 마지막으로 보낸 값을 기억해 같은 값이면 네이티브를 다시 부르지 않고, 웹은 화면을
  // 이동할 때만 값을 보낸다. 그래서 앱이 앞으로 올 때 직접 다시 적용한다.
  // 복귀 이벤트 직후 한 번만 적용하면 iOS가 그 뒤에 되돌리는 경우를 놓치므로 간격을 두고 여러 번 적용한다.
  // 기기에서 어느 시점이 필요한지 확인되면 필요한 횟수만 남긴다.
  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = [];

    const subscription = AppState.addEventListener('change', (state) => {
      timers.forEach(clearTimeout);
      timers = [];

      if (state !== 'active') {
        return;
      }

      StatusBar.setStyle(statusBarStyle);
      timers = STATUS_BAR_REAPPLY_DELAYS_MS.map((delay) =>
        setTimeout(() => StatusBar.setStyle(statusBarStyle), delay),
      );
    });

    return () => {
      subscription.remove();
      timers.forEach(clearTimeout);
    };
  }, [statusBarStyle]);

  const lastScrollReapplyAtRef = useRef(0);

  const handleScroll = () => {
    if (Platform.OS !== 'ios') {
      return;
    }

    const now = Date.now();
    if (now - lastScrollReapplyAtRef.current < STATUS_BAR_SCROLL_REAPPLY_INTERVAL_MS) {
      return;
    }

    lastScrollReapplyAtRef.current = now;
    StatusBar.setStyle(statusBarStyle);
  };

  const handleShouldStartLoad = ({ url, isTopFrame }: ShouldStartLoadRequest) => {
    const rewrittenUrl = rewriteLocalDevCallback(url);
    if (rewrittenUrl) {
      setWebUri(rewrittenUrl);
      return false;
    }

    // iframe 안의 이동은 화면을 바꾸지 않는다. Android 는 값을 주지 않으므로 최상위로 본다.
    if (isTopFrame === false || isInAppUrl(url)) {
      return true;
    }

    // 외부 사이트 · mailto 를 WebView 에서 열면 앱 화면이 그 페이지로 바뀌고, 주소창 · 뒤로 가기가
    // 없어 돌아올 수 없다. 기기 기본 앱(브라우저 · 메일)으로 넘긴다.
    Linking.openURL(url).catch((error: unknown) => {
      console.warn('[WebView] 외부 링크를 열지 못함', url, error);
    });
    return false;
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    const nextStatusBarStyle = readStatusBarStyle(event.nativeEvent.data);
    if (nextStatusBarStyle) {
      setStatusBarStyle(nextStatusBarStyle);
      // 값이 같으면 `<StatusBar>`가 네이티브를 다시 부르지 않는다. iOS가 되돌린 색을 덮도록 직접 적용한다.
      StatusBar.setStyle(nextStatusBarStyle);
      return;
    }

    const nextSwipeBackEnabled = readSwipeBackEnabled(event.nativeEvent.data);
    if (nextSwipeBackEnabled !== null) {
      setIsSwipeBackEnabled(nextSwipeBackEnabled);
      return;
    }

    bridge.handleMessage(event);
  };

  return (
    <View
      style={[
        styles.safeArea,
        {
          // iOS에서는 WebView를 상태 표시줄까지 확장하고, 상단 여백은 웹에서 처리한다.
          paddingTop: Platform.OS === 'android' ? insets.top : 0,
          paddingBottom: Platform.OS === 'android' ? insets.bottom : 0,
        },
      ]}
    >
      <StatusBar style={statusBarStyle} />
      <WebView
        key={webViewKey}
        ref={(instance) => {
          webView = instance;
        }}
        style={styles.container}
        source={{ uri: webUri }}
        allowsInlineMediaPlayback={true}
        onShouldStartLoadWithRequest={handleShouldStartLoad}
        onScroll={handleScroll}
        // 기본 UA 뒤에 덧붙인다. `userAgent`로 통째로 바꾸면 WebKit 정보가 사라져 네이버·구글 로그인이
        // 알 수 없는 브라우저로 판단해 차단한다. 웹은 마커 포함 여부로 앱 환경을 판별한다.
        applicationNameForUserAgent={`${NATIVE_USER_AGENT_MARKER}/${APP_VERSION}`}
        // 웹 화면이 스크롤을 직접 관리한다. WebView 가 튕기면 고정 헤더 · 바텀탭까지 함께 끌려간다.
        bounces={false}
        // iOS 왼쪽 끝 스와이프로 웹의 이동 기록을 따라 뒤로 간다. Android는 이 값을 쓰지 않는다.
        // 항상 켠다. 끄면 WebKit이 떠나는 화면의 사진을 찍지 않아, 그 화면으로 스와이프해 돌아올 때 빈 화면이
        // 보인다. 막아야 하는 화면은 아래 `edgeSwipeBlocker`가 막는다.
        allowsBackForwardNavigationGestures
        // WebView의 자동 inset 보정을 꺼 웹의 상단 여백과 중복되지 않게 한다.
        contentInsetAdjustmentBehavior="never"
        overScrollMode="never"
        webviewDebuggingEnabled={__DEV__}
        cacheEnabled={!__DEV__}
        cacheMode={__DEV__ ? 'LOAD_NO_CACHE' : 'LOAD_DEFAULT'}
        originWhitelist={['*']}
        setSupportMultipleWindows={false}
        // iOS 는 링크를 길게 누르면 웹 페이지 미리보기를 띄운다. 앱 화면이 웹페이지처럼 보이므로 끈다.
        // 웹도 앱에서는 길게 누르기 메뉴를 끈다 (apps/web `base.css`의 `data-native-app`).
        allowsLinkPreview={false}
        // AI 면접이 WebView 안에서 getUserMedia 로 마이크를 잡는다. iOS WKWebView 는 이 값이 없으면
        // 웹의 미디어 권한 요청을 자동 거부한다. 실제 마이크 사용 허용 팝업은 OS 가 따로 띄운다.
        mediaCapturePermissionGrantType="grant"
        javaScriptEnabled
        domStorageEnabled
        thirdPartyCookiesEnabled
        sharedCookiesEnabled
        injectedJavaScriptBeforeContentLoaded={`
                    (() => {
                        const report = (type, detail) => {
                            window.ReactNativeWebView?.postMessage(
                                JSON.stringify({ type, detail, href: window.location.href }),
                            );
                        };

                        window.addEventListener('error', (event) => {
                            report('window.error', event.message);
                        });
                        window.addEventListener('unhandledrejection', (event) => {
                            report('unhandledrejection', String(event.reason));
                        });
                        document.addEventListener('DOMContentLoaded', () => {
                            report('DOMContentLoaded', document.title);
                        });
                    })();
                    true;
                `}
        onLoadStart={(event) => console.log('[WebView] load start', event.nativeEvent.url)}
        onLoad={(event) => console.log('[WebView] loaded', event.nativeEvent.url)}
        onLoadEnd={(event) => {
          console.log('[WebView] load end', {
            url: event.nativeEvent.url,
            loading: event.nativeEvent.loading,
          });
          hideSplash();
        }}
        onError={(event) => {
          console.error('[WebView] error', event.nativeEvent);
          const errorKind = classifyWebLoadError(event.nativeEvent);
          if (errorKind) {
            setLoadError(errorKind);
          }
          hideSplash();
        }}
        onHttpError={(event) => {
          console.error('[WebView] HTTP error', event.nativeEvent);
          // 4xx는 웹이 자체 화면(404 등)으로 처리한다. 서버가 응답하지 못한 경우만 앱이 막는다.
          if (event.nativeEvent.statusCode >= 500) {
            setLoadError('server');
          }
        }}
        // iOS가 메모리 부족 등으로 웹 프로세스를 끝내면 화면이 흰색으로 남는다. 다시 불러온다.
        onContentProcessDidTerminate={() => webView?.reload()}
        // Android에서 처리하지 않으면 앱이 종료된다. WebView를 새로 만든다.
        onRenderProcessGone={() => remountWebView()}
        onMessage={handleMessage}
      />
      {/* 왼쪽 끝 터치를 WebView 대신 받아 iOS 뒤로 스와이프가 시작되지 않게 한다. 투명하고 아무 동작도 없다.
          제스처를 네이티브 코드로 막으면 새 스토어 빌드가 필요해, OTA로 낼 수 있는 이 방법을 쓴다. */}
      {Platform.OS === 'ios' && !isSwipeBackEnabled ? (
        // 색 · 이벤트 없이 위치만 있는 View는 New Architecture가 화면에 만들지 않고 합쳐 버려(view flattening)
        // 터치를 받지 못한다. `collapsable={false}`로 실제 뷰를 남긴다.
        <View collapsable={false} style={styles.edgeSwipeBlocker} />
      ) : null}
      {loadError ? <WebLoadErrorScreen kind={loadError} onRetry={handleRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // iOS 화면 끝 스와이프가 시작되는 폭보다 넉넉하게 덮는다. 웹 화면 좌우 여백(16px) 안쪽이라 가리는 버튼은 거의 없다.
  edgeSwipeBlocker: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 24,
  },
  header: {
    fontWeight: 'bold',
    marginBottom: 20,
    fontSize: 36,
  },
});
