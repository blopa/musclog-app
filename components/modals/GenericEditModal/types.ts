type BaseFieldConfig = {
  key: string;
  label: string;
  required?: boolean;
  hidden?: boolean;
  validate?: (value: unknown) => string | null;
};

export type TextFieldConfig = BaseFieldConfig & {
  type: 'text';
  placeholder?: string;
  multiline?: boolean;
};

export type NumberFieldConfig = BaseFieldConfig & {
  type: 'number';
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  maxFractionDigits?: number;
  clearable?: boolean;
  clearLabel?: string;
  unsetPlaceholder?: string;
};

export type BooleanFieldConfig = BaseFieldConfig & {
  type: 'boolean';
  subtitle?: string;
};

export type SelectFieldConfig = BaseFieldConfig & {
  type: 'select';
  options: {
    value: string | number;
    label: string;
  }[];
};

export type DateFieldConfig = BaseFieldConfig & {
  type: 'date';
  clearable?: boolean;
  clearLabel?: string;
  unsetPlaceholder?: string;
};

export type IconFieldConfig = BaseFieldConfig & {
  type: 'icon';
};

export type EditFieldConfig =
  | TextFieldConfig
  | NumberFieldConfig
  | BooleanFieldConfig
  | SelectFieldConfig
  | DateFieldConfig
  | IconFieldConfig;

export type EditFormValues = Record<string, string | number | boolean | undefined | null>;

export type GenericEditModalProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  fields: EditFieldConfig[];
  initialValues: EditFormValues;
  onSave: (values: EditFormValues) => Promise<void>;
  isLoading?: boolean;
  loadError?: string;
  submitLabel?: string;
  hint?: string;
};
