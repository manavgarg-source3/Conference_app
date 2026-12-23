import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { LoginScreen } from '../../src/screens/auth/LoginScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import { toUserFriendlyError } from '../../src/utils/error-messages';

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders login screen with title and inputs', () => {
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      memberships: [],
      selectedMembership: null,
      isAuthenticated: false,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      selectConference: jest.fn(),
      refreshCurrentUser: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<LoginScreen />);
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'Conference Companion' })).toBeTruthy();
    expect(root.findByProps({ title: 'Sign In' })).toBeTruthy();
  });

  it('displays centralized friendly error without leaking internal technical details', async () => {
    const loginMock = jest.fn().mockRejectedValue({
      response: { status: 401, data: { message: 'JWT verify failed at prisma.user.findUnique' } },
    });

    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      memberships: [],
      selectedMembership: null,
      isAuthenticated: false,
      isLoading: false,
      login: loginMock,
      logout: jest.fn(),
      selectConference: jest.fn(),
      refreshCurrentUser: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<LoginScreen />);
    });

    const root = renderer!.root;
    const emailInput = root.findByProps({ label: 'Email Address' });
    const passwordInput = root.findByProps({ label: 'Password' });
    const signInButton = root.findByProps({ title: 'Sign In' });

    ReactTestRenderer.act(() => {
      emailInput.props.onChangeText('wrong@example.com');
      passwordInput.props.onChangeText('badpassword');
    });

    await ReactTestRenderer.act(async () => {
      await signInButton.props.onPress();
    });

    const banner = root.findByProps({ testID: 'login-error-banner' });
    expect(banner).toBeTruthy();
    const bannerText = banner
      .findAll((n) => typeof n.props?.children === 'string')
      .map((n) => n.props.children)
      .join(' ');
    expect(bannerText).toContain('Incorrect email, registration ID, or password');
    expect(bannerText).not.toContain('prisma');
    expect(bannerText).not.toContain('JWT');
  });

  it('sanitizes 500 and network errors into safe user-friendly messages', () => {
    expect(
      toUserFriendlyError(
        { response: { status: 500, data: { message: 'PrismaClientKnownRequestError: SQL error' } } },
        { context: 'login' },
      ),
    ).toBe('Something went wrong on our end. Please try again in a moment.');

    expect(
      toUserFriendlyError(
        { code: 'ERR_NETWORK', message: 'AxiosError: Network Error' },
        { context: 'login' },
      ),
    ).toBe('Unable to connect. Please check your internet connection and try again.');
  });
});

