/**
 * Optical transfer — the receiving half.
 *
 * THE RULE THAT SHAPES THIS FILE: `onCodeScanned` is `useCallback(…, [])` and writes only to refs.
 * No `setState` on the scanner path. MLKit fires it 15–30 times a second, and driving a React
 * render at that rate starves the very thread doing the decode bookkeeping. A 250 ms interval
 * publishes derived state instead.
 *
 * That interval also owns the transition out of `collecting` — never the scanner callback — so
 * camera teardown and container unpacking never run inside a native callback.
 *
 * Progress tracks FRAMES COLLECTED, not blocks solved: LT peeling back-loads, so a bar driven by
 * solved blocks sits near zero for most of the transfer and then teleports.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
// `import type` (not a value import of type specifiers): the module throws at init on web, so the
// declaration must be erased at build time rather than left as a side-effect import.
import type { Code, CodeScannerFrame } from 'react-native-vision-camera';

import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import {
  OpticalContainerError,
  type OpticalContainerErrorCode,
  type OpticalContainerMeta,
  parseOpticalContainerHeader,
  unpackOpticalContainer,
} from '@/utils/optical/container';
import { NoSignalHintTimer } from '@/utils/optical/noSignal';
import { averagePayloadBytesPerSecond, estimateTransferProgress } from '@/utils/optical/progress';
import { OpticalReceiver } from '@/utils/optical/receiverSession';

export type OpticalReceiverPhase = 'collecting' | 'unpacking' | 'passphrase' | 'verified' | 'error';

export interface OpticalReceiverState {
  phase: OpticalReceiverPhase;
  fraction: number;
  etaSeconds?: number;
  framesNew: number;
  framesDup: number;
  sourceBlocks: number;
  solvedBlocks: number;
  payloadBytes: number;
  elapsedSeconds: number;
  averageBytesPerSecond: number;
  analysisFrame?: { width: number; height: number };
  showNoSignalHint: boolean;
  meta?: OpticalContainerMeta;
  errorCode?: OpticalContainerErrorCode | 'checksum-failed';
  errorMessage?: string;
}

const initialState: OpticalReceiverState = {
  averageBytesPerSecond: 0,
  elapsedSeconds: 0,
  fraction: 0,
  framesDup: 0,
  framesNew: 0,
  payloadBytes: 0,
  phase: 'collecting',
  showNoSignalHint: false,
  solvedBlocks: 0,
  sourceBlocks: 0,
};

export function useOpticalReceiver(options: { active: boolean }) {
  const { active } = options;
  const [state, setState] = useState<OpticalReceiverState>(initialState);

  const receiverRef = useRef(new OpticalReceiver());
  const noSignalRef = useRef(new NoSignalHintTimer());
  const analysisRef = useRef<undefined | { width: number; height: number }>(undefined);
  const outcomeRef = useRef<null | 'checksum-failed' | 'complete'>(null);
  const leftCollectingRef = useRef(false);
  const containerRef = useRef<null | Uint8Array>(null);
  const jsonRef = useRef<null | string>(null);
  const unpackingRef = useRef(false);
  const generationRef = useRef(0);

  useKeepScreenAwake('optical-receive', active);

  const onCodeScanned = useCallback((codes: Code[], frame: CodeScannerFrame) => {
    analysisRef.current = { height: frame.height, width: frame.width };
    if (outcomeRef.current) {
      return;
    }

    for (const code of codes) {
      if (!code.value) {
        continue;
      }

      const result = receiverRef.current.accept(code.value, Date.now());
      if (result !== 'ignored') {
        noSignalRef.current.frameDecoded();
      }

      if (result === 'complete') {
        containerRef.current = receiverRef.current.takeContainer();
        outcomeRef.current = 'complete';
        return;
      }

      if (result === 'checksum-failed') {
        outcomeRef.current = 'checksum-failed';
        return;
      }
    }
  }, []);

  const unpack = useCallback(async (passphrase?: string) => {
    const container = containerRef.current;
    if (!container || unpackingRef.current) {
      return;
    }

    const generation = generationRef.current;
    const isCurrent = () => generationRef.current === generation;

    unpackingRef.current = true;
    try {
      const headerMeta = parseOpticalContainerHeader(container);
      if (!isCurrent()) {
        return;
      }

      setState((previous) => ({ ...previous, meta: headerMeta, phase: 'unpacking' }));
      const { json, meta } = await unpackOpticalContainer(container, { passphrase });
      if (!isCurrent()) {
        return;
      }

      jsonRef.current = json;
      setState((previous) => ({ ...previous, meta, phase: 'verified' }));
    } catch (error) {
      if (!isCurrent()) {
        return;
      }

      const code =
        error instanceof OpticalContainerError
          ? error.code
          : ('checksum' as OpticalContainerErrorCode);

      setState((previous) => ({
        ...previous,
        errorCode: code,
        errorMessage: error instanceof Error ? error.message : String(error),
        phase: code === 'needs-passphrase' || code === 'bad-passphrase' ? 'passphrase' : 'error',
      }));
    } finally {
      if (isCurrent()) {
        unpackingRef.current = false;
      }
    }
  }, []);

  const reset = useCallback(() => {
    generationRef.current++;
    receiverRef.current.reset();
    noSignalRef.current = new NoSignalHintTimer();
    noSignalRef.current.cameraStarted(Date.now());
    outcomeRef.current = null;
    leftCollectingRef.current = false;
    containerRef.current = null;
    jsonRef.current = null;
    unpackingRef.current = false;
    setState(initialState);
  }, []);

  const submitPassphrase = useCallback(
    (passphrase: string) => {
      void unpack(passphrase);
    },
    [unpack]
  );

  const dismissNoSignalHint = useCallback(() => {
    noSignalRef.current.dismiss(Date.now());
    setState((previous) => ({ ...previous, showNoSignalHint: false }));
  }, []);

  const takeJson = useCallback(() => jsonRef.current, []);

  const cameraStarted = useCallback(() => {
    noSignalRef.current.cameraStarted(Date.now());
  }, []);

  useEffect(() => {
    if (!active) {
      return;
    }

    const id = setInterval(() => {
      const stats = receiverRef.current.stats;
      const now = Date.now();
      const elapsed = stats.startedAtMs ? (now - stats.startedAtMs) / 1000 : 0;
      const progress = estimateTransferProgress(
        stats.k,
        stats.framesNew,
        elapsed,
        stats.solvedBlocks
      );

      noSignalRef.current.tick(now);

      const isComplete = outcomeRef.current === 'complete';
      const fraction = isComplete ? 1 : progress.fraction;

      const failed = !leftCollectingRef.current && outcomeRef.current === 'checksum-failed';
      if (!leftCollectingRef.current && outcomeRef.current) {
        leftCollectingRef.current = true;
        if (isComplete) {
          void unpack();
        }
      }

      setState((previous) => ({
        ...previous,
        analysisFrame: analysisRef.current,
        averageBytesPerSecond: averagePayloadBytesPerSecond(stats.totalLen, fraction, elapsed),
        elapsedSeconds: elapsed,
        etaSeconds: isComplete ? undefined : progress.etaSeconds,
        fraction,
        framesDup: stats.framesDup,
        framesNew: stats.framesNew,
        payloadBytes: stats.totalLen,
        ...(failed
          ? { errorCode: 'checksum-failed' as const, phase: 'error' as const }
          : undefined),
        showNoSignalHint: noSignalRef.current.isVisible,
        solvedBlocks: stats.solvedBlocks,
        sourceBlocks: stats.k,
      }));
    }, 250);

    return () => clearInterval(id);
  }, [active, unpack]);

  useEffect(() => {
    if (!active) {
      return;
    }

    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        noSignalRef.current.cameraStarted(Date.now());
      }
    });
    return () => subscription.remove();
  }, [active]);

  return {
    ...state,
    cameraStarted,
    dismissNoSignalHint,
    onCodeScanned,
    reset,
    submitPassphrase,
    takeJson,
  };
}
