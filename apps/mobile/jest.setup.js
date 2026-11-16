jest.mock('react-native-keychain', () => ({
  setGenericPassword: jest.fn().mockResolvedValue(true),
  getGenericPassword: jest.fn().mockResolvedValue(false),
  resetGenericPassword: jest.fn().mockResolvedValue(true),
}));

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
