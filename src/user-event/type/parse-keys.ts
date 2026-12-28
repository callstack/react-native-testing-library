const knownKeys = new Set(['Enter', 'Backspace']);

export function parseKeys(text: string) {
  const result = [];

  let remainingText = text;
  while (remainingText) {
    const [token, rest] = getNextToken(remainingText);
    if (token.length > 1 && !knownKeys.has(token) && Array.from(token).length > 1) {
      throw new Error(`Unknown key "${token}" in "${text}"`);
    }

    result.push(token);
    remainingText = rest;
  }

  return result;
}

function getNextToken(text: string): [string, string] {
  const isEscapedBrace = text.startsWith('{{');
  if (isEscapedBrace) {
    return ['{', text.slice(2)];
  }

  const isSpecialKey = text.startsWith('{');
  if (isSpecialKey) {
    const endIndex = text.indexOf('}');
    if (endIndex === -1) {
      throw new Error(`Invalid key sequence "${text}"`);
    }

    return [text.slice(1, endIndex), text.slice(endIndex + 1)];
  }

  if (text[0] === '\n') {
    return ['Enter', text.slice(1)];
  }

  const size = (text.codePointAt(0) ?? 0) > 0xffff ? 2 : 1;
  return [text.slice(0, size), text.slice(size)];
}
