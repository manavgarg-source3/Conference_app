import * as Keychain from 'react-native-keychain';

export interface StorageAdapter {
  getTokens(): Promise<{ accessToken: string | null; refreshToken: string | null }>;
  saveTokens(accessToken: string, refreshToken: string): Promise<void>;
  clearTokens(): Promise<void>;
}

// In-memory fallback for test and non-native runtimes
class MemoryStorageAdapter implements StorageAdapter {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;

  async getTokens() {
    return { accessToken: this.accessToken, refreshToken: this.refreshToken };
  }

  async saveTokens(accessToken: string, refreshToken: string) {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
  }

  async clearTokens() {
    this.accessToken = null;
    this.refreshToken = null;
  }
}

class KeychainStorageAdapter implements StorageAdapter {
  private memoryFallback = new MemoryStorageAdapter();

  async getTokens(): Promise<{ accessToken: string | null; refreshToken: string | null }> {
    try {
      if (!Keychain.getGenericPassword) {
        return this.memoryFallback.getTokens();
      }
      const credentials = await Keychain.getGenericPassword({ service: 'com.conferenceplatform.tokens' });
      if (credentials) {
        return {
          accessToken: credentials.username,
          refreshToken: credentials.password,
        };
      }
      return { accessToken: null, refreshToken: null };
    } catch {
      return this.memoryFallback.getTokens();
    }
  }

  async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    try {
      if (!Keychain.setGenericPassword) {
        return this.memoryFallback.saveTokens(accessToken, refreshToken);
      }
      await Keychain.setGenericPassword(accessToken, refreshToken, {
        service: 'com.conferenceplatform.tokens',
      });
    } catch {
      await this.memoryFallback.saveTokens(accessToken, refreshToken);
    }
  }

  async clearTokens(): Promise<void> {
    try {
      if (!Keychain.resetGenericPassword) {
        return this.memoryFallback.clearTokens();
      }
      await Keychain.resetGenericPassword({ service: 'com.conferenceplatform.tokens' });
    } catch {
      await this.memoryFallback.clearTokens();
    }
  }
}

export const secureStorage: StorageAdapter = new KeychainStorageAdapter();

