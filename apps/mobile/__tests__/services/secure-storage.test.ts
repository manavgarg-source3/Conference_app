import { secureStorage } from '../../src/services/secure-storage.service';
import * as Keychain from 'react-native-keychain';

describe('SecureStorageService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('saves and retrieves tokens correctly', async () => {
    (Keychain.getGenericPassword as jest.Mock).mockResolvedValueOnce({
      username: 'access-jwt-123',
      password: 'refresh-token-456',
    });

    await secureStorage.saveTokens('access-jwt-123', 'refresh-token-456');
    expect(Keychain.setGenericPassword).toHaveBeenCalledWith(
      'access-jwt-123',
      'refresh-token-456',
      { service: 'com.conferenceplatform.tokens' }
    );

    const tokens = await secureStorage.getTokens();
    expect(tokens).toEqual({
      accessToken: 'access-jwt-123',
      refreshToken: 'refresh-token-456',
    });
  });

  it('clears tokens correctly on logout', async () => {
    await secureStorage.clearTokens();
    expect(Keychain.resetGenericPassword).toHaveBeenCalledWith({
      service: 'com.conferenceplatform.tokens',
    });
  });

  it('returns null when no credentials stored', async () => {
    (Keychain.getGenericPassword as jest.Mock).mockResolvedValueOnce(false);
    const tokens = await secureStorage.getTokens();
    expect(tokens).toEqual({ accessToken: null, refreshToken: null });
  });
});

