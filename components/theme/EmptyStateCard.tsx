import {
  EmptyStateCard as PlateworkEmptyStateCard,
  type EmptyStateCardProps as PlateworkEmptyStateCardProps,
} from 'platework/src/components/EmptyStateCard';

import { LoggyPose, type LoggyPoseName, useLoggyVisible } from '@/components/LoggyPose';

const EMPTY_POSE_HEIGHT = 168;

type EmptyStateCardProps = Omit<PlateworkEmptyStateCardProps, 'art' | 'bare'> &
  ({ bare: true; pose?: LoggyPoseName } | { bare?: false; pose?: never });

export function EmptyStateCard({ pose, ...props }: EmptyStateCardProps) {
  const showLoggy = useLoggyVisible();

  return (
    <PlateworkEmptyStateCard
      {...props}
      art={pose && showLoggy ? <LoggyPose pose={pose} height={EMPTY_POSE_HEIGHT} /> : undefined}
    />
  );
}
