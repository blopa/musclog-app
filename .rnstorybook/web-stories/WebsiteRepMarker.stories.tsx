import type { Meta, StoryObj } from '@storybook/react-native';
import { Upload } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { action } from 'storybook/actions';

import { WebsiteStoryScope } from '@/.rnstorybook/fixtures/website/WebsiteStoryScope';
import { ChartPanel } from '@/components/website/repMarker/ChartPanel';
import { DropZone } from '@/components/website/repMarker/DropZone';
import type { ChannelKey, ChartData, RepMarker } from '@/utils/repMarkerData';

const meta = {
  title: 'Website/Rep marker',
  decorators: [
    (Story) => (
      <WebsiteStoryScope>
        <Story />
      </WebsiteStoryScope>
    ),
  ],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const timeMs = Array.from({ length: 121 }, (_, index) => index * 100);
const channelKeys: ChannelKey[] = ['angleX', 'angleY', 'angleZ'];
const chartData: ChartData = {
  timeMs,
  domainMinMs: 0,
  domainMaxMs: 12000,
  startedAtMs: 0,
  series: {
    angleX: timeMs.map((ms) => 38 + 32 * Math.sin(ms / 480)),
    angleY: timeMs.map((ms) => 12 * Math.cos(ms / 640)),
    angleZ: timeMs.map((ms) => 8 * Math.sin(ms / 720)),
    accelX: timeMs.map((ms) => Math.sin(ms / 450) * 0.3),
    accelY: timeMs.map((ms) => Math.cos(ms / 430) * 0.2),
    accelZ: timeMs.map((ms) => 1 + Math.cos(ms / 410) * 0.2),
    accelMag: timeMs.map((ms) => 1 + Math.sin(ms / 470) * 0.2),
    px: timeMs.map((ms) => Math.sin(ms / 480) * 0.2),
    py: timeMs.map((ms) => Math.cos(ms / 640) * 0.1),
    pz: timeMs.map((ms) => Math.sin(ms / 720) * 0.4),
  },
};
const markers: RepMarker[] = [
  { startMs: 500, endMs: 3000 },
  { startMs: 3500, endMs: 6000 },
  { startMs: 6500, endMs: 9000 },
];

function ChartExample({ empty = false, pending = false }: { empty?: boolean; pending?: boolean }) {
  // This story uses deterministic synthetic motion, without a camera or any file.
  const videoRef = useRef<HTMLVideoElement | null>(null);
  return (
    <ChartPanel
      title="Orientation"
      subtitle="Degrees / synthetic recording"
      seekHint="Click a channel name to toggle it"
      chartData={chartData}
      channelKeys={channelKeys}
      defaultVisible={['angleX', 'angleY']}
      markers={empty ? [] : markers}
      pendingStartMs={pending ? 9500 : null}
      videoRef={videoRef}
    />
  );
}

export const ChartPanelMarked: Story = {
  name: 'Motion chart / marked reps',
  render: (_args) => <ChartExample />,
};
export const ChartPanelUnmarked: Story = {
  name: 'Motion chart / no rep markers',
  render: (_args) => <ChartExample empty />,
};
export const ChartPanelPending: Story = {
  name: 'Motion chart / pending rep',
  render: (_args) => <ChartExample pending />,
};

function DropExample({ initial, error }: { initial?: string; error?: string }) {
  const [name, setName] = useState(initial ?? '');
  return (
    <DropZone
      accept=".json,application/json"
      icon={<Upload size={28} />}
      label="Select motion recording"
      hint="JSON from the rep-recording test screen"
      loadedLabel={name}
      isLoaded={name !== ''}
      error={error}
      onFile={(file) => {
        // Only the name is used. Never read or transmit the user's file.
        setName(file.name);
        action('Selected file')(file.name);
      }}
    />
  );
}

export const DropZoneEmpty: Story = {
  name: 'Drop zone / empty',
  render: (_args) => <DropExample />,
};
export const DropZoneLoaded: Story = {
  name: 'Drop zone / loaded',
  render: (_args) => <DropExample initial="sample-workout.json" />,
};
export const DropZoneError: Story = {
  name: 'Drop zone / rejected',
  render: (_args) => (
    <DropExample initial="sample-workout.json" error="JSON does not contain a valid recording." />
  ),
};
