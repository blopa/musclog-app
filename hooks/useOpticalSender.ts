import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { dumpDatabase } from '@/database/exportDb';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useQrFrameLoop } from '@/hooks/useQrFrameLoop';
import { calibrateDevice, planFrameCache } from '@/utils/optical/bench';
import {
  OPTICAL_PAYLOAD_KIND_DATABASE,
  type OpticalContainerMeta,
  type OpticalPackStep,
  packOpticalContainer,
} from '@/utils/optical/container';
import {
  DEFAULT_OPTICAL_PRESET_ID,
  getOpticalPreset,
  type OpticalPreset,
  type OpticalPresetId,
} from '@/utils/optical/presets';
import { type QrRaster } from '@/utils/optical/qrRaster';
import {
  estimateStreamSeconds,
  newOpticalSessionId,
  OpticalStream,
} from '@/utils/optical/senderSession';

export type OpticalSenderPhase =
  'idle' | 'calibrating' | 'dumping' | 'packing' | 'ready' | 'streaming' | 'error';

export interface OpticalSenderSummary {
  plainBytes: number;
  containerBytes: number;
  encrypted: boolean;
  sourceBlocks: number;
  preset: OpticalPreset;
  loopSafe: boolean;
  estimatedSeconds: number;
  meta: OpticalContainerMeta;
}

export interface OpticalSenderState {
  phase: OpticalSenderPhase;
  prepareStep?: 'calibrating' | 'dumping' | OpticalPackStep;
  prepareFraction: number;
  summary?: OpticalSenderSummary;
  errorMessage?: string;
  raster: null | QrRaster;
  framesShown: number;
  cachedFrames: number;
  cacheTarget: number;
  presetId: OpticalPresetId;
  fps: number;
}

export interface OpticalSenderPayload {
  json: string;
  payloadKind: number;
  exportVersion?: number;
}

export type OpticalPayloadBuilder = () => Promise<OpticalSenderPayload>;

const DEFAULT_FPS = 8;

const buildDatabasePayload: OpticalPayloadBuilder = async () => ({
  json: await dumpDatabase(),
  payloadKind: OPTICAL_PAYLOAD_KIND_DATABASE,
});

const idleState = (): OpticalSenderState => ({
  cacheTarget: 0,
  cachedFrames: 0,
  fps: DEFAULT_FPS,
  framesShown: 0,
  phase: 'idle',
  prepareFraction: 0,
  presetId: DEFAULT_OPTICAL_PRESET_ID,
  raster: null,
});

export function useOpticalSender(options: {
  passphrase?: string;
  buildPayload?: OpticalPayloadBuilder;
}) {
  const { buildPayload, passphrase } = options;

  const [state, setState] = useState<OpticalSenderState>(idleState);

  const containerRef = useRef<null | Uint8Array>(null);
  const metaRef = useRef<null | OpticalContainerMeta>(null);
  const generationRef = useRef(0);
  const buildPayloadRef = useRef<OpticalPayloadBuilder>(buildPayload ?? buildDatabasePayload);
  const calibrationRef = useRef<null | Awaited<ReturnType<typeof calibrateDevice>>>(null);
  const presetIdRef = useRef<null | OpticalPresetId>(null);

  useEffect(() => {
    buildPayloadRef.current = buildPayload ?? buildDatabasePayload;
  }, [buildPayload]);

  const isStreaming = state.phase === 'streaming';
  useKeepScreenAwake('optical-send', isStreaming);

  const handleFrame = useCallback(
    (raster: QrRaster, stats: { cachedFrames: number; framesShown: number }) => {
      setState((previous) => ({
        ...previous,
        cachedFrames: stats.cachedFrames,
        framesShown: stats.framesShown,
        raster,
      }));
    },
    []
  );

  const loop = useQrFrameLoop({ onFrame: handleFrame, running: isStreaming });

  const installStream = useCallback(
    (presetId: OpticalPresetId, fps: number) => {
      const container = containerRef.current;
      const meta = metaRef.current;
      if (!container || !meta) {
        return;
      }

      const preset = getOpticalPreset(presetId);
      const stream = new OpticalStream(container, preset, newOpticalSessionId());
      const plan = planFrameCache(stream.k, preset.moduleCount);

      loop.install(stream, plan.frames);
      loop.setFps(fps);
      presetIdRef.current = presetId;

      setState((previous) => ({
        ...previous,
        cachedFrames: 0,
        cacheTarget: plan.frames,
        fps,
        framesShown: 0,
        presetId,
        raster: null,
        summary: {
          containerBytes: container.length,
          encrypted: meta.encrypted,
          estimatedSeconds: estimateStreamSeconds(stream.k, fps),
          loopSafe: plan.loopSafe,
          meta,
          plainBytes: meta.plainLen,
          preset,
          sourceBlocks: stream.k,
        },
      }));
    },
    [loop]
  );

  const haltStream = useCallback(() => {
    generationRef.current++;
    loop.clear();
  }, [loop]);

  const stop = useCallback(() => {
    haltStream();
    setState((previous) =>
      previous.phase === 'streaming' ? { ...previous, phase: 'ready', raster: null } : previous
    );
  }, [haltStream]);

  const reset = useCallback(() => {
    haltStream();
    containerRef.current = null;
    metaRef.current = null;
    loop.setFps(DEFAULT_FPS);
    calibrationRef.current = null;
    presetIdRef.current = null;
    setState(idleState());
  }, [haltStream, loop]);

  const prepare = useCallback(
    async (override?: OpticalPayloadBuilder) => {
      const generation = ++generationRef.current;
      const alive = () => generationRef.current === generation;

      try {
        let calibration = calibrationRef.current;
        if (!calibration) {
          setState((previous) => ({
            ...previous,
            phase: 'calibrating',
            prepareFraction: 0,
            prepareStep: 'calibrating',
          }));
          calibration = await calibrateDevice();
          if (!alive()) {
            return;
          }

          calibrationRef.current = calibration;
        }

        setState((previous) => ({ ...previous, phase: 'dumping', prepareStep: 'dumping' }));
        const payload = await (override ?? buildPayloadRef.current)();
        if (!alive()) {
          return;
        }

        setState((previous) => ({ ...previous, phase: 'packing', prepareStep: 'encoding' }));
        const { container, meta } = await packOpticalContainer(payload.json, {
          exportVersion: payload.exportVersion,
          onProgress: (step, fraction) =>
            alive() &&
            setState((previous) => ({ ...previous, prepareFraction: fraction, prepareStep: step })),
          passphrase,
          payloadKind: payload.payloadKind,
        });
        if (!alive()) {
          return;
        }

        containerRef.current = container;
        metaRef.current = meta;
        installStream(
          presetIdRef.current ?? calibration.recommendedPresetId,
          presetIdRef.current ? loop.readFps() : calibration.recommendedFps
        );
        setState((previous) => ({ ...previous, phase: 'ready', prepareFraction: 1 }));
      } catch (error) {
        if (!alive()) {
          return;
        }

        setState((previous) => ({
          ...previous,
          errorMessage: error instanceof Error ? error.message : String(error),
          phase: 'error',
        }));
      }
    },
    [installStream, loop, passphrase]
  );

  const start = useCallback(() => {
    if (!presetIdRef.current) {
      return;
    }

    setState((previous) => ({ ...previous, phase: 'streaming' }));
  }, []);

  const setPreset = useCallback(
    (presetId: OpticalPresetId) => {
      installStream(presetId, loop.readFps());
    },
    [installStream, loop]
  );

  const setFps = useCallback(
    (fps: number) => {
      loop.setFps(fps);
      setState((previous) => ({
        ...previous,
        fps,
        summary: previous.summary
          ? {
              ...previous.summary,
              estimatedSeconds: estimateStreamSeconds(previous.summary.sourceBlocks, fps),
            }
          : undefined,
      }));
    },
    [loop]
  );

  useEffect(() => {
    if (!isStreaming) {
      return;
    }

    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') {
        stop();
      }
    });

    return () => subscription.remove();
  }, [isStreaming, stop]);

  return { ...state, prepare, reset, setFps, setPreset, start, stop };
}
