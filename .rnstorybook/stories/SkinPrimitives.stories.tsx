import type { Meta, StoryObj } from '@storybook/react-native';
import {
  Check,
  ChevronRight,
  Dumbbell,
  Flame,
  Heart,
  Plus,
  Trophy,
  Zap,
} from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { DecorLayer } from 'platework/src/skin/DecorLayer';
import type { DecorPlacement } from 'platework/src/skin/decorTypes';
import { FieldSurface } from 'platework/src/skin/FieldSurface';
import { FlexRules } from 'platework/src/skin/FlexRules';
import { MemphisBackground } from 'platework/src/skin/MemphisBackground';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { PlatedChip } from 'platework/src/skin/PlatedChip';
import { PlatedKey } from 'platework/src/skin/PlatedKey';
import { PlatedList } from 'platework/src/skin/PlatedList';
import {
  PlatedOptionCard,
  PlatedOptionIndicator,
  PlatedOptionTile,
} from 'platework/src/skin/PlatedOptionRow';
import { PlatedResultRow } from 'platework/src/skin/PlatedResultRow';
import { PlatedSectionHeading } from 'platework/src/skin/PlatedSectionHeading';
import { PlatedStatTile } from 'platework/src/skin/PlatedStatTile';
import { SkinBox, SkinPressable } from 'platework/src/skin/SkinBox';
import { SkinReadout } from 'platework/src/skin/SkinReadout';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { Sticker, StickerPhoto } from 'platework/src/skin/Sticker';
import { StickerText } from 'platework/src/skin/StickerText';
import { usePressTravel } from 'platework/src/skin/usePressTravel';
import type { ToneName } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fn } from 'storybook/test';

import { ThemeScope } from '@/context/ThemeContext';
import { useTheme, useThemeId } from '@/hooks/useTheme';
import { INTAKE_BLUR } from '@/utils/blurFilter';

const meta = { title: 'Skin/Primitives and surfaces' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

// Components named Plated are only mounted by the app when the plated skin is
// active. Keep that invariant even when the remembered global preference is flat,
// but preserve the selected palette so every theme can be inspected.
function PlatedPreview({ children }: { children: ReactNode }) {
  const id = useThemeId();
  return (
    <ThemeScope themeId={id} isPlated fill={false}>
      <View style={{ gap: 12 }}>
        <Text className="text-xs text-text-secondary">
          Plated-only primitive · uses selected theme palette
        </Text>
        {children}
      </View>
    </ThemeScope>
  );
}

const tones: ToneName[] = ['primary', 'cyan', 'pink', 'orange', 'yellow', 'lilac', 'paper', 'dark'];
const placements: DecorPlacement[] = [
  { shape: 'sparks', tone: 'pink', anchor: 'topRight', x: 14, y: 8 },
  { shape: 'squiggle', tone: 'yellow', anchor: 'bottomLeft', x: 14, y: 10 },
  { shape: 'triangle', tone: 'orange', anchor: 'bottomRight', x: 18, y: 8, rotate: -12 },
  { shape: 'halftone', tone: 'cyan', anchor: 'topLeft', x: 20, y: 12 },
  { shape: 'stairs', tone: 'lilac', anchor: 'topRight', x: 76, y: 24, size: 32 },
];

function ToneGrid({ tier }: { tier: 'rect' | 'slab' }) {
  const { tones: palette } = usePlatedSkin();
  return (
    <View style={{ gap: 12 }}>
      {tones.map((tone) => (
        <SkinSurface
          key={tone}
          tone={tone}
          tier={tier}
          seed={tone}
          faceStyle={{ minHeight: 65, justifyContent: 'center', padding: 14 }}
        >
          <Text style={{ color: palette[tone].ink, fontWeight: '700' }}>{tone}</Text>
          <Text style={{ color: palette[tone].inkSoft }}>
            Ink {palette[tone].ink} on {palette[tone].fill}
          </Text>
        </SkinSurface>
      ))}
    </View>
  );
}

export const SurfaceRectTones: Story = {
  render: (_args) => (
    <PlatedPreview>
      <ToneGrid tier="rect" />
    </PlatedPreview>
  ),
};
export const SurfaceSlabTones: Story = {
  render: (_args) => (
    <PlatedPreview>
      <ToneGrid tier="slab" />
    </PlatedPreview>
  ),
};

function PaletteExample() {
  const skin = usePlatedSkin();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {Object.entries(skin.swatches ?? {}).map(([name, color]) => (
        <View key={name} style={{ width: 90, gap: 4 }}>
          <View style={{ height: 45, backgroundColor: color }} />
          <Text className="text-xs text-text-secondary">{name}</Text>
          <Text className="text-xs text-text-tertiary">{color}</Text>
        </View>
      ))}
    </View>
  );
}

export const MemphisPalette: Story = {
  render: (_args) => (
    <ThemeScope themeId="kinetic-retro" isPlated fill={false}>
      <PaletteExample />
    </ThemeScope>
  ),
};

function SurfacePress({ tier }: { tier: 'rect' | 'slab' }) {
  const skin = usePlatedSkin();
  const press = usePressTravel();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Press ${tier} surface`}
      onPress={fn()}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <SkinSurface
        tone="primary"
        tier={tier}
        seed="story-press"
        cutScale={0.5}
        press={press.progress}
        faceStyle={{ padding: 16, alignItems: 'center' }}
      >
        <Text style={{ color: skin.tones.primary.ink }}>Press me ({tier})</Text>
      </SkinSurface>
    </Pressable>
  );
}

export const SurfacePressTravel: Story = {
  render: (_args) => (
    <PlatedPreview>
      <SurfacePress tier="rect" />
      <SurfacePress tier="slab" />
    </PlatedPreview>
  ),
};

function PlateSamples() {
  const skin = usePlatedSkin();
  return (
    <View style={{ gap: 18, alignItems: 'flex-start' }}>
      {(['sm', 'md', 'lg', 'none'] as const).map((plate) => (
        <SkinSurface
          key={plate}
          tone="pink"
          plate={plate}
          outline={plate === 'none' ? 'none' : 'strong'}
          faceStyle={{ padding: 16 }}
        >
          <Text style={{ color: skin.tones.pink.ink }}>Plate: {plate}</Text>
        </SkinSurface>
      ))}
      <SkinSurface tone="cyan" plate="none" outline="regular" faceStyle={{ padding: 14 }}>
        <Text style={{ color: skin.tones.cyan.ink }}>Regular outline</Text>
      </SkinSurface>
    </View>
  );
}

export const SurfacePlatesAndOutlines: Story = {
  render: (_args) => (
    <PlatedPreview>
      <PlateSamples />
    </PlatedPreview>
  ),
};

function DecorExample() {
  const skin = usePlatedSkin();
  return (
    <SkinSurface
      tone="paper"
      tier="slab"
      faceStyle={{ height: 150, alignItems: 'center', justifyContent: 'center' }}
    >
      <DecorLayer placements={placements} />
      <Text style={{ color: skin.tones.paper.ink, fontWeight: 'bold' }}>
        Decoration behind content
      </Text>
    </SkinSurface>
  );
}

export const DecorationLayer: Story = {
  render: (_args) => (
    <PlatedPreview>
      <DecorExample />
    </PlatedPreview>
  ),
};

function FieldSurfaces() {
  return (
    <View style={{ gap: 12 }}>
      <FieldSurface faceStyle={{ padding: 12 }}>
        <Text className="text-text-primary">Idle field</Text>
      </FieldSurface>
      <FieldSurface focused faceStyle={{ padding: 12 }}>
        <Text className="text-text-primary">Focused field</Text>
      </FieldSurface>
      <FieldSurface invalid faceStyle={{ padding: 12 }}>
        <Text className="text-text-primary">Invalid field</Text>
      </FieldSurface>
      <FieldSurface tier="slab" faceStyle={{ padding: 12 }}>
        <Text className="text-text-primary">Slab field</Text>
      </FieldSurface>
    </View>
  );
}

export const Fields: Story = { render: (_args) => <FieldSurfaces /> };

function FlexRulesExample() {
  return (
    <View style={{ gap: 16 }}>
      {(['strict', 'compatibility'] as const).map((mode) => (
        <View key={mode} className="rounded-control bg-bg-card p-3" style={{ height: 105 }}>
          <Text className="text-xs text-text-secondary">{mode}</Text>
          <FlexRules mode={mode}>
            <View style={{ flexGrow: 1 }}>
              <Text className="text-text-primary">
                A child with flexGrow inside a fixed-height parent.
              </Text>
            </View>
          </FlexRules>
        </View>
      ))}
    </View>
  );
}

export const LayoutConformance: Story = { render: (_args) => <FlexRulesExample /> };

function MemphisExample() {
  const theme = useTheme();
  return (
    <View style={{ gap: 12 }}>
      {(['screen', 'modal', 'sheet'] as const).map((surface) => (
        <View
          key={surface}
          style={{
            height: 125,
            position: 'relative',
            overflow: 'hidden',
            backgroundColor: theme.colors.background.primary,
          }}
        >
          <MemphisBackground surface={surface} />
          <Text className="p-4 text-text-primary">{surface} artwork</Text>
        </View>
      ))}
      <View
        style={{
          height: 180,
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: theme.colors.background.primary,
        }}
      >
        <MemphisBackground repeat />
        <Text className="p-4 text-text-primary">Repeating pattern</Text>
      </View>
    </View>
  );
}

export const BackgroundSurfaces: Story = { render: (_args) => <MemphisExample /> };

function BandCardExample() {
  return (
    <PlatedBandCard
      tone="primary"
      plateTone="yellow"
      title="Dumbbell bench press"
      subtitle="Upper body · 3 sets"
      leading={<Sticker size={32}>{(ink) => <Dumbbell size={18} color={ink} />}</Sticker>}
      trailing={<StickerText size={28}>3</StickerText>}
      onPress={fn()}
    >
      <View className="gap-1 p-4">
        <Text className="font-semibold text-text-primary">60 kg × 10</Text>
        <Text className="text-text-secondary">Rest: 90 seconds</Text>
      </View>
    </PlatedBandCard>
  );
}

export const BandCard: Story = {
  render: (_args) => (
    <PlatedPreview>
      <BandCardExample />
    </PlatedPreview>
  ),
};
export const BandCardStruck: Story = {
  render: (_args) => (
    <PlatedPreview>
      <PlatedBandCard tone="dark" title="Optional cooldown" titleStruck subtitle="Skipped">
        <Text className="p-3 text-text-secondary">Nothing logged.</Text>
      </PlatedBandCard>
    </PlatedPreview>
  ),
};

export const ChipTones: Story = {
  render: (_args) => (
    <PlatedPreview>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {tones.map((tone, index) => (
          <PlatedChip
            key={tone}
            tone={tone}
            label={tone}
            index={index}
            icon={Flame}
            caption="Tag"
          />
        ))}
      </View>
    </PlatedPreview>
  ),
};
export const HeadingTag: Story = {
  render: (_args) => <PlatedSectionHeading label="Next up" />,
};

export const KeyButtons: Story = {
  render: (_args) => (
    <PlatedPreview>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
        <PlatedKey face={32} tone="primary" accessibilityLabel="Add" onPress={fn()}>
          {(ink) => <Plus size={20} color={ink} />}
        </PlatedKey>
        <PlatedKey face={32} tone="cyan" accessibilityLabel="Confirm" onPress={fn()}>
          {(ink) => <Check size={20} color={ink} />}
        </PlatedKey>
        <PlatedKey face={24} tone="dark" disabled accessibilityLabel="Disabled next">
          {(ink) => <ChevronRight size={16} color={ink} />}
        </PlatedKey>
      </View>
    </PlatedPreview>
  ),
};

export const ListDividers: Story = {
  render: (_args) => (
    <PlatedPreview>
      <PlatedList
        header={<Text className="p-3 font-semibold text-text-primary">Meals today</Text>}
        plateTone="cyan"
      >
        <Text className="p-3 text-text-primary">Breakfast · oatmeal</Text>
        <Text className="p-3 text-text-primary">Lunch · rice and chicken</Text>
        <Text className="p-3 text-text-primary">Dinner · salad</Text>
      </PlatedList>
    </PlatedPreview>
  ),
};

function OptionCardExample() {
  const [selected, setSelected] = useState(true);
  return (
    <PlatedOptionCard
      index={1}
      selected={selected}
      accessibilityRole="checkbox"
      accessibilityLabel="Select strength training"
      accessibilityState={{ checked: selected }}
      onPress={() => setSelected((v) => !v)}
    >
      {({ ink, inkSoft }) => (
        <>
          <PlatedOptionTile index={1} icon={Dumbbell} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: ink, fontWeight: '700' }}>Strength training</Text>
            <Text style={{ color: inkSoft }}>3 sets per exercise</Text>
          </View>
          <PlatedOptionIndicator selected={selected} round={false} />
        </>
      )}
    </PlatedOptionCard>
  );
}

export const OptionCard: Story = {
  render: (_args) => (
    <PlatedPreview>
      <OptionCardExample />
    </PlatedPreview>
  ),
};
export const OptionTiles: Story = {
  render: (_args) => (
    <PlatedPreview>
      <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
        {[Dumbbell, Heart, Flame, Zap, Trophy].map((Icon, index) => (
          <PlatedOptionTile key={index} index={index} icon={Icon} />
        ))}
      </View>
    </PlatedPreview>
  ),
};
export const OptionIndicators: Story = {
  render: (_args) => (
    <PlatedPreview>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <PlatedOptionIndicator selected={false} round />
        <PlatedOptionIndicator selected round />
        <PlatedOptionIndicator selected={false} round={false} />
        <PlatedOptionIndicator selected round={false} />
        <PlatedOptionIndicator selected round={false} order={2} />
      </View>
    </PlatedPreview>
  ),
};
export const ResultRow: Story = {
  render: (_args) => (
    <PlatedPreview>
      <PlatedResultRow
        index={0}
        tile={<PlatedOptionTile index={0} icon={Dumbbell} />}
        onAddPress={fn()}
        onPress={fn()}
      >
        <Text className="font-semibold text-text-primary">Barbell squat</Text>
        <Text className="text-sm text-text-secondary">Quadriceps · compound</Text>
      </PlatedResultRow>
    </PlatedPreview>
  ),
};
export const StatTiles: Story = {
  render: (_args) => (
    <PlatedPreview>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <PlatedStatTile
            tone="primary"
            label="Volume"
            value="8,420"
            detail="kg"
            icon={Dumbbell}
            centered
          />
        </View>
        <View style={{ flex: 1 }}>
          <PlatedStatTile tone="cyan" label="Duration" value="46 min" detail="+8 min" compact />
        </View>
      </View>
      <PlatedStatTile
        tone="pink"
        label="Personal records"
        value="12"
        detail="Hidden readout"
        blurStyle={INTAKE_BLUR}
      />
    </PlatedPreview>
  ),
};

export const BoxTones: Story = {
  render: (_args) => (
    <View style={{ gap: 12 }}>
      <SkinBox tone="neutral" className="rounded-control bg-bg-card p-4">
        <Text className="text-text-primary">Neutral surface</Text>
      </SkinBox>
      <SkinBox tone="primary" className="rounded-control bg-bg-card p-4">
        <Text className="text-text-primary">Primary surface</Text>
      </SkinBox>
      <SkinBox tone="error" className="rounded-control bg-bg-card p-4">
        <Text className="text-text-primary">Error surface</Text>
      </SkinBox>
      <SkinBox tone="highlight" nested className="rounded-control bg-bg-card p-4">
        <Text className="text-text-primary">Nested highlight</Text>
      </SkinBox>
    </View>
  ),
};

export const PressableBox: Story = {
  render: (_args) => (
    <View style={{ gap: 12 }}>
      <SkinPressable
        tone="primary"
        className="rounded-control bg-bg-card p-4"
        accessibilityRole="button"
        onPress={fn()}
      >
        <Text className="text-center text-text-primary">Press this surface</Text>
      </SkinPressable>
      <SkinPressable
        tone="neutral"
        disabled
        className="rounded-control bg-bg-card p-4"
        accessibilityRole="button"
        onPress={fn()}
      >
        <Text className="text-center text-text-primary">Disabled surface</Text>
      </SkinPressable>
    </View>
  ),
};

export const Readout: Story = {
  render: (_args) => (
    <SkinReadout padding={{ paddingHorizontal: 14, paddingVertical: 16 }}>
      <Text className="text-lg font-semibold text-text-primary">1240 kcal</Text>
      <Text className="text-text-secondary">Remaining today</Text>
    </SkinReadout>
  ),
};

export const StickerIcons: Story = {
  render: (_args) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 18 }}>
      <Sticker tone="pink" tilt={5}>
        {(ink) => <Heart color={ink} size={22} />}
      </Sticker>
      <Sticker tone="orange" tilt={-3}>
        {(ink) => <Flame color={ink} size={22} />}
      </Sticker>
      <Sticker tone="cyan" tilt={7}>
        {(ink) => <Zap color={ink} size={22} />}
      </Sticker>
      <Sticker tone="yellow" size={52} tilt={-5}>
        {(ink) => <Trophy color={ink} size={26} />}
      </Sticker>
    </View>
  ),
};

export const PhotoSticker: Story = {
  render: (_args) => (
    <View style={{ alignItems: 'flex-start' }}>
      <Sticker tone="cyan" size={70} tilt={-4}>
        {() => <StickerPhoto source={require('../../assets/splash-loggy.png')} />}
      </Sticker>
    </View>
  ),
};

export const TextStickers: Story = {
  render: (_args) => (
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
      <StickerText size={32} tone="primary">
        1
      </StickerText>
      <StickerText size={44} tone="orange">
        PR
      </StickerText>
      <StickerText size={54} tone="cyan">
        12
      </StickerText>
    </View>
  ),
};

function TypographyExample() {
  const font = useDisplayFont();
  const theme = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text style={[font, { fontSize: 36, color: theme.colors.text.primary }]}>Musclog</Text>
      <Text style={[font, { fontSize: 56, color: theme.colors.accent.primary }]}>2,145</Text>
      <Text className="text-text-secondary">Hero numerals and display headings</Text>
    </View>
  );
}

export const DisplayTypography: Story = { render: (_args) => <TypographyExample /> };
