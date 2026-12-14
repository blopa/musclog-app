import { SkinTag } from '@/components/theme/SkinTag';
import { tiltFor } from '@/utils/skin';

export function PlatedHeadingTag({ label }: { label: string }) {
  return (
    <SkinTag
      label={label}
      tone="highlight"
      className="self-start rounded-tag px-3 py-1.5"
      textClassName="pr-1 text-sm font-semibold"
      style={{ transform: [{ rotate: `${tiltFor(1) - 4}deg` }] }}
    />
  );
}
