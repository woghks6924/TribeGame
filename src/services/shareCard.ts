import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

/** 카드 View 를 1080×1920 PNG 로 찍어 공유 창을 연다. 성공하면 true. 웹 미리보기는 shareCard.web.ts. */
export const canShareCard = true;
export type CardRef = RefObject<ComponentRef<typeof View> | null>;
export async function shareCard(ref: CardRef): Promise<boolean> {
  const uri = await captureRef(ref, { format: 'png', quality: 1, width: 1080, height: 1920, result: 'tmpfile' });
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: '인증 카드 공유', UTI: 'public.png' });
  return true;
}
