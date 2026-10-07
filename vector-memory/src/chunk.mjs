export function graphemes(text) {
  return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((part) => part.segment);
}

function softEnd(units, start, hardEnd) {
  const windowSize = hardEnd - start;
  const minIndex = Math.floor(windowSize * 0.6);
  let newlineCut = -1;
  let sentenceCut = -1;

  for (let index = start + minIndex; index < hardEnd; index += 1) {
    if (units[index] === '\n') {
      newlineCut = index + 1;
    }
    if (units[index] === '.' && units[index + 1] === ' ') {
      sentenceCut = index + 2;
    }
  }

  return Math.max(hardEnd, newlineCut, sentenceCut) === hardEnd && newlineCut < 0 && sentenceCut < 0
    ? hardEnd
    : Math.max(newlineCut, sentenceCut);
}

export function chunkText(content, chunkChars, overlapChars) {
  const units = graphemes(content);
  const windowSize = Math.max(500, chunkChars);
  const overlap = Math.max(0, Math.min(overlapChars, windowSize - 1));

  if (units.length <= windowSize) {
    return [units.join('')];
  }

  const chunks = [];
  let start = 0;

  while (start < units.length) {
    const hardEnd = Math.min(start + windowSize, units.length);
    const end = hardEnd < units.length ? softEnd(units, start, hardEnd) : hardEnd;
    chunks.push(units.slice(start, end).join(''));
    if (end >= units.length) {
      break;
    }
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}
