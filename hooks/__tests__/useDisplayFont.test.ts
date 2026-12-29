import { act, renderHook } from '@testing-library/react';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockLoaded = new Set<string>();
const mockPending: (() => void)[] = [];
const mockLoadAsync = jest.fn((fonts: Record<string, unknown>) => {
  return new Promise<void>((resolve) => {
    mockPending.push(() => {
      Object.keys(fonts).forEach((family) => mockLoaded.add(family));
      resolve();
    });
  });
});

jest.mock('expo-font', () => ({
  isLoaded: (family: string) => mockLoaded.has(family),
  loadAsync: (fonts: Record<string, unknown>) => mockLoadAsync(fonts),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/utils/inBackground', () => ({ inBackground: (task: Promise<unknown>) => void task }));

const mockDeclared = jest.fn<Promise<void> | null, [string]>(() => null);
jest.mock('platework/src/utils/declaredFontFace', () => ({
  loadDeclaredFontFace: (family: string) => mockDeclared(family),
}));

const mockedTheme = jest.mocked(useTheme);

describe('useDisplayFont', () => {
  beforeEach(() => {
    mockLoaded.clear();
    mockPending.length = 0;
    mockLoadAsync.mockClear();
    mockDeclared.mockReset();
    mockDeclared.mockReturnValue(null);
  });

  afterEach(async () => {
    mockPending.splice(0).forEach((finish) => finish());
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
  });

  it('asks for no font style at all on a flat skin and never loads the face', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const { result } = renderHook(() => useDisplayFont());

    expect(result.current).toEqual({});
    expect(mockLoadAsync).not.toHaveBeenCalled();
  });

  it('uses the system bold italic until the display face arrives, then the face itself', async () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const { result } = renderHook(() => useDisplayFont());

    expect(result.current).toEqual({ fontStyle: 'italic', fontWeight: '700' });
    expect(mockLoadAsync).toHaveBeenCalledTimes(1);

    await act(async () => {
      mockPending.forEach((finish) => finish());
      await Promise.resolve();
    });

    expect(result.current).toEqual({
      fontFamily: 'Rubik_800ExtraBold_Italic',
      fontStyle: 'normal',
    });
  });

  it('loads the face once however many components ask for it', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    renderHook(() => useDisplayFont());
    renderHook(() => useDisplayFont());

    expect(mockLoadAsync).toHaveBeenCalledTimes(1);
  });

  it('waits for a font face the page already declares instead of loading the file', async () => {
    let finish: () => void = () => undefined;
    mockDeclared.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const { result } = renderHook(() => useDisplayFont());

    expect(mockDeclared).toHaveBeenCalledWith('Rubik_800ExtraBold_Italic');
    expect(mockLoadAsync).not.toHaveBeenCalled();
    expect(result.current).toEqual({ fontStyle: 'italic', fontWeight: '700' });

    await act(async () => {
      finish();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current).toEqual({
      fontFamily: 'Rubik_800ExtraBold_Italic',
      fontStyle: 'normal',
    });
    expect(mockLoadAsync).not.toHaveBeenCalled();
  });
});
