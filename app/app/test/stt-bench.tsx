import * as Device from 'expo-device';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { SPEECH_MODEL_IDS, SPEECH_MODELS, type SpeechModelId } from '@/constants/speechModels';
import { useLocalModel } from '@/hooks/useLocalModel';
import { useTheme } from '@/hooks/useTheme';
import { type LocalModelStore, localSpeechModelStores } from '@/services/localModels/modelStore';
import { localSpeechRuntime } from '@/services/speech/localSpeechRuntime';
import { createPcmCapture } from '@/services/speech/pcmCapture';
import {
  concatInt16,
  LOCAL_SPEECH_SAMPLE_RATE,
  nextDraftStepMs,
  SPEECH_MIN_DRAFT_AUDIO_MS,
  whisperAudioCtx,
} from '@/utils/localSpeechAudio';

const RECORD_MS = 4000;
const RUNS = 3;
const SIMULATED_UTTERANCE_MS = 12000;
const DECISION_RULE =
  'Decision rule: tiny RTF above about 0.5 on a device we want to support means revisit the engine.';
const ADB_COMMAND = 'adb shell dumpsys meminfo com.werules.logger';
const LANGUAGE = 'en';

type Busy = 'recording' | 'running' | null;

function fmtBytes(n: number): string {
  if (n < 1024 * 1024) {
    return `${(n / 1024).toFixed(1)} KB`;
  }

  if (n < 1024 * 1024 * 1024) {
    return `${(n / 1048576).toFixed(0)} MB`;
  }

  return `${(n / 1073741824).toFixed(2)} GB`;
}

function clipMsOf(samples: Int16Array): number {
  return (samples.length / LOCAL_SPEECH_SAMPLE_RATE) * 1000;
}

function sliceOf(samples: Int16Array, ms: number): Int16Array {
  const count = Math.min(samples.length, Math.round((ms / 1000) * LOCAL_SPEECH_SAMPLE_RATE));
  return samples.subarray(0, count);
}

function tile(samples: Int16Array, targetMs: number): Int16Array {
  const targetSamples = Math.round((targetMs / 1000) * LOCAL_SPEECH_SAMPLE_RATE);
  const out = new Int16Array(targetSamples);
  for (let offset = 0; offset < targetSamples; offset += samples.length) {
    out.set(samples.subarray(0, Math.min(samples.length, targetSamples - offset)), offset);
  }

  return out;
}

async function decodeMs(samples: Int16Array): Promise<{ ms: number; text: string }> {
  const started = Date.now();
  const job = localSpeechRuntime.transcribe(samples, {
    language: LANGUAGE,
    audioCtx: whisperAudioCtx(clipMsOf(samples)),
  });
  const output = await job.promise;
  return { ms: Date.now() - started, text: output.text };
}

function stats(values: number[]): { mean: number; min: number; max: number } {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { mean, min: Math.min(...values), max: Math.max(...values) };
}

export default function SttBenchScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [selected, setSelected] = useState<SpeechModelId>('tiny');
  const [busy, setBusy] = useState<Busy>(null);
  const [clipSeconds, setClipSeconds] = useState<number | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const clipRef = useRef<Int16Array | null>(null);

  const append = useCallback((line: string) => {
    setLines((previous) => [...previous, line]);
  }, []);

  const record = useCallback(async () => {
    setBusy('recording');
    append(`Recording ${RECORD_MS / 1000} s from the microphone…`);
    const capture = createPcmCapture();
    const chunks: Int16Array[] = [];
    try {
      await capture.start((samples) => chunks.push(samples));
      await new Promise((resolve) => setTimeout(resolve, RECORD_MS));
      await capture.stop();
      const clip = concatInt16(chunks);
      clipRef.current = clip;
      setClipSeconds(clip.length / LOCAL_SPEECH_SAMPLE_RATE);
      append(
        `Clip recorded: ${(clip.length / LOCAL_SPEECH_SAMPLE_RATE).toFixed(2)} s, ${clip.length} samples.`
      );
    } catch (error) {
      append(`Recording failed: ${error instanceof Error ? error.message : String(error)}`);
      await capture.stop().catch(() => undefined);
    } finally {
      setBusy(null);
    }
  }, [append]);

  const runOnClip = useCallback(async () => {
    const clip = clipRef.current;
    if (!clip) {
      append('No clip yet: record one first.');
      return;
    }

    const store: LocalModelStore = localSpeechModelStores[selected];
    const installed = await store.getInstalled();
    if (!installed) {
      append(`${SPEECH_MODELS[selected].displayName} is not installed.`);
      return;
    }

    setBusy('running');
    try {
      const audioSeconds = clip.length / LOCAL_SPEECH_SAMPLE_RATE;
      append(
        `--- ${SPEECH_MODELS[selected].displayName} on a ${audioSeconds.toFixed(2)} s clip ---`
      );

      const loadStarted = Date.now();
      await localSpeechRuntime.load(installed.modelPath);
      append(`Model load: ${Date.now() - loadStarted} ms`);

      const rtfs: number[] = [];
      for (let run = 1; run <= RUNS; run++) {
        const { ms, text } = await decodeMs(clip);
        const rtf = ms / 1000 / audioSeconds;
        rtfs.push(rtf);
        append(
          `Run ${run}: decode ${ms} ms, audio ${audioSeconds.toFixed(2)} s, RTF ${rtf.toFixed(2)}, text "${text.trim().slice(0, 80)}"`
        );
      }

      const summary = stats(rtfs);
      append(
        `RTF mean ${summary.mean.toFixed(2)}, min ${summary.min.toFixed(2)}, max ${summary.max.toFixed(2)}`
      );

      const utterance = tile(clip, SIMULATED_UTTERANCE_MS);
      append(
        `Draft cadence: a ${SIMULATED_UTTERANCE_MS / 1000} s utterance (the clip repeated), drafts at the product's interval.`
      );
      let audioAt = SPEECH_MIN_DRAFT_AUDIO_MS;
      let busyUntil = 0;
      let lastDecode: number | null = null;
      let late = 0;
      let drafts = 0;
      while (audioAt <= SIMULATED_UTTERANCE_MS) {
        const slice = sliceOf(utterance, audioAt);
        const start = Math.max(audioAt, busyUntil);
        const { ms } = await decodeMs(slice);
        const finish = start + ms;
        busyUntil = finish;
        drafts += 1;
        const next = audioAt + nextDraftStepMs(lastDecode ?? ms);
        const isLate = finish > next;
        if (isLate) {
          late += 1;
        }

        append(
          `Draft ${drafts}: audio ${(audioAt / 1000).toFixed(1)} s, decode ${ms} ms, waited ${start - audioAt} ms, next draft due at ${(next / 1000).toFixed(1)} s, ${isLate ? 'LATE' : 'on time'}`
        );
        lastDecode = ms;
        audioAt = next;
      }

      append(`Draft cadence: ${drafts} drafts, ${late} late.`);
      await localSpeechRuntime.release();
      append('Model released.');
    } catch (error) {
      append(`Run failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(null);
    }
  }, [append, selected]);

  const model = useLocalModel(localSpeechModelStores[selected]);

  return (
    <View style={{ backgroundColor: theme.colors.background.primary, flex: 1 }}>
      <View
        style={{
          alignItems: 'center',
          flexDirection: 'row',
          gap: 12,
          paddingHorizontal: 16,
          paddingTop: 56,
          paddingBottom: 12,
        }}
      >
        <Pressable hitSlop={12} onPress={() => router.back()}>
          <ArrowLeft color={theme.colors.text.primary} size={24} />
        </Pressable>
        <Text
          style={{
            color: theme.colors.text.primary,
            fontSize: theme.typography.fontSize.lg,
            fontWeight: '700',
          }}
        >
          Speech to text — bench
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ gap: 12, padding: 16, paddingBottom: 48 }}>
        <Text style={{ color: theme.colors.text.primary, fontSize: 14, fontWeight: '600' }}>
          {DECISION_RULE}
        </Text>
        <Text style={{ color: theme.colors.text.secondary, fontSize: 12 }}>
          Dev only. Nothing is downloaded or recorded without a tap, and nothing leaves the device.
          Use a release build for numbers; dev builds distort timing.
        </Text>

        <Panel title="Device">
          <Mono>
            {`Platform: ${Platform.OS} ${String(Platform.Version)}
Model: ${Device.modelName ?? 'unknown'}
Total memory: ${Device.totalMemory ? fmtBytes(Device.totalMemory) : 'unknown'}
CPU: ${Device.supportedCpuArchitectures?.join(', ') ?? 'unknown'}`}
          </Mono>
          <Text style={{ color: theme.colors.text.secondary, fontSize: 12 }}>
            Native memory use is not measurable from JS. After a model loads, run this on a computer
            connected to the phone:
          </Text>
          <Mono>{ADB_COMMAND}</Mono>
        </Panel>

        <Panel title="Models">
          <ChipRow
            selected={selected}
            onSelect={(value) => setSelected(value as SpeechModelId)}
            options={SPEECH_MODEL_IDS.map((id) => ({
              label: SPEECH_MODELS[id].displayName,
              value: id,
            }))}
          />
          <ModelRow store={localSpeechModelStores[selected]} state={model.state} />
        </Panel>

        <Panel title="Clip">
          <Text style={{ color: theme.colors.text.secondary, fontSize: 13 }}>
            {clipSeconds === null
              ? 'No clip yet.'
              : `Last clip: ${clipSeconds.toFixed(2)} s (kept in memory).`}
          </Text>
          <Action
            label={`Record ${RECORD_MS / 1000} s`}
            disabled={busy !== null}
            onPress={() => void record()}
          />
          <Action
            label="Run on last clip"
            disabled={busy !== null || clipSeconds === null}
            onPress={() => void runOnClip()}
          />
          {busy ? <ActivityIndicator color={theme.colors.accent.primary} /> : null}
        </Panel>

        <Panel title="Results">
          <Text
            selectable
            style={{
              color: theme.colors.text.primary,
              fontFamily: 'monospace',
              fontSize: 12,
              lineHeight: 18,
            }}
          >
            {lines.length === 0 ? 'Nothing run yet.' : lines.join('\n')}
          </Text>
        </Panel>
      </ScrollView>
    </View>
  );
}

function ModelRow({
  store,
  state,
}: {
  store: LocalModelStore;
  state: ReturnType<typeof useLocalModel>['state'];
}) {
  const theme = useTheme();
  const progress =
    state.kind === 'downloading' || state.kind === 'paused' || state.kind === 'importing'
      ? `${fmtBytes(state.receivedBytes)} / ${fmtBytes(state.totalBytes)}`
      : null;
  const canDownload = state.kind === 'notInstalled' || state.kind === 'failed';
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: theme.colors.text.primary, fontSize: 13 }}>
        State: {state.kind}
        {progress ? ` (${progress})` : ''}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Action
          label="Download"
          disabled={!canDownload}
          onPress={() => void store.start({ withProjector: false })}
        />
        <Action
          label="Delete"
          disabled={state.kind !== 'ready'}
          onPress={() => void store.remove()}
        />
      </View>
    </View>
  );
}

function ChipRow({
  options,
  selected,
  onSelect,
}: {
  options: { label: string; value: string }[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((option) => {
        const active = option.value === selected;
        return (
          <Pressable
            key={option.value}
            onPress={() => onSelect(option.value)}
            style={{
              backgroundColor: active
                ? theme.colors.accent.primary
                : theme.colors.background.cardElevated,
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 8,
            }}
          >
            <Text
              style={{ color: active ? '#000000' : theme.colors.text.secondary, fontWeight: '600' }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Action({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={{
        alignItems: 'center',
        backgroundColor: disabled
          ? theme.colors.background.cardElevated
          : theme.colors.accent.primary,
        borderRadius: 8,
        flex: 1,
        paddingVertical: 12,
      }}
    >
      <Text
        style={{ color: disabled ? theme.colors.text.secondary : '#000000', fontWeight: '600' }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme.colors.background.card,
        borderRadius: 12,
        gap: 10,
        padding: 16,
      }}
    >
      <Text style={{ color: theme.colors.text.primary, fontSize: 15, fontWeight: '700' }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Mono({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <Text
      selectable
      style={{
        color: theme.colors.text.secondary,
        fontFamily: 'monospace',
        fontSize: 12,
        lineHeight: 18,
      }}
    >
      {children}
    </Text>
  );
}
