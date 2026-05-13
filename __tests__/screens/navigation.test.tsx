import React from 'react';
import { Linking, Platform } from 'react-native';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { SavedSalesProvider } from '../../context/SavedSalesContext';
import * as Location from 'expo-location';
import * as salesApi from '../../lib/salesApi';
import { setLastSearch } from '../../lib/searchState';

// expo-router mock — shared per test, reset between tests
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockSetOptions = jest.fn();
let mockParams: any = {};
let mockFocusCleanup: (() => void) | undefined;

jest.mock('expo-router', () => {
  const RN = require('react-native');
  const React = require('react');
  return {
    useRouter: () => ({
      replace: (...args: any[]) => mockReplace(...args),
      push: (...args: any[]) => mockPush(...args),
      navigate: (...args: any[]) => mockNavigate(...args),
    }),
    useLocalSearchParams: () => mockParams,
    useNavigation: () => ({ setOptions: mockSetOptions }),
    useFocusEffect: (cb: () => void | (() => void)) => {
      React.useEffect(() => {
        const cleanup = cb();
        if (typeof cleanup === 'function') mockFocusCleanup = cleanup;
        return cleanup;
      }, []);
    },
    Tabs: Object.assign(
      ({ children }: any) => React.createElement(RN.View, null, children),
      { Screen: () => null }
    ),
    Link: ({ children }: any) => React.createElement(RN.View, null, children),
  };
});

const flushPromises = () => new Promise((r) => setImmediate(r));

beforeEach(() => {
  mockReplace.mockReset();
  mockPush.mockReset();
  mockNavigate.mockReset();
  mockSetOptions.mockReset();
  mockParams = {};
  mockFocusCleanup = undefined;
  (Location.getForegroundPermissionsAsync as jest.Mock).mockReset();
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockReset();
  (Location.getCurrentPositionAsync as jest.Mock).mockReset();
  (salesApi.getSaleById as jest.Mock).mockReset();
  (salesApi.searchSales as jest.Mock).mockReset();
  // searchState is a module-level singleton — clear leftover lastSearch between tests
  (setLastSearch as any)(null);
});

const wrap = (ui: React.ReactElement) =>
  render(<SavedSalesProvider>{ui}</SavedSalesProvider>);

const makeSale = (overrides: Partial<any> = {}) => ({
  id: 'sale-1',
  title: 'Test Sale',
  companyName: 'Test Co',
  address: '123 Main St',
  city: 'Denver',
  state: 'CO',
  zipCode: '80202',
  latitude: 39.74,
  longitude: -104.99,
  startDate: '2026-06-01',
  endDate: '2026-06-30',
  description: '',
  url: 'https://example.com/sale',
  images: [],
  ...overrides,
});

describe('Home onboarding — Continue button', () => {
  beforeEach(() => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'undetermined',
    });
  });

  it('does not render a "Search by city instead" skip link', async () => {
    const HomeScreen = require('../../app/(tabs)/index').default;
    const { queryByText, findByText } = wrap(<HomeScreen />);
    await findByText('Continue');
    expect(queryByText(/Search by city instead/i)).toBeNull();
    expect(queryByText(/Share Location/i)).toBeNull();
  });

  it('requests permission and navigates to /results on grant', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'granted',
    });
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
      coords: { latitude: 39.74, longitude: -104.99 },
    });
    const HomeScreen = require('../../app/(tabs)/index').default;
    const { findByText } = wrap(<HomeScreen />);
    const btn = await findByText('Continue');

    await act(async () => {
      fireEvent.press(btn);
      await flushPromises();
    });

    await waitFor(() => {
      expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalled();
      expect(mockReplace).toHaveBeenCalledWith(
        expect.objectContaining({
          pathname: '/results',
          params: expect.objectContaining({
            latitude: '39.74',
            longitude: '-104.99',
          }),
        })
      );
    });
  });

  it('falls back to search mode on permission denial', async () => {
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
      status: 'denied',
    });
    const HomeScreen = require('../../app/(tabs)/index').default;
    const { findByText } = wrap(<HomeScreen />);
    const btn = await findByText('Continue');

    await act(async () => {
      fireEvent.press(btn);
      await flushPromises();
    });

    await waitFor(() => {
      expect(mockReplace).not.toHaveBeenCalled();
    });
  });
});

describe('Sale detail — action buttons', () => {
  beforeEach(() => {
    mockParams = { id: 'sale-1' };
    (salesApi.getSaleById as jest.Mock).mockResolvedValue(makeSale());
    jest.spyOn(Linking, 'openURL').mockImplementation(() => Promise.resolve(true));
  });

  afterEach(() => {
    (Linking.openURL as jest.Mock).mockRestore?.();
  });

  it('Get Directions opens maps URL', async () => {
    const SaleScreen = require('../../app/sale/[id]').default;
    const { findByText } = wrap(<SaleScreen />);
    const btn = await findByText('Get Directions');
    fireEvent.press(btn);
    expect(Linking.openURL).toHaveBeenCalledWith(
      expect.stringContaining('https://maps.google.com/?q=')
    );
  });

  it('View on EstateSales.net opens sale.url', async () => {
    const SaleScreen = require('../../app/sale/[id]').default;
    const { findByText } = wrap(<SaleScreen />);
    const btn = await findByText('View on EstateSales.net');
    fireEvent.press(btn);
    expect(Linking.openURL).toHaveBeenCalledWith('https://example.com/sale');
  });

  it('footer Search tab navigates to /', async () => {
    const SaleScreen = require('../../app/sale/[id]').default;
    const { findByText } = wrap(<SaleScreen />);
    const tab = await findByText('Search');
    fireEvent.press(tab);
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });

  it('footer Saved tab navigates to /saved', async () => {
    const SaleScreen = require('../../app/sale/[id]').default;
    const { findByText } = wrap(<SaleScreen />);
    const tab = await findByText('Saved');
    fireEvent.press(tab);
    expect(mockNavigate).toHaveBeenCalledWith('/saved');
  });
});

describe('Saved screen', () => {
  it('shows empty state with no saved sales', async () => {
    const SavedScreen = require('../../app/(tabs)/saved').default;
    const { findByText } = wrap(<SavedScreen />);
    await findByText('No saved sales yet');
  });

  it('back button navigates home when no last search', async () => {
    const SavedScreen = require('../../app/(tabs)/saved').default;
    wrap(<SavedScreen />);
    await waitFor(() => expect(mockSetOptions).toHaveBeenCalled());

    const optionsCall = mockSetOptions.mock.calls[0][0];
    const HeaderBack = optionsCall.headerLeft();
    // Render it and fire press
    const { getByTestId } = render(HeaderBack);
    fireEvent.press(getByTestId('header-back'));
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });
});
