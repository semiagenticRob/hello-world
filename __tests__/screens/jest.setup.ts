// Silence noisy warnings from RN during tests
jest.mock('react-native/Libraries/Animated/NativeAnimatedHelper', () => ({}), { virtual: true });

// expo-image → plain View with testID passthrough
jest.mock('expo-image', () => {
  const RN = require('react-native');
  const React = require('react');
  return {
    Image: (props: any) => React.createElement(RN.View, { ...props, testID: props.testID }),
  };
});

// @expo/vector-icons → minimal Text stub
jest.mock('@expo/vector-icons', () => {
  const RN = require('react-native');
  const React = require('react');
  const Stub = (props: any) => React.createElement(RN.Text, props, props.name || '');
  return { Ionicons: Stub };
});

// react-native-webview → stub View so the map screen can render
jest.mock('react-native-webview', () => {
  const RN = require('react-native');
  const React = require('react');
  return {
    WebView: React.forwardRef((props: any, _ref: any) =>
      React.createElement(RN.View, { ...props, testID: 'webview-stub' })
    ),
  };
});

// safe-area-context → real provider, fixed insets so tests are deterministic
jest.mock('react-native-safe-area-context', () => {
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };
  const frame = { x: 0, y: 0, width: 0, height: 0 };
  const RN = require('react-native');
  const React = require('react');
  return {
    SafeAreaProvider: ({ children }: any) =>
      React.createElement(RN.View, null, children),
    SafeAreaConsumer: ({ children }: any) => children(inset),
    SafeAreaView: ({ children, ...rest }: any) =>
      React.createElement(RN.View, rest, children),
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => frame,
  };
});

// HeaderBackButton stub
jest.mock('@react-navigation/elements', () => {
  const RN = require('react-native');
  const React = require('react');
  return {
    HeaderBackButton: (props: any) =>
      React.createElement(
        RN.Pressable,
        { onPress: props.onPress, testID: 'header-back' },
        React.createElement(RN.Text, null, '<')
      ),
  };
});

// AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// expo-location — every test sets its own permission/coord response
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

// Salesapi mocked at module boundary
jest.mock('../../lib/salesApi', () => ({
  getSaleById: jest.fn(),
  searchSales: jest.fn(),
}));
