import { useDebounce } from 'use-debounce';

/** Debounce delay for search boxes, in milliseconds. */
export const SEARCH_DEBOUNCE_MS = 300;

/**
 * Debounced mirror of a search box value.
 *
 * The text input stays controlled by the immediate value (so typing feels
 * instant), while the expensive list filter only runs once the user pauses.
 */
export function useSearchDebounce(
  value: string,
  delay: number = SEARCH_DEBOUNCE_MS,
) {
  const [debounced] = useDebounce(value, delay);
  return debounced;
}
