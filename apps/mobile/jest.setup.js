/* global jest */
jest.mock('react-native-keychain', () => ({
  setGenericPassword: jest.fn().mockResolvedValue(true),
  getGenericPassword: jest.fn().mockResolvedValue(false),
  resetGenericPassword: jest.fn().mockResolvedValue(true),
}));

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const actual = jest.requireActual('react-native-safe-area-context');
  const insets = { top: 0, left: 0, right: 0, bottom: 0 };
  return {
    ...actual,
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaConsumer: ({ children }: any) => children(insets),
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

// Mock react-native-screens
jest.mock('react-native-screens', () => {
  const actual = jest.requireActual('react-native-screens');
  return {
    ...actual,
    enableScreens: jest.fn(),
  };
});

// In-memory mock for @react-native-async-storage/async-storage
let mockAsyncStorageStore = {};
const mockAsyncStorage = {
  setItem: jest.fn(async (key, value) => {
    mockAsyncStorageStore[key] = String(value);
    return null;
  }),
  getItem: jest.fn(async (key) => {
    return Object.prototype.hasOwnProperty.call(mockAsyncStorageStore, key)
      ? mockAsyncStorageStore[key]
      : null;
  }),
  removeItem: jest.fn(async (key) => {
    delete mockAsyncStorageStore[key];
    return null;
  }),
  clear: jest.fn(async () => {
    mockAsyncStorageStore = {};
    return null;
  }),
  getAllKeys: jest.fn(async () => {
    return Object.keys(mockAsyncStorageStore);
  }),
  multiGet: jest.fn(async (keys) => {
    return keys.map((key) => [key, mockAsyncStorageStore[key] ?? null]);
  }),
  multiSet: jest.fn(async (keyValuePairs) => {
    keyValuePairs.forEach(([key, value]) => {
      mockAsyncStorageStore[key] = String(value);
    });
    return null;
  }),
  multiRemove: jest.fn(async (keys) => {
    keys.forEach((key) => {
      delete mockAsyncStorageStore[key];
    });
    return null;
  }),
  removeMany: jest.fn(async (keys) => {
    keys.forEach((key) => {
      delete mockAsyncStorageStore[key];
    });
    return null;
  }),
  __getStore: () => mockAsyncStorageStore,
  __resetStore: () => {
    mockAsyncStorageStore = {};
  },
};

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: mockAsyncStorage,
  ...mockAsyncStorage,
}));

// Mock @react-native-community/netinfo
let mockNetInfoListeners = [];
let mockCurrentNetInfoState = {
  isConnected: true,
  isInternetReachable: true,
  type: 'wifi',
};

const mockNetInfo = {
  addEventListener: jest.fn((callback) => {
    mockNetInfoListeners.push(callback);
    callback(mockCurrentNetInfoState);
    return () => {
      mockNetInfoListeners = mockNetInfoListeners.filter((l) => l !== callback);
    };
  }),
  fetch: jest.fn(async () => mockCurrentNetInfoState),
  useNetInfo: jest.fn(() => mockCurrentNetInfoState),
  __triggerChange: (newState) => {
    mockCurrentNetInfoState = { ...mockCurrentNetInfoState, ...newState };
    mockNetInfoListeners.forEach((l) => l(mockCurrentNetInfoState));
  },
  __reset: () => {
    mockNetInfoListeners = [];
    mockCurrentNetInfoState = {
      isConnected: true,
      isInternetReachable: true,
      type: 'wifi',
    };
  },
};

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: mockNetInfo,
  ...mockNetInfo,
}));

// The native geolocation package reads its linked TurboModule at import time.
// Keep map/App tests independent of Android/iOS native linking while preserving
// the callback contract used by locationService.
const mockGeolocation = {
  getCurrentPosition: jest.fn((success) =>
    success({ coords: { latitude: 28.6139, longitude: 77.209, accuracy: 10 } }),
  ),
  watchPosition: jest.fn(() => 1),
  clearWatch: jest.fn(),
  stopObserving: jest.fn(),
  setRNConfiguration: jest.fn(),
  requestAuthorization: jest.fn(async () => 'granted'),
};

jest.mock('@react-native-community/geolocation', () => ({
  __esModule: true,
  default: mockGeolocation,
  ...mockGeolocation,
}));

// Mock react-native-webview
jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    WebView: (props: any) => <View testID="mock-webview" {...props} />,
  };
});

// Mock react-native-svg cleanly for Lucide vector icons in Jest
jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const makeMock = (name: string) => (props: any) => <View testID={`svg-${name}`} {...props} />;
  return {
    __esModule: true,
    default: makeMock('Svg'),
    Svg: makeMock('Svg'),
    Circle: makeMock('Circle'),
    Ellipse: makeMock('Ellipse'),
    G: makeMock('G'),
    Text: makeMock('Text'),
    TSpan: makeMock('TSpan'),
    TextPath: makeMock('TextPath'),
    Path: makeMock('Path'),
    Polygon: makeMock('Polygon'),
    Polyline: makeMock('Polyline'),
    Line: makeMock('Line'),
    Rect: makeMock('Rect'),
    Use: makeMock('Use'),
    Image: makeMock('Image'),
    Symbol: makeMock('Symbol'),
    Defs: makeMock('Defs'),
    LinearGradient: makeMock('LinearGradient'),
    RadialGradient: makeMock('RadialGradient'),
    Stop: makeMock('Stop'),
    ClipPath: makeMock('ClipPath'),
    Pattern: makeMock('Pattern'),
    Mask: makeMock('Mask'),
  };
});

jest.mock('@react-native-firebase/app', () => ({
  __esModule: true,
  getApp: jest.fn(() => ({})),
  getApps: jest.fn(() => [{}]),
  initializeApp: jest.fn(() => ({})),
  default: {
    getApp: jest.fn(() => ({})),
    getApps: jest.fn(() => [{}]),
    initializeApp: jest.fn(() => ({})),
  },
}));

// Mock @react-native-firebase/messaging
const mockMessagingInstance = {
  getToken: jest.fn().mockResolvedValue('mock-fcm-device-token-12345'),
  deleteToken: jest.fn().mockResolvedValue(undefined),
  requestPermission: jest.fn().mockResolvedValue(1), // Authorized
  hasPermission: jest.fn().mockResolvedValue(1),
  onMessage: jest.fn(() => jest.fn()),
  onNotificationOpenedApp: jest.fn(() => jest.fn()),
  getInitialNotification: jest.fn().mockResolvedValue(null),
  setBackgroundMessageHandler: jest.fn(),
  onTokenRefresh: jest.fn(() => jest.fn()),
};

jest.mock('@react-native-firebase/messaging', () => {
  return {
    __esModule: true,
    getMessaging: jest.fn(() => mockMessagingInstance),
    getToken: jest.fn().mockResolvedValue('mock-fcm-device-token-12345'),
    deleteToken: jest.fn().mockResolvedValue(undefined),
    requestPermission: jest.fn().mockResolvedValue(1),
    hasPermission: jest.fn().mockResolvedValue(1),
    onMessage: jest.fn(() => jest.fn()),
    onNotificationOpenedApp: jest.fn(() => jest.fn()),
    getInitialNotification: jest.fn().mockResolvedValue(null),
    setBackgroundMessageHandler: jest.fn(),
    onTokenRefresh: jest.fn(() => jest.fn()),
    AuthorizationStatus: {
      NOT_DETERMINED: -1,
      DENIED: 0,
      AUTHORIZED: 1,
      PROVISIONAL: 2,
    },
    default: jest.fn(() => mockMessagingInstance),
  };
});
