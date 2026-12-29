import type { ThemeConfig } from 'platework/src/config/types';

import { FlatAccordionSegment } from './FlatAccordionSegment';
import { FlatBackButton } from './FlatBackButton';
import { FlatButton } from './FlatButton';
import { FlatCheckBoxIndicator } from './FlatCheckBoxIndicator';
import { FlatChevronIndicator } from './FlatChevronIndicator';
import { FlatChip } from './FlatChip';
import { FlatChoiceList } from './FlatChoiceList';
import { FlatChoiceRow } from './FlatChoiceRow';
import { FlatDecorLayer } from './FlatDecorLayer';
import { FlatGenericCard } from './FlatGenericCard';
import { FlatIconButton } from './FlatIconButton';
import { FlatListAddButton } from './FlatListAddButton';
import { FlatListGroup } from './FlatListGroup';
import { FlatListRow } from './FlatListRow';
import { FlatMenuButton } from './FlatMenuButton';
import { FlatNewNumericalInputBox, FlatNewNumericalInputStepButton } from './FlatNewNumericalInput';
import { FlatNumericInputBox, FlatNumericInputStepButton } from './FlatNumericInput';
import { FlatNumericTextFieldBox } from './FlatNumericTextFieldBox';
import { FlatOptionsMultiSelectorRow } from './FlatOptionsMultiSelectorRow';
import { FlatPickerButton } from './FlatPickerButton';
import { FlatProgressBar } from './FlatProgressBar';
import { FlatQuoteCallout } from './FlatQuoteCallout';
import { FlatSectionLabel } from './FlatSectionLabel';
import { FlatSegmentedControl } from './FlatSegmentedControl';
import { FlatSkinBox, FlatSkinPressable } from './FlatSkinBox';
import { FlatSkinSurface } from './FlatSkinSurface';
import { FlatSkinTag } from './FlatSkinTag';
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

/**
 * Musclog's flat look. `platework` draws plated only; while the skin is flat these
 * replace the library's components, everywhere the library draws them.
 */
export const FLAT_OVERRIDES: NonNullable<ThemeConfig['overrides']> = {
  'Accordion.Segment': FlatAccordionSegment,
  BackButton: FlatBackButton,
  Button: FlatButton,
  CheckBoxIndicator: FlatCheckBoxIndicator,
  ChevronIndicator: FlatChevronIndicator,
  Chip: FlatChip,
  ChoiceList: FlatChoiceList,
  ChoiceRow: FlatChoiceRow,
  DecorLayer: FlatDecorLayer,
  GenericCard: FlatGenericCard,
  IconButton: FlatIconButton,
  ListAddButton: FlatListAddButton,
  ListGroup: FlatListGroup,
  ListRow: FlatListRow,
  MenuButton: FlatMenuButton,
  'NewNumericalInput.Box': FlatNewNumericalInputBox,
  'NewNumericalInput.StepButton': FlatNewNumericalInputStepButton,
  'NumericInput.Box': FlatNumericInputBox,
  'NumericInput.StepButton': FlatNumericInputStepButton,
  'NumericTextField.Box': FlatNumericTextFieldBox,
  'OptionsMultiSelector.Row': FlatOptionsMultiSelectorRow,
  PickerButton: FlatPickerButton,
  ProgressBar: FlatProgressBar,
  QuoteCallout: FlatQuoteCallout,
  SectionLabel: FlatSectionLabel,
  SegmentedControl: FlatSegmentedControl,
  SkinBox: FlatSkinBox,
  SkinPressable: FlatSkinPressable,
  SkinSurface: FlatSkinSurface,
  SkinTag: FlatSkinTag,
  // Loaded on first use: it pulls in the native slider module.
  get Slider() {
    return (require('./FlatSlider') as typeof import('./FlatSlider')).FlatSlider;
  },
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
