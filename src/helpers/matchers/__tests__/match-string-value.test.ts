import { matchStringProp } from '../match-string-prop';

test.each([
  { prop: 'hey', matcher: 'hey', expectedResult: true },
  { prop: 'hey', matcher: /hey/, expectedResult: true },
  { prop: 'hey', matcher: 'heyyyy', expectedResult: false },
  { prop: 'hey', matcher: /heyyy/, expectedResult: false },
  { prop: undefined, matcher: 'hey', expectedResult: false },
])(
  'returns $expectedResult given prop $prop and matcher $matcher',
  ({ prop, matcher, expectedResult }) => {
    expect(matchStringProp(prop, matcher)).toEqual(expectedResult);
  },
);
