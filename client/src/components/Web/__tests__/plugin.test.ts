import type { Node } from 'unist';
import { unicodeCitation } from '../plugin';

type TestNode = { type: string; value?: string; children?: TestNode[] };

const run = (value: string): TestNode[] => {
  const tree: TestNode = {
    type: 'root',
    children: [{ type: 'paragraph', children: [{ type: 'text', value }] }],
  };
  unicodeCitation()(tree as unknown as Node);
  return tree.children![0].children!;
};

describe('unicodeCitation plugin', () => {
  it('parses repeated composites with a reused ref regex', () => {
    const text =
      '\\ue200\\ue202turn0search0\\ue202turn0search1\\ue201 and \\ue200\\ue202turn1news2\\ue201';
    const first = run(text).filter((n) => n.type === 'composite-citation');
    const second = run(text).filter((n) => n.type === 'composite-citation');
    expect(first).toHaveLength(2);
    expect(second).toEqual(first);
  });

  it('treats a marker after a closed composite as standalone', () => {
    const nodes = run('\\ue200\\ue202turn0search0\\ue201 x \\ue202turn0search1');
    expect(nodes.map((n) => n.type)).toEqual(['composite-citation', 'text', 'citation']);
  });

  it('does not treat a marker inside a composite as standalone, using the unicode char form', () => {
    const nodes = run('turn0search0turn0ref1');
    expect(nodes.map((n) => n.type)).toEqual(['composite-citation', 'citation']);
  });

  it('handles a standalone marker at the start of the text', () => {
    expect(run('\\ue202turn0search0').map((n) => n.type)).toEqual(['citation']);
  });

  describe('mangled markers', () => {
    const citationsIn = (nodes: TestNode[]) =>
      (nodes as Array<TestNode & { data?: { hProperties?: { citation?: unknown } } }>)
        .filter((n) => n.type === 'citation')
        .map((n) => n.data?.hProperties?.citation);
    const textOf = (nodes: TestNode[]) =>
      nodes
        .filter((n) => n.type === 'text')
        .map((n) => n.value)
        .join('');

    it('reads anchors written without a backslash, giving shorthand the previous turn', () => {
      const nodes = run('Models found.ue202turn3ref2ue202ref3ue202ref4');
      expect(citationsIn(nodes)).toEqual([
        { turn: 3, refType: 'ref', index: 2 },
        { turn: 3, refType: 'ref', index: 3 },
        { turn: 3, refType: 'ref', index: 4 },
      ]);
      expect(textOf(nodes)).toBe('Models found.');
    });

    it('completes shorthand chained onto a well-formed anchor', () => {
      const nodes = run('Done.\\ue202turn1ref0\\ue202ref1');
      expect(citationsIn(nodes)).toEqual([
        { turn: 1, refType: 'ref', index: 0 },
        { turn: 1, refType: 'ref', index: 1 },
      ]);
      expect(textOf(nodes)).toBe('Done.');
    });

    it('restores a composite group whose markers lost their backslashes', () => {
      const nodes = run('Both.ue200ue202turn0search0ue202turn0news1ue201');
      expect(nodes.map((n) => n.type)).toEqual(['text', 'composite-citation']);
    });

    it('removes shorthand that has no turn to take', () => {
      const nodes = run('(Revit 2025).ue202ref1');
      expect(textOf(nodes)).toBe('(Revit 2025).');
      expect(citationsIn(nodes)).toEqual([]);
    });

    it('leaves ordinary text that merely contains the same characters', () => {
      const text = 'Use the blue202ref1 swatch; code point ue202 is private use.';
      expect(textOf(run(text))).toBe(text);
    });
  });
});
