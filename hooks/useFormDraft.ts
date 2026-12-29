import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { ZodType } from 'zod';

import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { deleteDraft, type DraftKind, readDraftEntry, writeDraft } from '@/utils/drafts/draftStore';
import { inBackground } from '@/utils/inBackground';
import { createThrottledEmitter, type ThrottledEmitter } from '@/utils/throttledEmitter';

export const DRAFT_SAVE_INTERVAL_MS = 800;

type FormDraftOptions<T> = {
  kind: DraftKind;
  schema: ZodType<T>;
  visible: boolean;
  enabled: boolean;
  ready?: boolean;
  data: T | null;
  // Async consumers claim the draft immediately before applying their resolved fields.
  onRestore: (data: T, claim: () => boolean) => void | Promise<void>;
};

export function useFormDraft<T>({
  kind,
  schema,
  visible,
  enabled,
  ready = true,
  data,
  onRestore,
}: FormDraftOptions<T>) {
  const active = visible && enabled && ready;
  const [isRestored, setIsRestored] = useSubModalVisibility(visible);
  const emitter = useRef<ThrottledEmitter<string> | null>(null);
  const owns = useRef(false);
  const wasDirty = useRef(false);
  const isSaved = useRef(false);
  const serialized = data === null ? null : JSON.stringify(data);

  // The generation also guards async lookups made by individual forms during resume.
  const generation = useRef<symbol | null>(null);
  const [availableAt, setAvailableAt] = useKeyedState<number | null>(
    () => null,
    [active, kind, serialized !== null]
  );
  const cancelResume = useCallback(() => {
    generation.current = Symbol();
    setAvailableAt(null);
  }, [setAvailableAt]);

  const resume = () => {
    if (!active || serialized !== null || availableAt === null) {
      return;
    }

    cancelResume();
    const request = generation.current;
    const canApply = () => generation.current === request;
    // Recheck expiry and identity in case the form was left open in the background.
    const apply = async () => {
      const entry = await readDraftEntry(kind, schema);
      if (!canApply() || !entry || entry.savedAt !== availableAt) {
        return;
      }

      const claim = () => {
        if (!canApply()) {
          return false;
        }

        owns.current = true;
        setIsRestored(true);
        return true;
      };

      const pending = onRestore(entry.data, claim);
      if (pending) {
        await pending;
      } else {
        claim();
      }
    };

    inBackground(apply(), 'useFormDraft.resume');
  };

  const discard = () => {
    if (availableAt === null || serialized !== null) {
      return;
    }

    cancelResume();
    inBackground(deleteDraft(kind), 'useFormDraft.discard');
  };

  useEffect(() => {
    if (!active) {
      return;
    }

    owns.current = false;
    wasDirty.current = false;
    isSaved.current = false;
    const throttled = createThrottledEmitter<string>((json) => {
      inBackground(writeDraft(kind, JSON.parse(json)), 'useFormDraft.save');
    }, DRAFT_SAVE_INTERVAL_MS);
    emitter.current = throttled;
    const request = Symbol();
    generation.current = request;
    inBackground(
      readDraftEntry(kind, schema).then((entry) => {
        if (entry && generation.current === request) {
          setAvailableAt(entry.savedAt);
        }
      }),
      'useFormDraft.offer'
    );
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        throttled.flush();
      }
    });

    return () => {
      generation.current = null;
      subscription.remove();
      throttled.flush();
      emitter.current = null;
    };
  }, [active, kind, schema, setAvailableAt]);

  useEffect(() => {
    if (!active) {
      return;
    }

    if (serialized !== null) {
      generation.current = Symbol();
      if (!isSaved.current) {
        owns.current = true;
        wasDirty.current = true;
        emitter.current?.push(serialized);
      }

      return;
    }

    isSaved.current = false;
    if (wasDirty.current) {
      wasDirty.current = false;
      owns.current = false;
      emitter.current?.cancel();
      inBackground(deleteDraft(kind), 'useFormDraft.clear');
    }
  }, [active, serialized, kind]);

  const drop = useCallback(() => {
    cancelResume();
    emitter.current?.cancel();
    wasDirty.current = false;
    if (!owns.current) {
      return Promise.resolve();
    }

    owns.current = false;

    return deleteDraft(kind);
  }, [cancelResume, kind]);

  const complete = useCallback(() => {
    isSaved.current = true;
    setIsRestored(false);
    inBackground(drop(), 'useFormDraft.complete');
  }, [drop, setIsRestored]);

  const startOver = useCallback(() => {
    setIsRestored(false);
    inBackground(drop(), 'useFormDraft.startOver');
  }, [drop, setIsRestored]);

  return { availableAt, resume, discard, cancelResume, restored: isRestored, startOver, complete };
}
