import { LOGGY_CLASSIC, loggyColorsForTheme } from '@/constants/loggyTheme';
import { useThemeIdOrNull } from '@/hooks/useTheme';

export type LoggyColors = {
  readonly body: string;
  readonly deep: string;
  readonly shade: string;
};

export type LoggyAppearance = 'theme' | 'classic';

export function useLoggyColors(appearance: LoggyAppearance = 'theme'): LoggyColors {
  const themeId = useThemeIdOrNull();

  if (appearance === 'classic' || themeId === null) {
    return LOGGY_CLASSIC;
  }

  return loggyColorsForTheme(themeId);
}
