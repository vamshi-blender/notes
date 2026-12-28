/** One pen stroke as x, y, x, y… */
type Line = number[];
type Box = { left: number; top: number; right: number; bottom: number };
/** A written line: its text, and a box for each word in it. */
export type InkText = { text: string; words: Box[] };

const PADDING = 4;
// shortcut: unofficial endpoint and English only, switch to the Handwriting module once there are native builds.
const URL = 'https://inputtools.google.com/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8';

function boxOf(line: Line): Box {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (let i = 0; i < line.length; i += 2) {
    box.left = Math.min(box.left, line[i]);
    box.right = Math.max(box.right, line[i]);
    box.top = Math.min(box.top, line[i + 1]);
    box.bottom = Math.max(box.bottom, line[i + 1]);
  }
  return box;
}

const union = (boxes: Box[]): Box => ({
  left: Math.min(...boxes.map(({ left }) => left)),
  top: Math.min(...boxes.map(({ top }) => top)),
  right: Math.max(...boxes.map(({ right }) => right)),
  bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
});

/** Splits the ink into written lines, each in the order it was drawn. */
// shortcut: assumes roughly level writing, needs real layout analysis for slanted lines or columns.
export function groupLines(strokes: Line[]): Line[][] {
  const ink = strokes
    .filter((line) => line.length > 0)
    .map((line, order) => {
      const box = boxOf(line);
      const height = box.bottom - box.top;
      return { line, order, height, middle: (box.top + box.bottom) / 2, size: Math.max(height, box.right - box.left) };
    });
  const typical = ink.map(({ size }) => size).sort((a, b) => a - b)[Math.floor(ink.length / 2)];
  const isDot = ({ size }: { size: number }) => size < typical * 0.4;
  const rows: { middle: number; height: number; ink: typeof ink }[] = [];
  const nearest = (middle: number) =>
    rows.reduce<(typeof rows)[number] | undefined>(
      (best, row) => (best && Math.abs(best.middle - middle) <= Math.abs(row.middle - middle) ? best : row),
      undefined,
    );
  // Much taller ink is a drawing. Tall letters go first as they show best where a line is, dots last.
  const letters = ink.filter(({ height }) => height <= typical * 4).sort((a, b) => b.height - a.height);
  for (const item of [...letters.filter((item) => !isDot(item)), ...letters.filter(isDot)]) {
    const row = nearest(item.middle);
    if (row && (isDot(item) || Math.abs(row.middle - item.middle) <= row.height)) {
      row.ink.push(item);
    } else {
      rows.push({ middle: item.middle, height: item.height, ink: [item] });
    }
  }
  return rows
    .sort((a, b) => a.middle - b.middle)
    .map((row) => row.ink.sort((a, b) => a.order - b.order).map(({ line }) => line));
}

/** Splits a written line at its widest gaps, into as many words as were read. */
export function wordBoxes(line: Line[], count: number): Box[] {
  const boxes = line.map(boxOf).sort((a, b) => a.left - b.left);
  if (count > boxes.length) {
    // Words joined in one stroke can't be told apart, so each gets the whole line.
    return Array<Box>(count).fill(union(boxes));
  }
  let right = -Infinity;
  const gaps = boxes.map((box, index) => {
    const gap = { index, width: box.left - right };
    right = Math.max(right, box.right);
    return gap;
  });
  // The first gap is endless, so the first word always starts at the first stroke.
  const starts = gaps
    .sort((a, b) => b.width - a.width)
    .slice(0, count)
    .map(({ index }) => index)
    .sort((a, b) => a - b);
  return starts.map((start, word) => union(boxes.slice(start, starts[word + 1])));
}

async function readLine(line: Line[]): Promise<InkText> {
  const { left, top, right, bottom } = union(line.map(boxOf));
  const ink = line.map((stroke) => [
    stroke.filter((_, i) => i % 2 === 0).map((x) => Math.round(x - left)),
    stroke.filter((_, i) => i % 2 === 1).map((y) => Math.round(y - top)),
  ]);
  const response = await fetch(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      options: 'enable_pre_space',
      requests: [
        {
          writing_guide: { writing_area_width: Math.ceil(right - left), writing_area_height: Math.ceil(bottom - top) },
          ink,
          language: 'en',
        },
      ],
    }),
  });
  const [status, results] = await response.json();
  if (status !== 'SUCCESS') {
    throw new Error(`Handwriting could not be read: ${status}`);
  }
  const words = String(results[0]?.[1]?.[0] ?? '').split(/\s+/).filter(Boolean);
  return { text: words.join(' '), words: words.length > 0 ? wordBoxes(line, words.length) : [] };
}

/** Reads the handwriting. This sends the ink to Google. */
export function readInk(strokes: Line[]) {
  return Promise.all(groupLines(strokes).map(readLine));
}

/** The words that contain the query, each match as [x, y, width, height]. */
export function findMatches(lines: InkText[], query: string) {
  const wanted = query.trim().toLowerCase().replace(/\s+/g, ' ');
  const matches: number[][] = [];
  if (!wanted) {
    return matches;
  }
  for (const { text, words } of lines) {
    const lower = text.toLowerCase();
    const wordAt = (index: number) => lower.slice(0, index).split(' ').length - 1;
    let at = lower.indexOf(wanted);
    while (at !== -1) {
      const end = at + wanted.length;
      const { left, top, right, bottom } = union(words.slice(wordAt(at), wordAt(end) + 1));
      matches.push([left - PADDING, top - PADDING, right - left + 2 * PADDING, bottom - top + 2 * PADDING]);
      // Go on from the next word, so a word is only counted once.
      const next = lower.indexOf(' ', end);
      at = next === -1 ? -1 : lower.indexOf(wanted, next);
    }
  }
  return matches;
}
