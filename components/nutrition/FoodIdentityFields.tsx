import { AlignLeft, Cookie, Heart, ImagePlus, Pencil, Trash2 } from 'lucide-react-native';
import { TextInput } from 'platework/src/components/TextInput';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import { BarcodeInput } from '@/components/BarcodeInput';
import { useTheme } from '@/hooks/useTheme';
import type { FoodEditFields } from '@/utils/foodEditForm';
import type { FoodFormSetter } from '@/utils/foodFormFields';

type FoodIdentityFieldsProps = {
  form: FoodEditFields;
  setField: FoodFormSetter;
  onScanPress?: () => void;
  onPickImage: () => void;
  onRemoveImage: () => void;
};

export function FoodNameField({
  form,
  setField,
  maxLength,
}: Pick<FoodIdentityFieldsProps, 'form' | 'setField'> & { maxLength?: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <TextInput
      label={t('food.newCustomFood.foodName')}
      value={form.foodName}
      onChangeText={(value) => setField('foodName', value)}
      placeholder={t('food.newCustomFood.foodNamePlaceholder')}
      icon={<Pencil size={theme.iconSize.md} color={theme.colors.text.tertiary} />}
      required
      maxLength={maxLength}
    />
  );
}

export function FoodIdentityFields({
  form,
  setField,
  onScanPress,
  onPickImage,
  onRemoveImage,
}: FoodIdentityFieldsProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <>
      <FoodNameField form={form} setField={setField} />

      <BarcodeInput
        label={t('food.newCustomFood.barcode')}
        value={form.barcode}
        onChangeText={(value) => setField('barcode', value)}
        placeholder={t('food.newCustomFood.barcodePlaceholder')}
        onScanPress={onScanPress}
      />

      <TextInput
        label={t('food.newCustomFood.brand')}
        value={form.brand}
        onChangeText={(value) => setField('brand', value)}
        placeholder={t('food.newCustomFood.brandPlaceholder')}
        icon={<Cookie size={theme.iconSize.md} color={theme.colors.text.tertiary} />}
      />

      <TextInput
        label={t('food.newCustomFood.description')}
        value={form.description}
        onChangeText={(value) => setField('description', value)}
        placeholder={t('food.newCustomFood.descriptionPlaceholder')}
        icon={<AlignLeft size={theme.iconSize.md} color={theme.colors.text.tertiary} />}
        multiline
      />

      <View>
        <Text className="mb-2 ml-1 text-sm font-medium text-text-secondary">
          {t('common.photo')}
        </Text>
        {form.imageUrl ? (
          <View className="relative h-48 w-full overflow-hidden rounded-card">
            <Image source={{ uri: form.imageUrl }} className="h-full w-full" resizeMode="cover" />
            <View className="absolute bottom-2 right-2 flex-row gap-2">
              <SkinPressable
                accessibilityRole="button"
                accessibilityLabel={t('food.newCustomFood.addPhoto')}
                onPress={onPickImage}
                style={{
                  width: 40,
                  height: 40,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: theme.borderRadius.lg,
                  backgroundColor: theme.colors.background.tint,
                  borderWidth: theme.borderWidth.thin,
                  borderColor: theme.colors.border.default,
                }}
              >
                <ImagePlus size={theme.iconSize.sm} color={theme.colors.accent.primary} />
              </SkinPressable>
              <SkinPressable
                accessibilityRole="button"
                accessibilityLabel={t('common.delete')}
                onPress={onRemoveImage}
                style={{
                  width: 40,
                  height: 40,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: theme.borderRadius.lg,
                  backgroundColor: theme.colors.background.tint,
                  borderWidth: theme.borderWidth.thin,
                  borderColor: theme.colors.border.default,
                }}
              >
                <Trash2 size={theme.iconSize.sm} color={theme.colors.status.error} />
              </SkinPressable>
            </View>
          </View>
        ) : (
          <SkinPressable
            accessibilityRole="button"
            accessibilityLabel={t('food.newCustomFood.addPhoto')}
            onPress={onPickImage}
            className="h-32 w-full flex-col items-center justify-center rounded-card border-2 border-dashed border-ink/10 bg-bg-tint"
          >
            <ImagePlus size={theme.iconSize.xl} color={theme.colors.text.tertiary} />
            <Text className="mt-2 text-sm text-text-tertiary">
              {t('food.newCustomFood.addPhoto')}
            </Text>
          </SkinPressable>
        )}
      </View>

      <ToggleInput
        items={[
          {
            key: 'favorite',
            label: t('food.newCustomFood.addToFavorites'),
            icon: (
              <Heart
                size={theme.iconSize.md}
                color={
                  form.isFavorite ? theme.colors.status.errorLight : theme.colors.text.tertiary
                }
                fill={form.isFavorite ? theme.colors.status.errorLight : 'transparent'}
              />
            ),
            value: form.isFavorite,
            onValueChange: (value) => setField('isFavorite', value),
          },
        ]}
      />
    </>
  );
}
