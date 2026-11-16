module.exports = {
  preset: '@react-native/jest-preset',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!(jest-)?react-native|@react-native|@react-navigation|react-native-keychain|react-native-safe-area-context|react-native-screens|@react-native-async-storage|@react-native-community/netinfo)/',
  ],
};
