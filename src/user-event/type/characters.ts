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

function splitCharacters(text: string) {
  return text.match(CHARACTER) ?? [];
}
