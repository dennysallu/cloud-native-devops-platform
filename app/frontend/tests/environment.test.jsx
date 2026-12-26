import { useState } from 'react';

import {
  describe,
  expect,
  it
} from 'vitest';

import {
  fireEvent,
  render,
  screen
} from '@testing-library/react';

function Counter() {
  const [count, setCount] = useState(0);

  return (
    <button onClick={() => setCount(value => value + 1)}>
      Count: {count}
    </button>
  );
}

describe('Frontend testing environment', () => {
  it('executes JavaScript assertions', () => {
    expect(2 + 3).toBe(5);
  });

  it('provides a browser-like DOM environment', () => {
    expect(document.createElement('div')).toBeInstanceOf(
      HTMLElement
    );
  });

  it('renders React components', () => {
    render(<Counter />);

    expect(
      screen.getByRole('button', { name: 'Count: 0' })
    ).toBeTruthy();
  });

  it('processes React state updates after user interaction', () => {
    render(<Counter />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Count: 0' })
    );

    expect(
      screen.getByRole('button', { name: 'Count: 1' })
    ).toBeTruthy();
  });

  it('starts each test with a clean rendered DOM', () => {
    expect(
      screen.queryByRole('button')
    ).toBeNull();
  });
});
