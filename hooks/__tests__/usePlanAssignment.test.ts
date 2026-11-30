/**
 * @jest-environment jsdom
 */

import { render } from '@testing-library/react';
import { act, createElement, type ReactNode } from 'react';

import { usePlanAssignment } from '@/components/workout/usePlanAssignment';

const pickerProps: any[] = [];
const editorProps: any[] = [];

jest.mock('@/components/modals/WorkoutPlanPickerModal', () => ({
  WorkoutPlanPickerModal: (props: any) => {
    pickerProps.push(props);
    return null;
  },
}));

jest.mock('@/components/modals/CreateEditPlanModal', () => ({
  CreateEditPlanModal: (props: any) => {
    editorProps.push(props);
    return null;
  },
}));

jest.mock('@/hooks/useWorkoutPlans', () => ({
  useWorkoutPlans: () => ({
    isLoading: false,
    memberships: [],
    plans: [{ cycleType: 'weekly', id: 'plan-1', name: 'PPL' }],
  }),
}));

function renderFlow(options: Parameters<typeof usePlanAssignment>[0]) {
  const captured: { current: ReturnType<typeof usePlanAssignment> | null } = { current: null };

  function Host(): ReactNode {
    const assignment = usePlanAssignment(options);
    captured.current = assignment;
    return assignment.modals;
  }

  const view = render(createElement(Host));
  return {
    captured,
    rerender: () => view.rerender(createElement(Host)),
    latestPicker: () => pickerProps[pickerProps.length - 1],
    latestEditor: () => editorProps[editorProps.length - 1],
  };
}

describe('usePlanAssignment', () => {
  beforeEach(() => {
    pickerProps.length = 0;
    editorProps.length = 0;
  });

  it('keeps the plan editor unmounted until the picker asks for it', () => {
    const flow = renderFlow({
      onChange: jest.fn(),
      onConfirm: jest.fn(),
      selectedPlanIds: [],
    });

    expect(flow.latestPicker().visible).toBe(false);
    expect(editorProps).toHaveLength(0);

    act(() => flow.captured.current!.openPicker());
    expect(flow.latestPicker().visible).toBe(true);

    act(() => flow.latestPicker().onCreatePlan());
    expect(flow.latestPicker().visible).toBe(false);
    expect(flow.latestEditor().visible).toBe(true);
  });

  it('seeds a plan created from the picker with the workout that opened it', () => {
    const flow = renderFlow({
      onChange: jest.fn(),
      onConfirm: jest.fn(),
      selectedPlanIds: [],
      templateId: 'template-7',
    });

    act(() => flow.captured.current!.openPicker());
    act(() => flow.latestPicker().onCreatePlan());

    expect(flow.latestEditor().initialTemplateIds).toEqual(['template-7']);
  });

  it('seeds nothing when the workout does not exist yet', () => {
    const flow = renderFlow({
      onChange: jest.fn(),
      onConfirm: jest.fn(),
      selectedPlanIds: [],
    });

    act(() => flow.captured.current!.openPicker());
    act(() => flow.latestPicker().onCreatePlan());

    expect(flow.latestEditor().initialTemplateIds).toBeUndefined();
  });

  it('merges a newly created plan into the selection without duplicating it', () => {
    const onChange = jest.fn();
    const flow = renderFlow({
      onChange,
      onConfirm: jest.fn(),
      selectedPlanIds: ['plan-1'],
    });

    act(() => flow.captured.current!.openPicker());
    act(() => flow.latestPicker().onCreatePlan());
    act(() => flow.latestEditor().onSaved('plan-2'));

    expect(onChange).toHaveBeenCalledWith(['plan-1', 'plan-2']);

    const editorRenders = editorProps.length;
    const pickerRenders = pickerProps.length;
    act(() => flow.rerender());
    expect(editorProps.length).toBe(editorRenders);
    expect(pickerProps.length).toBeGreaterThan(pickerRenders);
  });

  it('closes the picker once confirming resolves', async () => {
    const onChange = jest.fn();
    const onConfirm = jest.fn().mockResolvedValue(undefined);
    const flow = renderFlow({ onChange, onConfirm, selectedPlanIds: [] });

    act(() => flow.captured.current!.openPicker());
    act(() => flow.latestPicker().onChange(['plan-1']));
    await act(async () => {
      await flow.latestPicker().onSave();
    });

    expect(onConfirm).toHaveBeenCalledWith(['plan-1']);
    expect(onChange).toHaveBeenCalledWith(['plan-1']);
    expect(flow.latestPicker().visible).toBe(false);
  });

  it('discards draft changes when the picker is closed without saving', () => {
    const onChange = jest.fn();
    const flow = renderFlow({ onChange, onConfirm: jest.fn(), selectedPlanIds: ['plan-1'] });

    act(() => flow.captured.current!.openPicker());
    act(() => flow.latestPicker().onChange([]));

    expect(flow.latestPicker().selectedPlanIds).toEqual([]);
    expect(onChange).not.toHaveBeenCalled();

    act(() => flow.latestPicker().onClose());
    act(() => flow.captured.current!.openPicker());

    expect(flow.latestPicker().selectedPlanIds).toEqual(['plan-1']);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('can open with a freshly computed selection before its host rerenders', () => {
    const flow = renderFlow({ onChange: jest.fn(), onConfirm: jest.fn(), selectedPlanIds: [] });

    act(() => flow.captured.current!.openPicker(['plan-1']));

    expect(flow.latestPicker().selectedPlanIds).toEqual(['plan-1']);
  });

  it('leaves the picker open when confirming reports failure, so the selection survives a retry', async () => {
    const onChange = jest.fn();
    const onConfirm = jest.fn().mockResolvedValue(false);
    const flow = renderFlow({ onChange, onConfirm, selectedPlanIds: [] });

    act(() => flow.captured.current!.openPicker());
    act(() => flow.latestPicker().onChange(['plan-1']));
    await act(async () => {
      await flow.latestPicker().onSave();
    });

    expect(flow.latestPicker().visible).toBe(true);
    expect(flow.latestPicker().selectedPlanIds).toEqual(['plan-1']);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('swallows a throwing onConfirm rather than rejecting out of a press handler', async () => {
    // `onSave` reaches a Pressable's `onPress`, which neither awaits nor catches — a rejection
    // escaping here would be an unhandled rejection that only happened to produce the right UI.
    const onChange = jest.fn();
    const onConfirm = jest.fn().mockRejectedValue(new Error('write failed'));
    const flow = renderFlow({ onChange, onConfirm, selectedPlanIds: [] });

    act(() => flow.captured.current!.openPicker());
    act(() => flow.latestPicker().onChange(['plan-1']));
    await act(async () => {
      await expect(flow.latestPicker().onSave()).resolves.toBeUndefined();
    });

    expect(flow.latestPicker().visible).toBe(true);
    expect(flow.latestPicker().selectedPlanIds).toEqual(['plan-1']);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('works for a host that tracks no selection of its own', async () => {
    const onConfirm = jest.fn().mockResolvedValue(undefined);
    const flow = renderFlow({ onConfirm });

    act(() => flow.captured.current!.openPicker(['plan-1']));
    expect(flow.latestPicker().selectedPlanIds).toEqual(['plan-1']);

    await act(async () => {
      await flow.latestPicker().onSave();
    });

    expect(onConfirm).toHaveBeenCalledWith(['plan-1']);
    expect(flow.latestPicker().visible).toBe(false);
  });
});
