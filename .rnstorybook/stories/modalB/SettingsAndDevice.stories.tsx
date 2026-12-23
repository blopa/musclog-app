import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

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

import { DAY, ModalPreview } from './ModalPreview';

const meta = { title: 'Modals/Settings, purchases and camera' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const LocalBackups: Story = {
  render: (_args) => (
    <ModalPreview label="local backups">
      {(close) => <LocalBackupsModal visible onClose={close} />}
    </ModalPreview>
  ),
};
export const MealPhotoCapture: Story = {
  render: (_args) => (
    <ModalPreview label="meal photo camera (permission denied)">
      {(close) => (
        <MealPhotoCaptureModal onClose={close} onPhoto={fn()} gallerySelectionLimit={3} />
      )}
    </ModalPreview>
  ),
};
export const Notifications: Story = {
  render: (_args) => (
    <ModalPreview label="notifications">
      {(close) => <NotificationsModal visible onClose={close} onClearAll={fn()} />}
    </ModalPreview>
  ),
};
export const NotificationSettings: Story = {
  render: (_args) => (
    <ModalPreview label="notification settings">
      {(close) => <NotificationsSettingsModal visible onClose={close} />}
    </ModalPreview>
  ),
};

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

export const PremiumNotSubscribed: Story = {
  render: (_args) => (
    <ModalPreview label="premium plans">
      {(close) => <PremiumExample id="not-subscribed" close={close} />}
    </ModalPreview>
  ),
};
export const PremiumActive: Story = {
  render: (_args) => (
    <ModalPreview label="premium active">
      {(close) => <PremiumExample id="active" close={close} />}
    </ModalPreview>
  ),
};
export const PremiumLoading: Story = {
  render: (_args) => (
    <ModalPreview label="premium loading">
      {(close) => <PremiumExample id="loading" close={close} />}
    </ModalPreview>
  ),
};

export const SmartCamera: Story = {
  render: (_args) => (
    <ModalPreview label="smart camera (permission denied)">
      {(close) => (
        <SmartCameraModal
          visible
          onClose={close}
          mode="ai-meal-photo"
          isAiEnabled={false}
          isAIVisionEnabled={false}
          permissionGranted={false}
          permissionStatus="denied"
          onRequestPermission={fn()}
          logDate={DAY}
          mealTypeForLog="lunch"
          onOpenFoodSearch={fn()}
        />
      )}
    </ModalPreview>
  ),
};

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
      onFlashToggle={fn(() => setFlash(!flash))}
      onGalleryPress={fn()}
      onShutterPress={fn()}
      onRequestPermission={fn()}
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

export const CameraShell: Story = {
  render: (_args) => (
    <ModalPreview label="camera shell (synthetic preview)">
      {(close) => <CameraShellExample close={close} />}
    </ModalPreview>
  ),
};
export const CameraShellLoading: Story = {
  render: (_args) => (
    <ModalPreview label="camera shell processing">
      {(close) => (
        <SmartCameraShell
          visible
          onClose={close}
          permissionGranted
          cameraSlot={<SmartCameraPlaceholder />}
          isLoading
          cameraMode="ai-meal-photo"
          flashEnabled={false}
          onFlashToggle={fn()}
          onGalleryPress={fn()}
          onRequestPermission={fn()}
          onCancelLoading={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};

export const SpeechSettings: Story = {
  render: (_args) => (
    <ModalPreview label="speech recognition settings">
      {(close) => <SpeechRecognitionSettingsModal visible onClose={close} />}
    </ModalPreview>
  ),
};
export const StorageUsage: Story = {
  render: (_args) => (
    <ModalPreview label="storage usage">
      {(close) => <StorageUsageModal visible onClose={close} />}
    </ModalPreview>
  ),
};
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

export const SupporterOffers: Story = {
  render: (_args) => (
    <ModalPreview label="supporter offers">
      {(close) => <SupporterExample id="ready" close={close} />}
    </ModalPreview>
  ),
};
export const SupporterOwned: Story = {
  render: (_args) => (
    <ModalPreview label="supporter thank-you">
      {(close) => <SupporterExample id="owned" close={close} />}
    </ModalPreview>
  ),
};
export const UserMenu: Story = {
  render: (_args) => (
    <ModalPreview label="user menu">
      {(close) => (
        <UserMenuModal
          visible
          user={{ name: 'Alex Johnson' }}
          onClose={close}
          onCoachPress={fn(close)}
          onProfilePress={fn(close)}
          onSettingsPress={fn(close)}
          onProgressPress={fn(close)}
          onCyclePress={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const VisualSettings: Story = {
  render: (_args) => (
    <ModalPreview label="visual settings">
      {(close) => <VisualSettingsModal visible onClose={close} />}
    </ModalPreview>
  ),
};
