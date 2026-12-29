import type { Meta, StoryObj } from '@storybook/react-native';
import { Button } from 'platework/src/components/Button';
import { DialogSurface as DialogSurfaceComponent } from 'platework/src/components/DialogSurface';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { action } from 'storybook/actions';

import { CenteredModal as CenteredModalComponent } from '@/components/modals/CenteredModal';
import { ConfirmationModal as ConfirmationModalComponent } from '@/components/modals/ConfirmationModal';
import { DatePickerInput as DatePickerInputComponent } from '@/components/modals/DatePickerInput';
import { DatePickerModal as DatePickerModalComponent } from '@/components/modals/DatePickerModal';
import { DisableEncryptionPhrase as DisableEncryptionPhraseComponent } from '@/components/modals/DisableEncryptionPhrase';
import { DiscardChangesModal as DiscardChangesModalComponent } from '@/components/modals/DiscardChangesModal';

import { finishModal, modalStory } from './ModalStoryHost';

const meta = { title: 'Modals/Dialog shells and date fields' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const CenteredModal: Story = modalStory('centered modal', (onClose) => (
  <CenteredModalComponent
    visible
    title="Edit your preferences"
    subtitle="Preview a centered dialog"
    footer={<Button label="Done" onPress={finishModal(onClose, 'Done')} />}
    onClose={onClose}
  >
    <Text className="text-sm text-text-primary">Changes here are sample data only.</Text>
  </CenteredModalComponent>
));

export const CenteredModalLong: Story = modalStory('scrolling centered modal', (onClose) => (
  <CenteredModalComponent
    visible
    scrollable
    title="Long preferences summary"
    footer={<Button label="Done" onPress={finishModal(onClose, 'Done')} />}
    onClose={onClose}
  >
    <View className="gap-4">
      {Array.from({ length: 10 }, (_, index) => (
        <Text key={index} className="text-text-primary">
          {index + 1}. Review this intentionally long explanation before changing the settings for
          the next training block.
        </Text>
      ))}
    </View>
  </CenteredModalComponent>
));

export const ConfirmationModal: Story = modalStory('confirmation', (onClose) => (
  <ConfirmationModalComponent
    visible
    title="Delete sample item?"
    message="The selected sample record will be removed from this demonstration."
    warning="This action cannot be undone."
    confirmLabel="Delete sample"
    cancelLabel="Cancel"
    variant="destructive"
    onClose={onClose}
    onConfirm={finishModal(onClose, 'Confirm delete')}
  />
));

export const ConfirmationModalPrimary: Story = modalStory('primary confirmation', (onClose) => (
  <ConfirmationModalComponent
    visible
    title="Save changes?"
    message="You can review and edit these sample changes later."
    confirmLabel="Save"
    variant="primary"
    onClose={onClose}
    onConfirm={finishModal(onClose, 'Confirm save')}
  />
));

export const ConfirmationModalLoading: Story = modalStory('confirmation pending', (onClose) => (
  <ConfirmationModalComponent
    visible
    title="Saving changes"
    message="The request is in progress."
    confirmLabel="Saving"
    isLoading
    onClose={onClose}
    onConfirm={action('Confirm')}
  />
));

function DateInputExample() {
  const [date, setDate] = useState(new Date(2026, 11, 23));
  const [open, setOpen] = useState(false);
  return (
    <View className="gap-3">
      <DatePickerInputComponent
        label="Workout date"
        selectedDate={date}
        onPress={() => setOpen(true)}
      />
      <DatePickerInputComponent
        label="Review date"
        variant="inlineNav"
        selectedDate={date}
        onPress={() => setOpen(true)}
      />
      <DatePickerInputComponent
        label="Optional date"
        variant="compact"
        selectedDate={date}
        onPress={() => setOpen(true)}
        unset
        unsetPlaceholder="Choose a date"
      />
      <DatePickerModalComponent
        visible={open}
        selectedDate={date}
        onClose={() => setOpen(false)}
        onDateSelect={(next) => {
          setDate(next);
          action('Date selected')(next.toISOString());
          setOpen(false);
        }}
      />
    </View>
  );
}

export const DatePickerInput: Story = { render: (_args) => <DateInputExample /> };

function DatePickerExample({ onClose }: { onClose: () => void }) {
  const [date, setDate] = useState(new Date(2026, 11, 23));
  return (
    <DatePickerModalComponent
      visible
      selectedDate={date}
      minDate={new Date(2026, 0, 1)}
      maxDate={new Date(2027, 11, 31)}
      quickDates={[
        { label: 'Previous day', date: new Date(2026, 11, 22) },
        { label: 'Following week', date: new Date(2026, 11, 30) },
      ]}
      onClose={onClose}
      onDateSelect={(next) => {
        setDate(next);
        action('Date selected')(next.toISOString());
      }}
    />
  );
}

export const DatePickerModal: Story = modalStory('date picker', (onClose) => (
  <DatePickerExample onClose={onClose} />
));

export const DialogSurface: Story = {
  render: (_args) => (
    <DialogSurfaceComponent
      maxWidth={420}
      flatStyle={{ padding: 18 }}
      flatClassName="rounded-card bg-bg-card"
      testID="storybook-dialog-surface"
    >
      <View className="gap-2">
        <Text className="text-lg font-bold text-text-primary">Dialog surface</Text>
        <Text className="text-text-secondary">The same surface used for centered modals.</Text>
        <Button label="Sample action" onPress={action('Surface action')} />
      </View>
    </DialogSurfaceComponent>
  ),
};

export const DisableEncryptionPhrase: Story = {
  render: (_args) => <DisableEncryptionPhraseComponent phrase="DISABLE SAMPLE ENCRYPTION" />,
};

export const DiscardChangesModal: Story = modalStory('discard changes', (onClose) => (
  <DiscardChangesModalComponent
    visible
    onClose={onClose}
    onConfirm={finishModal(onClose, 'Discard temporary changes')}
  />
));
