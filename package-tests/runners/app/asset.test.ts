import logo from './logo.png';

test('an image import gives the same value as in the Jest preset', () => {
  expect(logo).toEqual({ testUri: expect.stringMatching(/app\/logo\.png$/) });
});
