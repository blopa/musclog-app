import { extractJsonCandidate, utf8ByteLength } from '@/utils/aiOnboarding/contractParse';
import type { DocumentParseError } from '@/utils/externalDocument';
import { findOpenLinkInText, type OpenLinkKind } from '@/utils/openLink';

export type OpenDocumentError = Extract<
  DocumentParseError,
  'empty' | 'tooLarge' | 'notJson' | 'wrongSchema'
>;

const RAW_TEXT_FACTOR = 4;

export function readDocumentText<R extends { ok: boolean }>({
  text,
  kind,
  maxBytes,
  parseJson,
  fail,
  prefersBlock,
}: {
  text: string;
  kind: OpenLinkKind;
  maxBytes: number;
  parseJson: (json: string) => R;
  fail: (error: OpenDocumentError) => R;
  prefersBlock?: (fromBlock: R, fromLink: R) => boolean;
}): R {
  if (!text.trim()) {
    return fail('empty');
  }

  const rawBytes = utf8ByteLength(text);
  if (rawBytes > maxBytes * RAW_TEXT_FACTOR) {
    return fail('tooLarge');
  }

  const link = findOpenLinkInText(text);
  if (!link) {
    return rawBytes > maxBytes ? fail('tooLarge') : parseJson(text);
  }

  if (link.kind !== kind) {
    return fail('wrongSchema');
  }

  if (utf8ByteLength(link.payload) > maxBytes) {
    return fail('tooLarge');
  }

  const fromLink = parseJson(link.payload);
  if (fromLink.ok && !prefersBlock) {
    return fromLink;
  }

  const block = extractJsonCandidate(text);
  if (block && utf8ByteLength(block) <= maxBytes) {
    const fromBlock = parseJson(block);
    if (fromBlock.ok && (!fromLink.ok || prefersBlock?.(fromBlock, fromLink))) {
      return fromBlock;
    }
  }

  return fromLink;
}

export function parseJsonDocument<R>(
  text: string,
  normalize: (parsed: unknown) => R,
  fail: (error: 'notJson') => R
): R {
  const candidate = extractJsonCandidate(text);
  if (!candidate) {
    return fail('notJson');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    return fail('notJson');
  }

  return normalize(parsed);
}

export function documentParser<R extends { ok: boolean }>({
  kind,
  maxBytes,
  normalize,
  fail,
  prefersBlock,
}: {
  kind: OpenLinkKind;
  maxBytes: number;
  normalize: (parsed: unknown) => R;
  fail: (error: OpenDocumentError) => R;
  prefersBlock?: (fromBlock: R, fromLink: R) => boolean;
}): (text: string) => R {
  return (text) =>
    readDocumentText<R>({
      text,
      kind,
      maxBytes,
      parseJson: (json) => parseJsonDocument(json, normalize, fail),
      fail,
      prefersBlock,
    });
}
