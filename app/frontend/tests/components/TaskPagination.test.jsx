import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';

import {
  TaskPagination
} from '../../src/components/TaskPagination.jsx';

function renderPagination(overrides = {}) {
  const props = {
    pagination: {
      page: 2,
      limit: 20,
      total: 57,
      totalPages: 3
    },
    itemCount: 20,
    loading: false,
    disabled: false,
    onPageChange: vi.fn(),
    ...overrides
  };

  return {
    ...render(<TaskPagination {...props} />),
    props
  };
}

function navigation() {
  return screen.getByRole('navigation', {
    name: 'Task pagination'
  });
}

function previousButton() {
  return screen.getByRole('button', {
    name: 'Previous page'
  });
}

function nextButton() {
  return screen.getByRole('button', {
    name: 'Next page'
  });
}

function pageButton(page) {
  return screen.getByRole('button', {
    name: `Page ${page}`,
    exact: true
  });
}

describe('TaskPagination - rendering', () => {
  it('renders the correct result range', () => {
    renderPagination();

    expect(
      screen.getByRole('status').textContent
    ).toBe('Showing 21–40 of 57 tasks');
  });

  it('renders accessible pagination navigation', () => {
    renderPagination();

    expect(navigation()).toBeTruthy();
  });

  it('renders previous and next buttons', () => {
    renderPagination();

    expect(previousButton()).toBeTruthy();
    expect(nextButton()).toBeTruthy();
  });

  it('renders all three page buttons', () => {
    renderPagination();

    for (const page of [1, 2, 3]) {
      expect(pageButton(page)).toBeTruthy();
    }
  });

  it('marks the selected page as current', () => {
    renderPagination();

    expect(
      pageButton(2).getAttribute('aria-current')
    ).toBe('page');
  });

  it('does not mark other pages as current', () => {
    renderPagination();

    expect(
      pageButton(1).hasAttribute('aria-current')
    ).toBe(false);

    expect(
      pageButton(3).hasAttribute('aria-current')
    ).toBe(false);
  });

  it('disables the selected page button', () => {
    renderPagination();

    expect(pageButton(2).disabled).toBe(true);
  });

  it('enables valid navigation buttons', () => {
    renderPagination();

    expect(previousButton().disabled).toBe(false);
    expect(nextButton().disabled).toBe(false);
    expect(pageButton(1).disabled).toBe(false);
    expect(pageButton(3).disabled).toBe(false);
  });

  it('provides a polite live result announcement', () => {
    renderPagination();

    expect(
      screen.getByRole('status')
        .getAttribute('aria-live')
    ).toBe('polite');
  });

  it('uses non-submit navigation buttons', () => {
    renderPagination();

    const buttons = within(navigation())
      .getAllByRole('button');

    for (const button of buttons) {
      expect(button.type).toBe('button');
    }
  });
});

describe('TaskPagination - navigation callbacks', () => {
  it('requests the previous page', () => {
    const { props } = renderPagination();

    fireEvent.click(previousButton());

    expect(
      props.onPageChange
    ).toHaveBeenCalledExactlyOnceWith(1);
  });

  it('requests the next page', () => {
    const { props } = renderPagination();

    fireEvent.click(nextButton());

    expect(
      props.onPageChange
    ).toHaveBeenCalledExactlyOnceWith(3);
  });

  it.each([1, 3])(
    'requests page %i directly',
    page => {
      const { props } = renderPagination();

      fireEvent.click(pageButton(page));

      expect(
        props.onPageChange
      ).toHaveBeenCalledExactlyOnceWith(page);
    }
  );

  it('does not request the current page again', () => {
    const { props } = renderPagination();

    fireEvent.click(pageButton(2));

    expect(
      props.onPageChange
    ).not.toHaveBeenCalled();
  });

  it('remains controlled by its parent', () => {
    const { props } = renderPagination();

    fireEvent.click(nextButton());

    expect(
      props.onPageChange
    ).toHaveBeenCalledWith(3);

    expect(
      pageButton(2).getAttribute('aria-current')
    ).toBe('page');
  });

  it('supports a missing navigation callback', () => {
    renderPagination({
      onPageChange: undefined
    });

    expect(() => {
      fireEvent.click(nextButton());
    }).not.toThrow();
  });
});

describe('TaskPagination - page boundaries', () => {
  it('disables previous on the first page', () => {
    const { props } = renderPagination({
      pagination: {
        page: 1,
        limit: 20,
        total: 57,
        totalPages: 3
      }
    });

    expect(previousButton().disabled).toBe(true);

    expect(nextButton().disabled).toBe(false);

    fireEvent.click(previousButton());

    expect(
      props.onPageChange
    ).not.toHaveBeenCalled();
  });

  it('disables next on the last page', () => {
    const { props } = renderPagination({
      pagination: {
        page: 3,
        limit: 20,
        total: 57,
        totalPages: 3
      },
      itemCount: 17
    });

    expect(nextButton().disabled).toBe(true);

    expect(previousButton().disabled).toBe(false);

    fireEvent.click(nextButton());

    expect(
      props.onPageChange
    ).not.toHaveBeenCalled();
  });

  it('displays the partial final-page range', () => {
    renderPagination({
      pagination: {
        page: 3,
        limit: 20,
        total: 57,
        totalPages: 3
      },
      itemCount: 17
    });

    expect(
      screen.getByRole('status').textContent
    ).toBe('Showing 41–57 of 57 tasks');
  });

  it('hides navigation for a single page', () => {
    renderPagination({
      pagination: {
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1
      },
      itemCount: 3
    });

    expect(
      screen.queryByRole('navigation')
    ).toBeNull();

    expect(
      screen.getByRole('status').textContent
    ).toBe('Showing 1–3 of 3 tasks');
  });

  it('handles an empty dataset', () => {
    renderPagination({
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0
      },
      itemCount: 0
    });

    expect(
      screen.queryByRole('navigation')
    ).toBeNull();

    expect(
      screen.getByRole('status').textContent
    ).toBe('Showing 0 tasks');
  });

  it('handles missing pagination metadata', () => {
    render(<TaskPagination />);

    expect(
      screen.getByRole('status').textContent
    ).toBe('Showing 0 tasks');

    expect(
      screen.queryByRole('navigation')
    ).toBeNull();
  });

  it('protects navigation for an invalid page', () => {
    const { props } = renderPagination({
      pagination: {
        page: 4,
        limit: 20,
        total: 40,
        totalPages: 2
      },
      itemCount: 0
    });

    const buttons = within(navigation())
      .getAllByRole('button');

    for (const button of buttons) {
      expect(button.disabled).toBe(true);

      fireEvent.click(button);
    }

    expect(
      props.onPageChange
    ).not.toHaveBeenCalled();

    expect(
      screen.getByRole('status').textContent
    ).toBe('No tasks on this page (40 matching)');
  });

  it('uses the actual number of returned records', () => {
    renderPagination({
      itemCount: 5
    });

    expect(
      screen.getByRole('status').textContent
    ).toBe('Showing 21–25 of 57 tasks');
  });
});

describe('TaskPagination - loading and disabled states', () => {
  it('displays the loading announcement', () => {
    renderPagination({
      loading: true
    });

    expect(
      screen.getByRole('status').textContent
    ).toBe('Loading tasks...');
  });

  it('marks the component as busy during loading', () => {
    const { container } = renderPagination({
      loading: true
    });

    expect(
      container.querySelector('.task-pagination')
        .getAttribute('aria-busy')
    ).toBe('true');
  });

  it('is not busy after loading completes', () => {
    const { container } = renderPagination();

    expect(
      container.querySelector('.task-pagination')
        .getAttribute('aria-busy')
    ).toBe('false');
  });

  it.each([
    { loading: true },
    { disabled: true },
    { loading: true, disabled: true }
  ])(
    'disables all navigation with state %j',
    state => {
      const { props } = renderPagination(state);

      const buttons = within(navigation())
        .getAllByRole('button');

      for (const button of buttons) {
        expect(button.disabled).toBe(true);

        fireEvent.click(button);
      }

      expect(
        props.onPageChange
      ).not.toHaveBeenCalled();
    }
  );

  it('restores navigation after loading completes', () => {
    const { props, rerender } = renderPagination({
      loading: true
    });

    expect(nextButton().disabled).toBe(true);

    rerender(
      <TaskPagination
        {...props}
        loading={false}
      />
    );

    expect(nextButton().disabled).toBe(false);

    fireEvent.click(nextButton());

    expect(
      props.onPageChange
    ).toHaveBeenCalledExactlyOnceWith(3);
  });

  it('retains the result range when only disabled', () => {
    renderPagination({
      disabled: true
    });

    expect(
      screen.getByRole('status').textContent
    ).toBe('Showing 21–40 of 57 tasks');
  });
});

describe('TaskPagination - large datasets', () => {
  it('renders compact page navigation', () => {
    renderPagination({
      pagination: {
        page: 5,
        limit: 20,
        total: 200,
        totalPages: 10
      }
    });

    for (const page of [1, 4, 5, 6, 10]) {
      expect(pageButton(page)).toBeTruthy();
    }

    expect(
      screen.queryByRole('button', {
        name: 'Page 2',
        exact: true
      })
    ).toBeNull();
  });

  it('renders two decorative ellipses', () => {
    const { container } = renderPagination({
      pagination: {
        page: 5,
        limit: 20,
        total: 200,
        totalPages: 10
      }
    });

    const ellipses = container.querySelectorAll(
      '.pagination-ellipsis'
    );

    expect(ellipses.length).toBe(2);

    for (const ellipsis of ellipses) {
      expect(
        ellipsis.getAttribute('aria-hidden')
      ).toBe('true');
    }
  });

  it('enforces the maximum navigable page', () => {
    renderPagination({
      pagination: {
        page: 10000,
        limit: 20,
        total: 300000,
        totalPages: 15000
      }
    });

    expect(pageButton(10000)).toBeTruthy();

    expect(nextButton().disabled).toBe(true);

    expect(
      screen.queryByRole('button', {
        name: 'Page 15000',
        exact: true
      })
    ).toBeNull();
  });

  it('explains the navigation limit', () => {
    renderPagination({
      pagination: {
        page: 1,
        limit: 20,
        total: 300000,
        totalPages: 15000
      }
    });

    expect(
      screen.getByText(
        /Navigation is limited to 10000 pages/
      )
    ).toBeTruthy();
  });

  it('does not display a limit warning normally', () => {
    renderPagination();

    expect(
      screen.queryByText(
        /Navigation is limited to/
      )
    ).toBeNull();
  });
});

describe('TaskPagination - updated props', () => {
  it('updates the selected page and result range', () => {
    const { props, rerender } = renderPagination();

    rerender(
      <TaskPagination
        {...props}
        pagination={{
          page: 3,
          limit: 20,
          total: 57,
          totalPages: 3
        }}
        itemCount={17}
      />
    );

    expect(
      pageButton(3).getAttribute('aria-current')
    ).toBe('page');

    expect(
      pageButton(2).hasAttribute('aria-current')
    ).toBe(false);

    expect(
      screen.getByRole('status').textContent
    ).toBe('Showing 41–57 of 57 tasks');

    expect(nextButton().disabled).toBe(true);
  });

  it('removes navigation when results become empty', () => {
    const { props, rerender } = renderPagination();

    rerender(
      <TaskPagination
        {...props}
        pagination={{
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 0
        }}
        itemCount={0}
      />
    );

    expect(
      screen.queryByRole('navigation')
    ).toBeNull();

    expect(
      screen.getByRole('status').textContent
    ).toBe('Showing 0 tasks');
  });
});
