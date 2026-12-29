import { type SnackbarBodyProps, SnackbarContent } from 'platework/src/components/Snackbar';
import { useTheme } from 'platework/src/hooks/useTheme';

export function FlatSnackbarBody({ snackbar, onAction }: SnackbarBodyProps) {
  const theme = useTheme();

  return (
    <SnackbarContent
      snackbar={snackbar}
      onAction={onAction}
      colors={theme.colors.snackbar}
      className="mx-4 mb-3 min-h-12 flex-row items-center gap-3 rounded-card py-1.5 pl-4 pr-2"
      style={{ backgroundColor: theme.colors.snackbar.surface }}
    />
  );
}
