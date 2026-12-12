/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import type Exercise from '@/database/models/Exercise';
import { useCreatableExercises } from '@/hooks/useCreatableExercises';

const exercise = (id: string, name: string) => ({ id, name }) as unknown as Exercise;

const listed = [exercise('a', 'Bench Press'), exercise('b', 'Squat')];
const created = exercise('new', 'Cable Crunch');

type Props = { listed: Exercise[]; pickerVisible: boolean; searchQuery: string };

function setup(initial: Props) {
  return renderHook(
    (props: Props) => useCreatableExercises(props.listed, props.pickerVisible, props.searchQuery),
    {
      initialProps: initial,
    }
  );
}

describe('useCreatableExercises', () => {
  it('lists a created exercise first while the search is unchanged', () => {
    const { result } = setup({ listed, pickerVisible: true, searchQuery: 'cable' });

    act(() => result.current.setCreated(created));

    expect(result.current.exercises.map((e) => e.id)).toEqual(['new', 'a', 'b']);
  });

  it('stops listing the created exercise once the search changes', () => {
    const { result, rerender } = setup({ listed, pickerVisible: true, searchQuery: 'cable' });

    act(() => result.current.setCreated(created));
    rerender({ listed, pickerVisible: true, searchQuery: 'squat' });

    expect(result.current.exercises).toBe(listed);
  });

  it('does not duplicate the created exercise when listed already holds it', () => {
    const withCreated = [created, ...listed];
    const { result } = setup({ listed: withCreated, pickerVisible: true, searchQuery: 'cable' });

    act(() => result.current.setCreated(created));

    expect(result.current.exercises.map((e) => e.id)).toEqual(['new', 'a', 'b']);
  });

  it('forgets the new name and the created exercise when the picker closes and reopens', () => {
    const { result, rerender } = setup({ listed, pickerVisible: true, searchQuery: 'cable' });

    act(() => {
      result.current.setNewName('Cable Crunch');
      result.current.setCreated(created);
    });
    rerender({ listed, pickerVisible: false, searchQuery: 'cable' });
    rerender({ listed, pickerVisible: true, searchQuery: 'cable' });

    expect(result.current.newName).toBeNull();
    expect(result.current.exercises).toBe(listed);
  });
});
