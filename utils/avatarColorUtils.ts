import type { ToneName } from 'platework/src/theme/skin';

import { type Theme } from '@/theme';
import { AvatarColor } from '@/types/AvatarColor';

const AVATAR_STICKER_TONES: Record<AvatarColor, ToneName> = {
  emerald: 'primary',
  blue: 'cyan',
  purple: 'lilac',
  pink: 'pink',
  orange: 'orange',
  teal: 'cyan',
  yellow: 'yellow',
  indigo: 'lilac',
};

export function getAvatarStickerTone(avatarColor?: AvatarColor | null): ToneName {
  return (avatarColor && AVATAR_STICKER_TONES[avatarColor]) || 'primary';
}

export function getAvatarColor(theme: Theme, avatarColor?: AvatarColor | null) {
  if (!avatarColor) {
    return theme.colors.accent.primary;
  }

  const colorMap = {
    emerald: theme.colors.avatar.emerald,
    blue: theme.colors.avatar.blue,
    purple: theme.colors.avatar.purple,
    pink: theme.colors.avatar.pink,
    orange: theme.colors.avatar.orange,
    teal: theme.colors.avatar.teal,
    yellow: theme.colors.avatar.yellow,
    indigo: theme.colors.avatar.indigo,
  };

  return colorMap[avatarColor] || theme.colors.accent.primary;
}

export function getAvatarBackgroundColor(theme: Theme, avatarColor?: AvatarColor | null) {
  if (!avatarColor) {
    return theme.colors.tint.primary20;
  }

  const bgColorMap = {
    emerald: theme.colors.avatarBg.emerald,
    blue: theme.colors.avatarBg.blue,
    purple: theme.colors.avatarBg.purple,
    pink: theme.colors.avatarBg.pink,
    orange: theme.colors.avatarBg.orange,
    teal: theme.colors.avatarBg.teal,
    yellow: theme.colors.avatarBg.yellow,
    indigo: theme.colors.avatarBg.indigo,
  };

  return bgColorMap[avatarColor] || theme.colors.tint.primary20;
}
