import { Text } from 'react-native';

import { parseStruckText, struckSpokenLabel } from '@/utils/freshStart/struckText';

type StruckTextProps = {
  text: string;
  className?: string;
  testID?: string;
};

export function StruckText({ text, className, testID }: StruckTextProps) {
  return (
    <Text className={className} accessibilityLabel={struckSpokenLabel(text)} testID={testID}>
      {parseStruckText(text).map((segment, index) =>
        segment.struck ? (
          <Text key={index} className="text-text-secondary line-through">
            {segment.text}
          </Text>
        ) : (
          segment.text
        )
      )}
    </Text>
  );
}
