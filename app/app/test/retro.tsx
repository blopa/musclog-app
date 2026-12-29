import { Database, Dumbbell, Flame, Heart, Lock, Trophy, Upload, Zap } from 'lucide-react-native';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { DecorLayer } from 'platework/src/skin/DecorLayer';
import type { DecorPlacement } from 'platework/src/skin/decorTypes';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { Sticker } from 'platework/src/skin/Sticker';
import { StickerText } from 'platework/src/skin/StickerText';
import { usePressTravel } from 'platework/src/skin/usePressTravel';
import type { ToneName } from 'platework/src/theme/skin';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemeScope } from '@/context/ThemeContext';
import { useTheme } from '@/hooks/useTheme';

import { TestSection } from './components/TestSection';

const TONE_NAMES: ToneName[] = [
  'primary',
  'cyan',
  'pink',
  'orange',
  'yellow',
  'lilac',
  'paper',
  'dark',
];

const DECOR: DecorPlacement[] = [
  { shape: 'sparks', tone: 'pink', anchor: 'topRight', x: 14, y: 8 },
  { shape: 'squiggle', tone: 'yellow', anchor: 'bottomLeft', x: 14, y: 10 },
  { shape: 'triangle', tone: 'orange', anchor: 'bottomRight', x: 18, y: 8, rotate: -12 },
  { shape: 'halftone', tone: 'cyan', anchor: 'topLeft', x: 150, y: 10 },
  { shape: 'stairs', tone: 'lilac', anchor: 'topRight', x: 80, y: 30, size: 32 },
];

function ToneBlock({ tier, tone }: { tier: 'rect' | 'slab'; tone: ToneName }) {
  const skin = usePlatedSkin();
  const palette = skin.tones[tone];

  return (
    <SkinSurface
      tone={tone}
      tier={tier}
      seed={tone}
      faceStyle={{ justifyContent: 'center', minHeight: 72, padding: 16 }}
    >
      <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '700' }}>{tone}</Text>
      <Text style={{ color: palette.inkSoft, fontSize: 13 }}>
        Ink {palette.ink} on {palette.fill}
      </Text>
    </SkinSurface>
  );
}

function PressDemo({ tier }: { tier: 'rect' | 'slab' }) {
  const skin = usePlatedSkin();
  const press = usePressTravel();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Press me, ${tier}`}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <SkinSurface
        tone="primary"
        tier={tier}
        seed="press"
        cutScale={0.5}
        press={press.progress}
        faceStyle={{ alignItems: 'center', paddingHorizontal: 24, paddingVertical: 14 }}
      >
        <Text
          style={{
            color: skin.tones.primary.ink,
            fontSize: 16,
            fontWeight: '700',
          }}
        >
          Press me ({tier})
        </Text>
      </SkinSurface>
    </Pressable>
  );
}

function SettingsRowsDemo() {
  const theme = useTheme();
  const [encrypt, setEncrypt] = useState(true);
  const [notes, setNotes] = useState(false);
  const noop = () => undefined;
  const icon = (Icon: typeof Upload) => <Icon size={20} color={theme.colors.text.secondary} />;

  return (
    <View style={{ gap: 20 }}>
      <ListGroup>
        <SettingsCard
          icon={icon(Upload)}
          title="Export fitness data"
          subtitle="Download a full backup (JSON)"
          onPress={noop}
        />
        <SettingsCard
          icon={icon(Database)}
          title="Manage local backups"
          subtitle="View and restore automatic safety backups"
          onPress={noop}
        />
        <SettingsCard
          icon={icon(Dumbbell)}
          title="Import workouts"
          subtitle="From Strong, Hevy or FitNotes"
          onPress={noop}
        />
        <SettingsCard
          icon={icon(Heart)}
          title="Delete all data"
          subtitle="Removes everything on this phone"
          titleColor={theme.colors.status.error}
          onPress={noop}
        />
      </ListGroup>
      <ToggleInput
        items={[
          {
            key: 'encrypt',
            label: 'Require export encryption',
            subtitle: 'Always require an encryption phrase when exporting data',
            icon: icon(Lock),
            value: encrypt,
            onValueChange: setEncrypt,
          },
          {
            key: 'notes',
            label: 'Show notes',
            value: notes,
            onValueChange: setNotes,
          },
          {
            key: 'off',
            label: 'Disabled switch',
            value: false,
            onValueChange: noop,
            disabled: true,
          },
        ]}
      />
    </View>
  );
}

function RetroGallery() {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const display = useDisplayFont();
  const swatches = Object.entries(skin.swatches ?? {});

  return (
    <SafeAreaView className="flex-1 bg-bg-primary" edges={['top']}>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="px-6 pb-6 pt-6">
          <Text style={[display, { color: theme.colors.text.primary, fontSize: 32 }]}>
            Retro skin
          </Text>
          <Text className="pt-2 text-base text-text-secondary">
            Every primitive of the memphis skin, always drawn in Retro whatever theme is selected.
          </Text>
        </View>

        <TestSection title="Palette" subtitle="The twelve Memphi colours">
          <View className="flex-row flex-wrap gap-3">
            {swatches.map(([name, hex]) => (
              <View key={name} style={{ width: 96 }}>
                <View
                  style={{
                    backgroundColor: hex,
                    borderColor: theme.colors.border.light,
                    borderWidth: 1,
                    height: 48,
                  }}
                />
                <Text className="pt-1 text-xs text-text-secondary">{name}</Text>
                <Text className="text-xs text-text-tertiary">{hex}</Text>
              </View>
            ))}
          </View>
        </TestSection>

        <TestSection title="Tones, rect tier" subtitle="Views only: what lists use">
          {TONE_NAMES.map((tone) => (
            <ToneBlock key={tone} tone={tone} tier="rect" />
          ))}
        </TestSection>

        <TestSection title="Tones, slab tier" subtitle="One SVG path: hero cards, sheets, buttons">
          {TONE_NAMES.map((tone) => (
            <ToneBlock key={tone} tone={tone} tier="slab" />
          ))}
        </TestSection>

        <TestSection title="Press" subtitle="The face travels onto its plate">
          <View className="flex-row flex-wrap gap-6">
            <PressDemo tier="rect" />
            <PressDemo tier="slab" />
          </View>
        </TestSection>

        <TestSection title="Plates and outlines" subtitle="sm, md, lg and strong, regular, none">
          <View className="flex-row flex-wrap gap-6">
            {(['sm', 'md', 'lg'] as const).map((plate) => (
              <SkinSurface
                key={plate}
                tone="pink"
                plate={plate}
                outline="strong"
                faceStyle={{ padding: 16 }}
              >
                <Text
                  style={{
                    color: skin.tones.pink.ink,
                    fontWeight: '700',
                  }}
                >
                  {plate}
                </Text>
              </SkinSurface>
            ))}
            <SkinSurface tone="cyan" plate="none" outline="none" faceStyle={{ padding: 16 }}>
              <Text
                style={{
                  color: skin.tones.cyan.ink,
                  fontWeight: '700',
                }}
              >
                none
              </Text>
            </SkinSurface>
          </View>
        </TestSection>

        <TestSection title="Decoration" subtitle="Static, behind the content, takes no touches">
          <SkinSurface
            tone="dark"
            tier="slab"
            seed="decor"
            plate="lg"
            outline="strong"
            decor={DECOR}
            faceStyle={{ justifyContent: 'center', minHeight: 140, padding: 20 }}
          >
            <Text
              style={[
                display,
                {
                  color: skin.tones.dark.ink,
                  fontSize: 24,
                },
              ]}
            >
              Today is leg day
            </Text>
            <Text
              style={{
                color: skin.tones.dark.inkSoft,
                fontSize: 14,
              }}
            >
              Squiggles, triangles, halftone dots, sparks and stairs sit behind the text.
            </Text>
          </SkinSurface>
          <View style={{ height: 140 }}>
            <DecorLayer placements={DECOR.slice(0, 2)} />
          </View>
        </TestSection>

        <TestSection title="Type" subtitle="The display face for headings and hero numerals">
          <Text style={[display, { color: theme.colors.text.primary, fontSize: 28 }]}>
            Musclog 1,840 kcal
          </Text>
          <Text style={{ color: theme.colors.text.primary, fontSize: 16 }}>
            Body text stays in the system font: 1,840 kcal, 12 sets, 82.5 kg.
          </Text>
          <StickerText size={56} tone="primary">
            1,840
          </StickerText>
          <StickerText size={44} tone="pink">
            12 sets
          </StickerText>
          <StickerText size={44} tone="cyan">
            82.5 kg
          </StickerText>
        </TestSection>

        <TestSection title="Stickers" subtitle="Icons on an outlined, plated chip">
          <View className="flex-row flex-wrap gap-5">
            <Sticker tone="primary" tilt={-6}>
              {(ink) => <Dumbbell color={ink} size={22} />}
            </Sticker>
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
        </TestSection>
        <TestSection title="Settings rows and switches" subtitle="A list group and a toggle group">
          <SettingsRowsDemo />
        </TestSection>
        <View className="h-16" />
      </ScrollView>
    </SafeAreaView>
  );
}

export default function RetroGalleryScreen() {
  return (
    <ThemeScope themeId="kinetic-retro">
      <RetroGallery />
    </ThemeScope>
  );
}
