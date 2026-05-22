import AsyncStorage from '@react-native-async-storage/async-storage';

export interface LastSearch {
  query: string;
  latitude: string;
  longitude: string;
  radius: string;
  dateRange: string;
  [key: string]: string;
}

const COORDS_LAT_KEY = '@estate_helper_last_lat';
const COORDS_LNG_KEY = '@estate_helper_last_lng';
const LAST_SEARCH_KEY = '@estate_helper_last_search';

let lastSearch: LastSearch | null = null;

function isValidLastSearch(value: unknown): value is LastSearch {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.query === 'string' &&
    typeof v.latitude === 'string' &&
    typeof v.longitude === 'string' &&
    typeof v.radius === 'string' &&
    typeof v.dateRange === 'string'
  );
}

export function setLastSearch(params: LastSearch | null) {
  lastSearch = params;
  if (params === null) {
    AsyncStorage.removeItem(LAST_SEARCH_KEY).catch((err) => {
      console.warn('[searchState] failed to clear lastSearch:', err);
    });
  } else {
    AsyncStorage.setItem(LAST_SEARCH_KEY, JSON.stringify(params)).catch((err) => {
      console.warn('[searchState] failed to persist lastSearch:', err);
    });
  }
}

export function getLastSearch(): LastSearch | null {
  return lastSearch;
}

/**
 * Hydrate the in-memory `lastSearch` cache from AsyncStorage. Call once at app
 * boot so synchronous `getLastSearch()` callers see the persisted value after a
 * cold start. Best-effort: if the user performs a search before hydration
 * completes, the fresher in-memory value wins.
 */
export async function loadLastSearch(): Promise<LastSearch | null> {
  if (lastSearch !== null) return lastSearch;
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(LAST_SEARCH_KEY);
  } catch {
    return lastSearch;
  }
  // Re-check the cache after the await — a caller may have written a fresh
  // value while we were reading storage.
  if (lastSearch !== null) return lastSearch;
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isValidLastSearch(parsed)) {
      AsyncStorage.removeItem(LAST_SEARCH_KEY).catch(() => {});
      return null;
    }
    lastSearch = parsed;
    return lastSearch;
  } catch {
    AsyncStorage.removeItem(LAST_SEARCH_KEY).catch(() => {});
    return null;
  }
}

export async function saveLastCoords(lat: number, lng: number): Promise<void> {
  await AsyncStorage.multiSet([
    [COORDS_LAT_KEY, lat.toString()],
    [COORDS_LNG_KEY, lng.toString()],
  ]);
}

export async function getLastCoords(): Promise<{ lat: number; lng: number } | null> {
  const [[, latStr], [, lngStr]] = await AsyncStorage.multiGet([COORDS_LAT_KEY, COORDS_LNG_KEY]);
  if (latStr && lngStr) {
    return { lat: parseFloat(latStr), lng: parseFloat(lngStr) };
  }
  return null;
}
