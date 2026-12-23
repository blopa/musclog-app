import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { action } from 'storybook/actions';

import { LocalBackupsModal } from '@/components/modals/LocalBackupsModal';
import { MealPhotoCaptureModal } from '@/components/modals/MealPhotoCaptureModal';
import { NotificationsModal } from '@/components/modals/NotificationsModal';
import { NotificationsSettingsModal } from '@/components/modals/NotificationsSettingsModal';
import { PremiumModal } from '@/components/modals/PremiumModal';
import SmartCameraModal from '@/components/modals/SmartCameraModal';
import { SmartCameraShell } from '@/components/modals/SmartCameraShell';
import { SpeechRecognitionSettingsModal } from '@/components/modals/SpeechRecognitionSettingsModal';
import { StorageUsageModal } from '@/components/modals/StorageUsageModal';
import { SupporterModal } from '@/components/modals/SupporterModal';
import { UserMenuModal } from '@/components/modals/UserMenuModal';
import { VisualSettingsModal } from '@/components/modals/VisualSettingsModal';
import { PREMIUM_FIXTURE_STATES } from '@/components/premium/premiumFixtureStates';
import { SmartCameraPlaceholder } from '@/components/SmartCameraActions';
import { SUPPORTER_FIXTURE_STATES } from '@/components/supporter/supporterFixtureStates';
import { PremiumFixtureContext } from '@/hooks/usePremium';
import { SupporterFixtureContext } from '@/hooks/useSupporter';

import { DAY, finishModal, modalStory } from './ModalStoryHost';

const meta = { title: 'Modals/Settings, purchases and camera' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const LocalBackups: Story = modalStory('local backups', (close) => (
  <LocalBackupsModal visible onClose={close} />
));
export const MealPhotoCapture: Story = modalStory(
  'meal photo camera (permission denied)',
  (close) => (
    <MealPhotoCaptureModal
      onClose={close}
      onPhoto={action('Capture meal photo')}
      gallerySelectionLimit={3}
    />
  )
);
export const Notifications: Story = modalStory('notifications', (close) => (
  <NotificationsModal visible onClose={close} onClearAll={action('Clear all notifications')} />
));
export const NotificationSettings: Story = modalStory('notification settings', (close) => (
  <NotificationsSettingsModal visible onClose={close} />
));

function PremiumExample({ id, close }: { id: string; close: () => void }) {
  const state = PREMIUM_FIXTURE_STATES.find((item) => item.id === id);
  if (!state) {
    return null;
  }

  return (
    <PremiumFixtureContext.Provider value={state.build()}>
      <PremiumModal visible onClose={close} />
    </PremiumFixtureContext.Provider>
  );
}

export const PremiumNotSubscribed: Story = modalStory('premium plans', (close) => (
  <PremiumExample id="not-subscribed" close={close} />
));
export const PremiumActive: Story = modalStory('premium active', (close) => (
  <PremiumExample id="active" close={close} />
));
export const PremiumLoading: Story = modalStory('premium loading', (close) => (
  <PremiumExample id="loading" close={close} />
));

export const SmartCamera: Story = modalStory('smart camera (permission denied)', (close) => (
  <SmartCameraModal
    visible
    onClose={close}
    mode="ai-meal-photo"
    isAiEnabled={false}
    isAIVisionEnabled={false}
    permissionGranted={false}
    permissionStatus="denied"
    onRequestPermission={action('Request camera permission')}
    logDate={DAY}
    mealTypeForLog="lunch"
    onOpenFoodSearch={action('Open food search')}
  />
));

function CameraShellExample({ close }: { close: () => void }) {
  const [flash, setFlash] = useState(false);
  return (
    <SmartCameraShell
      visible
      onClose={close}
      permissionGranted
      cameraSlot={<SmartCameraPlaceholder />}
      isLoading={false}
      cameraMode="ai-meal-photo"
      flashEnabled={flash}
      onFlashToggle={() => {
        action('Toggle flash')(!flash);
        setFlash(!flash);
      }}
      onGalleryPress={action('Pick from gallery')}
      onShutterPress={action('Capture shutter')}
      onRequestPermission={action('Request camera permission')}
      isAiEnabled
      isAIVisionEnabled
      showModePicker={false}
      noticeSlot={
        <View className="rounded-control bg-bg-card p-2">
          <Text className="text-text-primary">Synthetic camera preview</Text>
        </View>
      }
    />
  );
}

export const CameraShell: Story = modalStory('camera shell (synthetic preview)', (close) => (
  <CameraShellExample close={close} />
));
export const CameraShellLoading: Story = modalStory('camera shell processing', (close) => (
  <SmartCameraShell
    visible
    onClose={close}
    permissionGranted
    cameraSlot={<SmartCameraPlaceholder />}
    isLoading
    cameraMode="ai-meal-photo"
    flashEnabled={false}
    onFlashToggle={action('Toggle flash')}
    onGalleryPress={action('Pick from gallery')}
    onRequestPermission={action('Request camera permission')}
    onCancelLoading={finishModal(close, 'Cancel camera loading')}
  />
));

export const SpeechSettings: Story = modalStory('speech recognition settings', (close) => (
  <SpeechRecognitionSettingsModal visible onClose={close} />
));
export const StorageUsage: Story = modalStory('storage usage', (close) => (
  <StorageUsageModal visible onClose={close} />
));
function SupporterExample({ id, close }: { id: string; close: () => void }) {
  const state = SUPPORTER_FIXTURE_STATES.find((item) => item.id === id);
  if (!state) {
    return null;
  }

  return (
    <SupporterFixtureContext.Provider value={state.build()}>
      <SupporterModal visible onClose={close} />
    </SupporterFixtureContext.Provider>
  );
}

export const SupporterOffers: Story = modalStory('supporter offers', (close) => (
  <SupporterExample id="ready" close={close} />
));
export const SupporterOwned: Story = modalStory('supporter thank-you', (close) => (
  <SupporterExample id="owned" close={close} />
));
export const UserMenu: Story = modalStory('user menu', (close) => (
  <UserMenuModal
    visible
    user={{ name: 'Alex Johnson' }}
    onClose={close}
    onCoachPress={finishModal(close, 'Open coach')}
    onProfilePress={finishModal(close, 'Open profile')}
    onSettingsPress={finishModal(close, 'Open settings')}
    onProgressPress={finishModal(close, 'Open progress')}
    onCyclePress={finishModal(close, 'Open cycle')}
  />
));
export const VisualSettings: Story = modalStory('visual settings', (close) => (
  <VisualSettingsModal visible onClose={close} />
));
