import { OPEN_LINK_BASE_URL, OPEN_LINK_SUGGESTED_MAX_CHARS, type OpenLinkKind } from './openLink';

export const isAssistantInstructions = (text: string): boolean =>
  text.trimStart().startsWith('# Musclog ');

export function buildOpenLinkSteps({
  kind,
  fileName,
  firstStep,
  leaveOutOfLongLink,
}: {
  kind: OpenLinkKind;
  fileName: string;
  firstStep: number;
  leaveOutOfLongLink?: string;
}): string[] {
  const tooLong = `the link would be longer than ${OPEN_LINK_SUGGESTED_MAX_CHARS} characters`;
  const whenTooLong = leaveOutOfLongLink
    ? [
        `If ${tooLong}, make it from a copy of the JSON without ${leaveOutOfLongLink}. Keep them in the code block below, and tell the person that this link logs the food without them: to include them they copy only the code block and use Paste JSON in Musclog. If the link is still too long, or you cannot encode it reliably, skip the link and say so.`,
      ]
    : [`If you cannot encode it reliably, or ${tooLong}, skip the link and say so.`];
  const blockContents = leaveOutOfLongLink ? 'complete' : 'same';

  const steps = [
    'Minify the JSON: no spaces and no line breaks outside of strings.',
    "Percent-encode the minified JSON: every character except A-Z a-z 0-9 - _ . ~ becomes %XX (UTF-8 bytes). That includes spaces, quotes, braces, commas, colons and also ( ) ! ' *, because an unescaped \")\" ends a link early. If you can run code, use Python: urllib.parse.quote(minified, safe=''), then decode the link back and check it equals the JSON.",
    `Write one markdown link, exactly: [Open in Musclog](${OPEN_LINK_BASE_URL}#${kind}=<encoded JSON>). The fragment is "${kind}=" followed by the encoded JSON: no query string, and nothing else in the URL.`,
    ...whenTooLong,
    `Always put the ${blockContents} JSON right after the link in one single JSON code block and nothing else inside the block, introduced as the fallback: "If the link does not open Musclog, copy this block (or the link) and use Paste JSON in Musclog." If you could not validate the JSON, say so explicitly.`,
    `If you can create files, you may also attach the JSON as a downloadable file named ${fileName}.`,
    'Finish by telling the person to open the link on the phone that has Musclog installed. Their chat app may ask them to confirm opening an external link; that is expected.',
  ];

  return steps.map((step, index) => `${firstStep + index}. ${step}`);
}
