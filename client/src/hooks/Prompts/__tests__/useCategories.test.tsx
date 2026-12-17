import { renderHook } from '@testing-library/react';
import useCategories from '../useCategories';

const mockData = {
  current: [] as { label: string; value: string }[],
};

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => `translated:${key}`,
}));
jest.mock('~/components/Prompts', () => ({ CategoryIcon: () => null }));
jest.mock('~/data-provider', () => ({
  useGetCategories: ({
    select,
  }: {
    select: (data: { label: string; value: string }[]) => unknown;
  }) => ({ data: select(mockData.current) }),
}));

describe('useCategories', () => {
  it('translates built-in label keys', () => {
    mockData.current = [{ label: 'com_ui_misc', value: 'misc' }];
    const { result } = renderHook(() => useCategories({}));
    expect(result.current.categories[0].label).toBe('translated:com_ui_misc');
  });

  it('shows a configured company label as written', () => {
    mockData.current = [{ label: 'BIM & Revit', value: 'bim' }];
    const { result } = renderHook(() => useCategories({}));
    expect(result.current.categories[0].label).toBe('BIM & Revit');
    expect(result.current.categories[0].value).toBe('bim');
  });
});
