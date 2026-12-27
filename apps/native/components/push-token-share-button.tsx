import { useState } from 'react';
import { Alert, Platform, Pressable, Share, StyleSheet, Text } from 'react-native';
import * as Updates from 'expo-updates';

import { handlePushRegister } from '../bridge/handlers/push-register';

const isTestBuild = Updates.channel === 'preview';

/**
 * 테스트 빌드에서만 보이는 FCM 토큰 공유 버튼. 심사용 빌드(production 채널)에는 나오지 않는다.
 * 웹이 토큰을 서버에 등록하기 시작하면 제거한다.
 */
export function PushTokenShareButton() {
  const [isLoading, setIsLoading] = useState(false);

  if (!isTestBuild || Platform.OS !== 'ios') {
    return null;
  }

  const handleSharePress = async () => {
    setIsLoading(true);
    try {
      const result = await handlePushRegister({});

      if (result.status === 'denied') {
        Alert.alert('알림이 꺼져 있어요', '설정 > Gravit > 알림에서 켠 뒤 다시 눌러 주세요.');
        return;
      }

      await Share.share({ message: result.token });
    } catch (error) {
      Alert.alert('토큰을 받지 못했어요', error instanceof Error ? error.message : String(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isLoading}
      onPress={handleSharePress}
      style={styles.button}
    >
      <Text style={styles.label}>{isLoading ? '받는 중' : 'FCM 토큰'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    right: 0,
    top: '45%',
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    backgroundColor: 'rgba(36, 36, 36, 0.7)',
  },
  label: {
    color: '#ffffff',
    fontSize: 12,
  },
});
