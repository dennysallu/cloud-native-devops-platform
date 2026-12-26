import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Remove rendered React components after every test.
afterEach(() => {
  cleanup();
});
