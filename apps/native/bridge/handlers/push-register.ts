import { BridgeHandlerError } from '../bridge-handler-error';
import type { BridgeHandlers } from '../create-bridge';

/** Android에는 Firebase가 연결돼 있지 않다. iOS 구현은 `push-register.ios.ts`에 있다. */
export const handlePushRegister: NonNullable<BridgeHandlers['PUSH_REGISTER']> = () => {
  throw new BridgeHandlerError('UNSUPPORTED', '이 플랫폼은 푸시 알림을 지원하지 않는다');
};
