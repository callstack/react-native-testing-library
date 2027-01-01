import { render, screen, userEvent } from '@testing-library/react-native';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import { Platform, Text } from 'react-native';

test('Expo packages have the mocks of `jest-expo`', async () => {
  expect(Constants.expoConfig).toBeDefined();
  expect(Linking.getLinkingURL()).toBeNull();
  await SplashScreen.preventAutoHideAsync();

  await render(
    <>
      <StatusBar style="auto" />
      <Text>{Platform.OS}</Text>
    </>,
  );
  expect(screen.getByText(process.env.TEST_PLATFORM ?? 'ios')).toBeOnTheScreen();
});

test('Expo Router opens another screen', async () => {
  await renderRouter({
    index: () => <Link href="/details">Open details</Link>,
    details: () => <Text>Details</Text>,
  });

  await userEvent.press(screen.getByRole('link', { name: 'Open details' }));
  expect(await screen.findByText('Details')).toBeOnTheScreen();
  expect(screen).toHavePathname('/details');
});
