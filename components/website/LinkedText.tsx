import { BRAND_GREEN_BRIGHT } from '@/components/website/websiteColors';

const WEB_ADDRESS = /(https:\/\/[^\s,;]*[^\s,;.!?)])/;

export function LinkedText({ text }: { text: string }) {
  return (
    <>
      {text.split(WEB_ADDRESS).map((part, index) =>
        part.startsWith('https://') ? (
          <a
            key={index}
            href={part}
            className="break-words hover:underline"
            style={{ color: BRAND_GREEN_BRIGHT }}
          >
            {part}
          </a>
        ) : (
          part
        )
      )}
    </>
  );
}
