import {
  describe,
  expect,
  it
} from 'vitest';

import {
  getNavigablePageCount,
  clampTaskPage,
  getPaginationRange,
  buildPaginationItems
} from '../../src/utils/pagination.js';

describe('getNavigablePageCount', () => {
  it.each([
    [0, 0],
    [1, 1],
    [3, 3],
    [100, 100],
    [9999, 9999],
    [10000, 10000],
    [10001, 10000],
    [15000, 10000]
  ])(
    'returns %i pages within the navigation limit',
    (input, expected) => {
      expect(
        getNavigablePageCount(input)
      ).toBe(expected);
    }
  );

  it.each([
    -1,
    -100,
    1.5,
    NaN,
    Infinity,
    -Infinity,
    '3',
    null,
    undefined,
    Number.MAX_SAFE_INTEGER + 1
  ])(
    'rejects invalid page count %s',
    input => {
      expect(
        getNavigablePageCount(input)
      ).toBe(0);
    }
  );
});

describe('clampTaskPage', () => {
  it.each([
    [1, 3, 1],
    [2, 3, 2],
    [3, 3, 3],
    [4, 3, 3],
    [100, 3, 3],
    [0, 3, 1],
    [-1, 3, 1],
    [1, 0, 1],
    [5, 0, 1],
    [5, -1, 1],
    [NaN, 3, 1],
    [Infinity, 3, 1],
    [1.5, 3, 1],
    ['2', 3, 1],
    [null, 3, 1],
    [undefined, 3, 1],
    [10000, 15000, 10000],
    [15000, 15000, 10000]
  ])(
    'clamps page %s with %s available pages to %s',
    (page, totalPages, expected) => {
      expect(
        clampTaskPage(page, totalPages)
      ).toBe(expected);
    }
  );
});

describe('getPaginationRange', () => {
  it.each([
    [1, 20, 57, 20, 1, 20],
    [2, 20, 57, 20, 21, 40],
    [3, 20, 57, 17, 41, 57],
    [1, 20, 3, 3, 1, 3],
    [1, 20, 1, 1, 1, 1],
    [1, 20, 20, 20, 1, 20],
    [2, 20, 40, 20, 21, 40],
    [2, 20, 57, 5, 21, 25],
    [1, 1, 3, 1, 1, 1],
    [3, 1, 3, 1, 3, 3],
    [2, 100, 150, 50, 101, 150],
    [1, 20, 3, 20, 1, 3],
    [1, 20, 57, 25, 1, 20]
  ])(
    'calculates page %i, limit %i, total %i, count %i',
    (
      page,
      limit,
      total,
      itemCount,
      start,
      end
    ) => {
      expect(
        getPaginationRange(
          { page, limit, total },
          itemCount
        )
      ).toEqual({ start, end });
    }
  );

  it.each([
    [1, 20, 0, 0],
    [4, 20, 57, 0],
    [4, 20, 57, 1],
    [1, 20, 57, 0],
    [0, 20, 57, 20],
    [-1, 20, 57, 20],
    [1.5, 20, 57, 20],
    [10001, 20, 57, 20],
    [1, 0, 57, 20],
    [1, 101, 57, 20],
    [1, 1.5, 57, 20],
    [1, 20, -1, 20],
    [1, 20, NaN, 20],
    [1, 20, Infinity, 20],
    [1, 20, 57, -1],
    [1, 20, 57, 1.5],
    [1, 20, 57, NaN],
    ['1', 20, 57, 20]
  ])(
    'returns an empty range for invalid or empty data',
    (page, limit, total, itemCount) => {
      expect(
        getPaginationRange(
          { page, limit, total },
          itemCount
        )
      ).toEqual({
        start: 0,
        end: 0
      });
    }
  );

  it('handles missing pagination metadata', () => {
    expect(
      getPaginationRange()
    ).toEqual({
      start: 0,
      end: 0
    });
  });

  it('uses the default page and limit', () => {
    expect(
      getPaginationRange(
        { total: 3 },
        3
      )
    ).toEqual({
      start: 1,
      end: 3
    });
  });

  it('does not mutate pagination metadata', () => {
    const pagination = Object.freeze({
      page: 2,
      limit: 20,
      total: 57
    });

    expect(
      getPaginationRange(pagination, 20)
    ).toEqual({
      start: 21,
      end: 40
    });

    expect(pagination).toEqual({
      page: 2,
      limit: 20,
      total: 57
    });
  });
});

describe('buildPaginationItems', () => {
  it.each([
    [1, 0, []],
    [1, 1, [1]],
    [1, 2, [1, 2]],
    [2, 3, [1, 2, 3]],
    [4, 7, [1, 2, 3, 4, 5, 6, 7]],
    [1, -1, []],
    [1, NaN, []],
    [1, Infinity, []],
    [1, '3', []]
  ])(
    'handles page %s with %s total pages',
    (page, totalPages, expected) => {
      expect(
        buildPaginationItems(page, totalPages)
      ).toEqual(expected);
    }
  );

  it('generates compact first-page navigation', () => {
    expect(
      buildPaginationItems(1, 10)
    ).toEqual([
      1,
      2,
      'ellipsis-2-10',
      10
    ]);
  });

  it('generates compact second-page navigation', () => {
    expect(
      buildPaginationItems(2, 10)
    ).toEqual([
      1,
      2,
      3,
      'ellipsis-3-10',
      10
    ]);
  });

  it('generates compact middle-page navigation', () => {
    expect(
      buildPaginationItems(5, 10)
    ).toEqual([
      1,
      'ellipsis-1-4',
      4,
      5,
      6,
      'ellipsis-6-10',
      10
    ]);
  });

  it('generates compact last-page navigation', () => {
    expect(
      buildPaginationItems(10, 10)
    ).toEqual([
      1,
      'ellipsis-1-9',
      9,
      10
    ]);
  });

  it('replaces a single missing page with its number', () => {
    expect(
      buildPaginationItems(4, 10)
    ).toEqual([
      1,
      2,
      3,
      4,
      5,
      'ellipsis-5-10',
      10
    ]);
  });

  it('replaces a single missing page near the end', () => {
    expect(
      buildPaginationItems(7, 10)
    ).toEqual([
      1,
      'ellipsis-1-6',
      6,
      7,
      8,
      9,
      10
    ]);
  });

  it('corrects a page below the valid range', () => {
    expect(
      buildPaginationItems(-5, 10)
    ).toEqual(
      buildPaginationItems(1, 10)
    );
  });

  it('corrects a page above the valid range', () => {
    expect(
      buildPaginationItems(50, 10)
    ).toEqual(
      buildPaginationItems(10, 10)
    );
  });

  it('corrects an invalid current page', () => {
    expect(
      buildPaginationItems(NaN, 10)
    ).toEqual(
      buildPaginationItems(1, 10)
    );
  });

  it('enforces the backend maximum page limit', () => {
    expect(
      buildPaginationItems(5000, 15000)
    ).toEqual([
      1,
      'ellipsis-1-4999',
      4999,
      5000,
      5001,
      'ellipsis-5001-10000',
      10000
    ]);
  });

  it.each([
    8,
    10,
    20,
    100,
    1000,
    10000,
    15000
  ])(
    'maintains valid compact navigation for %i pages',
    totalPages => {
      const pageCount = getNavigablePageCount(
        totalPages
      );

      const candidates = [
        1,
        2,
        3,
        Math.ceil(pageCount / 2),
        pageCount - 2,
        pageCount - 1,
        pageCount
      ];

      for (const page of candidates) {
        const items = buildPaginationItems(
          page,
          totalPages
        );

        const numbers = items.filter(
          item => typeof item === 'number'
        );

        expect(items.length).toBeLessThanOrEqual(7);

        expect(numbers[0]).toBe(1);

        expect(numbers.at(-1)).toBe(pageCount);

        expect(numbers).toContain(page);

        expect(
          new Set(items).size
        ).toBe(items.length);

        expect(numbers).toEqual(
          [...numbers].sort((a, b) => a - b)
        );

        for (const number of numbers) {
          expect(number).toBeGreaterThanOrEqual(1);

          expect(number).toBeLessThanOrEqual(
            pageCount
          );
        }
      }
    }
  );
});
