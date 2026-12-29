import { RuledStatStrip, type StatStripTilesProps } from 'platework/src/components/StatStrip';

export function FlatStatTiles({ className, items, size, surface }: StatStripTilesProps) {
  return (
    <RuledStatStrip
      boxed={false}
      className={className}
      items={items}
      size={size}
      surface={surface}
    />
  );
}
