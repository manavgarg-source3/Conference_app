import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { AccountSecurityScreen } from '../../src/screens/profile/AccountSecurityScreen';
import * as SecurityHookModule from '../../src/features/profile/hooks/useAccountSecurity';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import type { ActiveSession } from '../../src/types/profile';

const mockSessions: ActiveSession[] = [
  {
    id: 'sess-current',
    deviceId: 'device-iphone-15',
    deviceName: 'iPhone 15 Pro',
    platform: 'iOS',
    ipAddress: '192.168.1.50',
    userAgent: 'ConferenceApp/1.0.0 iOS',
    createdAt: '2026-11-20T10:00:00.000Z',
    lastUsedAt: '2026-11-23T05:00:00.000Z',
    expiresAt: '2026-12-23T05:00:00.000Z',
    current: true,
  },
  {
    id: 'sess-other',
    deviceId: 'device-chrome-win',
    deviceName: 'Chrome on Windows',
    platform: 'Windows',
    ipAddress: '203.0.113.195',
    userAgent: 'Mozilla/5.0 Chrome/130',
    createdAt: '2026-11-18T08:00:00.000Z',
    lastUsedAt: '2026-11-22T14:30:00.000Z',
    expiresAt: '2026-12-18T08:00:00.000Z',
    current: false,
  },
];

describe('AccountSecurityScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof AccountSecurityScreen>[0]['navigation'];

  const mockLogout = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { id: 'u-1', email: 'test@conf.org', name: 'Test User', status: 'ACTIVE', emailVerified: true },
      memberships: [],
      selectedMembership: null,
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      logout: mockLogout,
      selectConference: jest.fn(),
      refreshCurrentUser: jest.fn(),
    });
  });

  it('renders password inputs, active sessions list, and sign-out actions', () => {
    jest.spyOn(SecurityHookModule, 'useAccountSecurity').mockReturnValue({
      sessions: mockSessions,
      isLoadingSessions: false,
      refetchSessions: jest.fn(),
      sessionsError: null,
      changePassword: jest.fn(),
      isChangingPassword: false,
      revokeSession: jest.fn(),
      isRevokingSession: false,
      logoutAll: jest.fn(),
      isLoggingOutAll: false,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AccountSecurityScreen navigation={mockNavigation} />
      );
    });

    const root = renderer!.root;

    // Password card and inputs
    expect(root.findByProps({ testID: 'password-card' })).toBeTruthy();
    expect(root.findByProps({ testID: 'input-current-password' })).toBeTruthy();
    expect(root.findByProps({ testID: 'input-new-password' })).toBeTruthy();
    expect(root.findByProps({ testID: 'input-confirm-password' })).toBeTruthy();

    // Active sessions
    expect(root.findByProps({ children: 'iPhone 15 Pro' })).toBeTruthy();
    expect(root.findByProps({ children: 'Chrome on Windows' })).toBeTruthy();
    expect(root.findByProps({ testID: 'session-card-sess-current' })).toBeTruthy();
    expect(root.findByProps({ testID: 'session-card-sess-other' })).toBeTruthy();

    // Revoke button present on non-current session
    expect(root.findByProps({ testID: 'btn-revoke-sess-other' })).toBeTruthy();
  });

  it('shows error if new password and confirm password do not match', async () => {
    const mockChange = jest.fn();
    jest.spyOn(SecurityHookModule, 'useAccountSecurity').mockReturnValue({
      sessions: mockSessions,
      isLoadingSessions: false,
      refetchSessions: jest.fn(),
      sessionsError: null,
      changePassword: mockChange,
      isChangingPassword: false,
      revokeSession: jest.fn(),
      isRevokingSession: false,
      logoutAll: jest.fn(),
      isLoggingOutAll: false,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AccountSecurityScreen navigation={mockNavigation} />
      );
    });

    const root = renderer!.root;

    const currentInput = root.findByProps({ testID: 'input-current-password' });
    const newInput = root.findByProps({ testID: 'input-new-password' });
    const confirmInput = root.findByProps({ testID: 'input-confirm-password' });
    const changeBtn = root.findByProps({ testID: 'btn-change-password' });

    ReactTestRenderer.act(() => {
      currentInput.props.onChangeText('OldPassword123!');
      newInput.props.onChangeText('NewPassword123!');
      confirmInput.props.onChangeText('DifferentPassword456!');
    });

    await ReactTestRenderer.act(async () => {
      changeBtn.props.onPress();
    });

    expect(mockChange).not.toHaveBeenCalled();
    expect(root.findByProps({ children: 'Passwords do not match' })).toBeTruthy();
  });

  it('submits valid password change and shows success alert', async () => {
    const mockChange = jest.fn().mockResolvedValue({ message: 'Password changed successfully' });
    jest.spyOn(SecurityHookModule, 'useAccountSecurity').mockReturnValue({
      sessions: mockSessions,
      isLoadingSessions: false,
      refetchSessions: jest.fn(),
      sessionsError: null,
      changePassword: mockChange,
      isChangingPassword: false,
      revokeSession: jest.fn(),
      isRevokingSession: false,
      logoutAll: jest.fn(),
      isLoggingOutAll: false,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AccountSecurityScreen navigation={mockNavigation} />
      );
    });

    const root = renderer!.root;

    const currentInput = root.findByProps({ testID: 'input-current-password' });
    const newInput = root.findByProps({ testID: 'input-new-password' });
    const confirmInput = root.findByProps({ testID: 'input-confirm-password' });
    const changeBtn = root.findByProps({ testID: 'btn-change-password' });

    ReactTestRenderer.act(() => {
      currentInput.props.onChangeText('OldPassword123!');
      newInput.props.onChangeText('NewStrongPassword123!');
      confirmInput.props.onChangeText('NewStrongPassword123!');
    });

    await ReactTestRenderer.act(async () => {
      changeBtn.props.onPress();
    });

    expect(mockChange).toHaveBeenCalledWith({
      current: 'OldPassword123!',
      next: 'NewStrongPassword123!',
    });
    expect(Alert.alert).toHaveBeenCalledWith(
      'Password Updated',
      expect.stringContaining('Your password has been changed successfully'),
      expect.any(Array)
    );
  });
});
