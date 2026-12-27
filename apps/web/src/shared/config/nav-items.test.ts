import { afterEach, describe, expect, it } from 'vitest';

import { getNavItems } from './nav-items';

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15';
const originalUserAgent = navigator.userAgent;

function stubUserAgent(userAgent: string) {
  Object.defineProperty(navigator, 'userAgent', { configurable: true, value: userAgent });
}

function hasInterview() {
  return getNavItems().some((item) => item.to === '/interview');
}

afterEach(() => {
  stubUserAgent(originalUserAgent);
});

describe('getNavItems', () => {
  it('1.0.0 앱이면 AI면접만 빼고 나머지 메뉴를 순서대로 반환한다', () => {
    stubUserAgent(`${IOS_UA} GravitNative/1.0.0`);

    expect(getNavItems().map((item) => item.to)).toEqual(['/main', '/learning', '/league', '/my']);
  });

  it('1.1.0 앱이면 AI면접을 포함한다', () => {
    stubUserAgent(`${IOS_UA} GravitNative/1.1.0`);

    expect(hasInterview()).toBe(true);
  });

  it('브라우저면 AI면접을 포함한다', () => {
    stubUserAgent(`${IOS_UA} Safari/604.1`);

    expect(hasInterview()).toBe(true);
  });
});
