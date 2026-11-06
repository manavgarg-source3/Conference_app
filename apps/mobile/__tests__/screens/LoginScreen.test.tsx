import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { LoginScreen } from '../../src/screens/auth/LoginScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';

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
});

