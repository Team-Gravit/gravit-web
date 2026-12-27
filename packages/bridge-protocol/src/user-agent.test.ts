import { describe, expect, it } from 'vitest';

import { isNativeVersionBelow } from './user-agent';

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15';

describe('isNativeVersionBelow', () => {
  it.each([
    ['1.0.0', true],
    ['1.0', true],
    ['1.0.9', true],
    ['1.1.0', false],
    ['1.1', false],
    ['1.2.0', false],
    ['1.10.0', false],
    ['2.0.0', false],
  ])('앱 버전 %s 을 1.1.0 과 비교하면 %s 를 반환한다', (version, expected) => {
    expect(isNativeVersionBelow(`${IOS_UA} GravitNative/${version}`, '1.1.0')).toBe(expected);
  });

  it('브라우저 UA 면 false 를 반환한다', () => {
    expect(isNativeVersionBelow(`${IOS_UA} Safari/604.1`, '1.1.0')).toBe(false);
  });

  it('앱 버전을 읽을 수 없으면 true 를 반환한다', () => {
    expect(isNativeVersionBelow(`${IOS_UA} GravitNative/unknown`, '1.1.0')).toBe(true);
  });
});
