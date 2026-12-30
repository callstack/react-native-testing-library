// External fact: iOS and Android delete a whole emoji with one Backspace, but only the last mark of a
// Thai syllable. `Intl.Segmenter` joins both.
const CHARACTER = new RegExp(String.raw`\p{RGI_Emoji}|.`, 'gsv');

export function getFirstCharacter(text: string) {
  const [match] = text.matchAll(CHARACTER);
  return match?.[0] ?? '';
}

export function removeLastCharacter(text: string) {
  return splitCharacters(text).slice(0, -1).join('');
}

export function isSingleCharacter(text: string) {
  return getFirstCharacter(text) === text;
}

export function getCharacterStart(text: string, index: number) {
  return findCharacterAround(text, index)?.start ?? index;
}

export function getCharacterEnd(text: string, index: number) {
  return findCharacterAround(text, index)?.end ?? index;
}

function findCharacterAround(text: string, index: number) {
  return [...text.matchAll(CHARACTER)]
    .map((match) => ({ start: match.index, end: match.index + match[0].length }))
    .find(({ start, end }) => start < index && index < end);
}

function splitCharacters(text: string) {
  return text.match(CHARACTER) ?? [];
}
