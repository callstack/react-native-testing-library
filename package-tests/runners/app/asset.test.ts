import logo from './logo.png';

test('an image import gives the same value as in the Jest preset', () => {
  expect(logo).toEqual({ testUri: expect.stringMatching(/app\/logo\.png$/) });
});

test('`require` of an image gives the same value as an import', () => {
  expect(require('./logo.png')).toEqual(logo);
});
