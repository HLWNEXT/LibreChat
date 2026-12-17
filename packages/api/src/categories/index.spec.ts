import { resolveCategories } from './index';

const defaults = [
  { label: 'com_ui_misc', value: 'misc' },
  { label: 'com_ui_write', value: 'write' },
];

describe('resolveCategories', () => {
  it('returns a copy of the defaults when nothing is configured', () => {
    const result = resolveCategories(defaults);
    expect(result).toEqual(defaults);
    expect(result).not.toBe(defaults);
  });

  it('treats an empty configured list as not configured', () => {
    expect(resolveCategories(defaults, [])).toEqual(defaults);
  });

  it('uses the configured list in order and drops the defaults', () => {
    const configured = [
      { value: 'bim', label: 'BIM & Revit' },
      { value: 'general', label: 'General' },
    ];
    expect(resolveCategories(defaults, configured)).toEqual(configured);
  });

  it('keeps the first entry when a value is repeated', () => {
    const configured = [
      { value: 'bim', label: 'BIM & Revit' },
      { value: 'bim', label: 'Duplicate' },
    ];
    expect(resolveCategories(defaults, configured)).toEqual([
      { value: 'bim', label: 'BIM & Revit' },
    ]);
  });
});
