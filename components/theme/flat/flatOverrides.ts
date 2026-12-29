import type { AccordionSegmentProps } from 'platework/src/components/Accordion';
import type { BackButtonProps } from 'platework/src/components/BackButton';
import type { ButtonProps } from 'platework/src/components/Button';
import type { CalendarDayFaceProps } from 'platework/src/components/CalendarMonth';
import type { CheckBoxIndicatorProps } from 'platework/src/components/CheckRadioBox';
import type { ChevronIndicatorProps } from 'platework/src/components/ChevronIndicator';
import type { ChipProps } from 'platework/src/components/Chip';
import type { ChoiceListProps } from 'platework/src/components/ChoiceList';
import type { ChoiceRowProps } from 'platework/src/components/ChoiceRow';
import type {
  DialogHeaderCloseKeyProps,
  DialogHeaderFrameProps,
} from 'platework/src/components/DialogHeader';
import type { DialogSurfaceProps } from 'platework/src/components/DialogSurface';
import type { GenericCardProps } from 'platework/src/components/GenericCard';
import type { HeaderBarFrameProps } from 'platework/src/components/HeaderBar';
import type { IconButtonProps } from 'platework/src/components/IconButton';
import type { ListAddButtonProps } from 'platework/src/components/ListAddButton';
import type { ListGroupProps } from 'platework/src/components/ListGroup';
import type { ListRowProps } from 'platework/src/components/ListRow';
import type { MenuButtonProps } from 'platework/src/components/MenuButton';
import type { ModalFooterProps } from 'platework/src/components/ModalFooter';
import type { ModalHeaderFrameProps } from 'platework/src/components/ModalHeader';
import type {
  NewNumericalInputBoxProps,
  NewNumericalInputStepButtonProps,
} from 'platework/src/components/NewNumericalInput';
import type {
  NumericInputBoxProps,
  NumericInputStepButtonProps,
} from 'platework/src/components/NumericInput';
import type { NumericTextFieldBoxProps } from 'platework/src/components/NumericTextField';
import type { OptionsMultiSelectorRowProps } from 'platework/src/components/OptionsMultiSelector/OptionsMultiSelector';
import type { OptionsSelectorRowProps } from 'platework/src/components/OptionsSelector';
import type { PickerButtonProps } from 'platework/src/components/PickerButton';
import type { ProgressBarProps } from 'platework/src/components/ProgressBar';
import type { QuoteCalloutProps } from 'platework/src/components/QuoteCallout';
import type { ScrollCueKeyProps } from 'platework/src/components/ScrollCueKey';
import type { SectionLabelProps } from 'platework/src/components/SectionLabel';
import type { SegmentedControlProps } from 'platework/src/components/SegmentedControl';
import type { SheetSurfaceProps } from 'platework/src/components/SheetSurface';
import type { SkinTagProps } from 'platework/src/components/SkinTag';
import type { SliderProps } from 'platework/src/components/Slider';
import type { SnackbarBodyProps } from 'platework/src/components/Snackbar';
import type { StatStripTilesProps } from 'platework/src/components/StatStrip';
import type {
  StepperInlineInputBoxProps,
  StepperInlineInputStepButtonProps,
} from 'platework/src/components/StepperInlineInput';
import type {
  StepperInputStepKeyProps,
  StepperInputValueSlotProps,
} from 'platework/src/components/StepperInput';
import type { SwitchProps } from 'platework/src/components/Switch';
import type { TextInputBoxProps, TextInputLabelProps } from 'platework/src/components/TextInput';
import type { ToggleInputProps } from 'platework/src/components/ToggleInput';
import type { WeekdayPickerProps } from 'platework/src/components/WeekdayPicker';
import type { OverrideName } from 'platework/src/config/types';
import type { DecorLayerProps } from 'platework/src/skin/DecorLayer';
import type { SkinBoxProps, SkinPressableProps } from 'platework/src/skin/SkinBox';
import type { SkinSurfaceProps } from 'platework/src/skin/SkinSurface';
import type { StickerProps } from 'platework/src/skin/Sticker';
import type { StickerTextProps } from 'platework/src/skin/StickerText';
import type { ComponentType, Ref } from 'react';
import type { ScrollViewInstance, ScrollViewProps } from 'react-native';

import { chipRowScrollView } from '../chipRowScrollView';

import { FlatAccordionSegment } from './FlatAccordionSegment';
import { FlatBackButton } from './FlatBackButton';
import { FlatButton } from './FlatButton';
import { FlatCalendarDayFace } from './FlatCalendarDayFace';
import { FlatCheckBoxIndicator } from './FlatCheckBoxIndicator';
import { FlatChevronIndicator } from './FlatChevronIndicator';
import { FlatChip } from './FlatChip';
import { FlatChoiceList } from './FlatChoiceList';
import { FlatChoiceRow } from './FlatChoiceRow';
import { FlatDecorLayer } from './FlatDecorLayer';
import { FlatDialogHeaderCloseKey, FlatDialogHeaderFrame } from './FlatDialogHeader';
import { FlatDialogSurface } from './FlatDialogSurface';
import { FlatGenericCard } from './FlatGenericCard';
import { FlatHeaderBarFrame } from './FlatHeaderBarFrame';
import { FlatIconButton } from './FlatIconButton';
import { FlatListAddButton } from './FlatListAddButton';
import { FlatListGroup } from './FlatListGroup';
import { FlatListRow } from './FlatListRow';
import { FlatMenuButton } from './FlatMenuButton';
import { FlatModalFooter } from './FlatModalFooter';
import { FlatModalHeaderAccent, FlatModalHeaderFrame } from './FlatModalHeader';
import { FlatNewNumericalInputBox, FlatNewNumericalInputStepButton } from './FlatNewNumericalInput';
import { FlatNumericInputBox, FlatNumericInputStepButton } from './FlatNumericInput';
import { FlatNumericTextFieldBox } from './FlatNumericTextFieldBox';
import { FlatOptionsMultiSelectorRow } from './FlatOptionsMultiSelectorRow';
import { FlatOptionsSelectorRow } from './FlatOptionsSelectorRow';
import { FlatPickerButton } from './FlatPickerButton';
import { FlatProgressBar } from './FlatProgressBar';
import { FlatQuoteCallout } from './FlatQuoteCallout';
import { FlatScrollCueKey } from './FlatScrollCueKey';
import { FlatSectionLabel } from './FlatSectionLabel';
import { FlatSegmentedControl } from './FlatSegmentedControl';
import { FlatSheetGrip } from './FlatSheetGrip';
import { FlatSheetSurface } from './FlatSheetSurface';
import { FlatSkinBox, FlatSkinPressable } from './FlatSkinBox';
import { FlatSkinSurface } from './FlatSkinSurface';
import { FlatSkinTag } from './FlatSkinTag';
import { FlatSnackbarBody } from './FlatSnackbarBody';
import { FlatStatTiles } from './FlatStatTiles';
import {
  FlatStepperInlineInputBox,
  FlatStepperInlineInputStepButton,
} from './FlatStepperInlineInput';
import { FlatStepperInputStepKey, FlatStepperInputValueSlot } from './FlatStepperInput';
import { FlatSticker } from './FlatSticker';
import { FlatStickerText } from './FlatStickerText';
import { FlatSwitch } from './FlatSwitch';
import { FlatTextInputBox, FlatTextInputLabel } from './FlatTextInput';
import { FlatToggleInput } from './FlatToggleInput';
import { FlatWeekdayPicker } from './FlatWeekdayPicker';

type SlotProps = {
  'Accordion.Segment': AccordionSegmentProps;
  BackButton: BackButtonProps;
  Button: ButtonProps;
  'CalendarMonth.Day': CalendarDayFaceProps;
  CheckBoxIndicator: CheckBoxIndicatorProps;
  ChevronIndicator: ChevronIndicatorProps;
  Chip: ChipProps;
  'ChipScroller.ScrollView': ScrollViewProps & { ref?: Ref<ScrollViewInstance> };
  ChoiceList: ChoiceListProps;
  ChoiceRow: ChoiceRowProps;
  DecorLayer: DecorLayerProps;
  'DialogHeader.CloseKey': DialogHeaderCloseKeyProps;
  'DialogHeader.Frame': DialogHeaderFrameProps;
  DialogSurface: DialogSurfaceProps;
  GenericCard: GenericCardProps;
  'HeaderBar.Frame': HeaderBarFrameProps;
  IconButton: IconButtonProps;
  ListAddButton: ListAddButtonProps;
  ListGroup: ListGroupProps;
  ListRow: ListRowProps;
  MenuButton: MenuButtonProps;
  ModalFooter: ModalFooterProps;
  'ModalHeader.Accent': object;
  'ModalHeader.Frame': ModalHeaderFrameProps;
  'NewNumericalInput.Box': NewNumericalInputBoxProps;
  'NewNumericalInput.StepButton': NewNumericalInputStepButtonProps;
  'NumericInput.Box': NumericInputBoxProps;
  'NumericInput.StepButton': NumericInputStepButtonProps;
  'NumericTextField.Box': NumericTextFieldBoxProps;
  'OptionsMultiSelector.Row': OptionsMultiSelectorRowProps;
  'OptionsSelector.Row': OptionsSelectorRowProps;
  PickerButton: PickerButtonProps;
  ProgressBar: ProgressBarProps;
  QuoteCallout: QuoteCalloutProps;
  ScrollCueKey: ScrollCueKeyProps;
  SectionLabel: SectionLabelProps;
  SegmentedControl: SegmentedControlProps;
  SheetGrip: object;
  SheetSurface: SheetSurfaceProps;
  SkinBox: SkinBoxProps;
  SkinPressable: SkinPressableProps;
  SkinSurface: SkinSurfaceProps;
  SkinTag: SkinTagProps;
  Slider: SliderProps;
  'Snackbar.Body': SnackbarBodyProps;
  'StatStrip.Tiles': StatStripTilesProps;
  'StepperInlineInput.Box': StepperInlineInputBoxProps;
  'StepperInlineInput.StepButton': StepperInlineInputStepButtonProps;
  'StepperInput.StepKey': StepperInputStepKeyProps;
  'StepperInput.ValueSlot': StepperInputValueSlotProps;
  Sticker: StickerProps;
  StickerText: StickerTextProps;
  Switch: SwitchProps;
  'TextInput.Box': TextInputBoxProps;
  'TextInput.Label': TextInputLabelProps;
  ToggleInput: ToggleInputProps;
  WeekdayPicker: WeekdayPickerProps;
};

type DrawnByItsParts = 'CheckRadioBox';

type FlatOverrides = {
  [Slot in Exclude<OverrideName, DrawnByItsParts>]: ComponentType<SlotProps[Slot]>;
};

export const FLAT_OVERRIDES: FlatOverrides = {
  'Accordion.Segment': FlatAccordionSegment,
  BackButton: FlatBackButton,
  Button: FlatButton,
  'CalendarMonth.Day': FlatCalendarDayFace,
  CheckBoxIndicator: FlatCheckBoxIndicator,
  ChevronIndicator: FlatChevronIndicator,
  Chip: FlatChip,
  get 'ChipScroller.ScrollView'() {
    return chipRowScrollView();
  },
  ChoiceList: FlatChoiceList,
  ChoiceRow: FlatChoiceRow,
  DecorLayer: FlatDecorLayer,
  'DialogHeader.CloseKey': FlatDialogHeaderCloseKey,
  'DialogHeader.Frame': FlatDialogHeaderFrame,
  DialogSurface: FlatDialogSurface,
  GenericCard: FlatGenericCard,
  'HeaderBar.Frame': FlatHeaderBarFrame,
  IconButton: FlatIconButton,
  ListAddButton: FlatListAddButton,
  ListGroup: FlatListGroup,
  ListRow: FlatListRow,
  MenuButton: FlatMenuButton,
  ModalFooter: FlatModalFooter,
  'ModalHeader.Accent': FlatModalHeaderAccent,
  'ModalHeader.Frame': FlatModalHeaderFrame,
  'NewNumericalInput.Box': FlatNewNumericalInputBox,
  'NewNumericalInput.StepButton': FlatNewNumericalInputStepButton,
  'NumericInput.Box': FlatNumericInputBox,
  'NumericInput.StepButton': FlatNumericInputStepButton,
  'NumericTextField.Box': FlatNumericTextFieldBox,
  'OptionsMultiSelector.Row': FlatOptionsMultiSelectorRow,
  'OptionsSelector.Row': FlatOptionsSelectorRow,
  PickerButton: FlatPickerButton,
  ProgressBar: FlatProgressBar,
  QuoteCallout: FlatQuoteCallout,
  ScrollCueKey: FlatScrollCueKey,
  SectionLabel: FlatSectionLabel,
  SegmentedControl: FlatSegmentedControl,
  SheetGrip: FlatSheetGrip,
  SheetSurface: FlatSheetSurface,
  SkinBox: FlatSkinBox,
  SkinPressable: FlatSkinPressable,
  SkinSurface: FlatSkinSurface,
  SkinTag: FlatSkinTag,
  // Loaded on first use: it pulls in the native slider module.
  get Slider() {
    return (require('./FlatSlider') as typeof import('./FlatSlider')).FlatSlider;
  },
  'Snackbar.Body': FlatSnackbarBody,
  'StatStrip.Tiles': FlatStatTiles,
  'StepperInlineInput.Box': FlatStepperInlineInputBox,
  'StepperInlineInput.StepButton': FlatStepperInlineInputStepButton,
  'StepperInput.StepKey': FlatStepperInputStepKey,
  'StepperInput.ValueSlot': FlatStepperInputValueSlot,
  Sticker: FlatSticker,
  StickerText: FlatStickerText,
  Switch: FlatSwitch,
  'TextInput.Box': FlatTextInputBox,
  'TextInput.Label': FlatTextInputLabel,
  ToggleInput: FlatToggleInput,
  WeekdayPicker: FlatWeekdayPicker,
};
