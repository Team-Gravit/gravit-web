/**
 * 웹이 앱 안에서 실행 중인지 판별할 때 찾는 User-Agent 마커.
 *
 * 네이티브는 `applicationNameForUserAgent`로 기본 UA 뒤에 `{마커}/{앱 버전}`을 붙인다.
 * 기본 UA를 대체하면 WebKit 정보가 사라져 일부 소셜 로그인 제공자가 브라우저를 차단한다.
 */
export const NATIVE_USER_AGENT_MARKER = 'GravitNative';

export function isNativeUserAgent(userAgent: string): boolean {
  return userAgent.includes(`${NATIVE_USER_AGENT_MARKER}/`);
}

/** `1.10.2`를 `[1, 10, 2]`로 읽는다. 숫자와 점으로 된 버전이 아니면 `null`. */
function parseVersion(version: string): number[] | null {
  return /^\d+(\.\d+)*$/.test(version) ? version.split('.').map(Number) : null;
}

/**
 * 앱 버전이 `minVersion`보다 낮은지 확인한다. 브라우저면 `false`다.
 * 앱인데 버전을 읽을 수 없으면 기능이 있다고 보장할 수 없어 낮은 버전으로 본다.
 */
export function isNativeVersionBelow(userAgent: string, minVersion: string): boolean {
  if (!isNativeUserAgent(userAgent)) {
    return false;
  }

  const rawVersion = userAgent.split(`${NATIVE_USER_AGENT_MARKER}/`)[1]?.split(' ')[0] ?? '';
  const current = parseVersion(rawVersion);
  const minimum = parseVersion(minVersion);

  if (!current || !minimum) {
    return true;
  }

  for (let index = 0; index < Math.max(current.length, minimum.length); index += 1) {
    const difference = (current[index] ?? 0) - (minimum[index] ?? 0);
    if (difference !== 0) {
      return difference < 0;
    }
  }

  return false;
}
