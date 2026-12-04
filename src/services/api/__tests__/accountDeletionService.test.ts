import { createAccountDeletionService } from '../accountDeletionService';

const original = process.env.EXPO_PUBLIC_API_BASE_URL;
afterEach(() => {
  if (original === undefined) delete process.env.EXPO_PUBLIC_API_BASE_URL;
  else process.env.EXPO_PUBLIC_API_BASE_URL = original;
});

test('normal HTTPS configuration exposes the account service without an approval file', () => {
  process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.test';
  expect(createAccountDeletionService()?.transport).toBeDefined();
});

test.each(['', 'http://api.example.test', 'https://api.example.test/invalid'])('fails closed for unavailable or insecure configuration', (url) => {
  process.env.EXPO_PUBLIC_API_BASE_URL = url;
  expect(createAccountDeletionService()).toBeUndefined();
});
