import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import * as UseNetworkStatusModule from '../../src/features/network/useNetworkStatus';

describe('OfflineBanner Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders nothing when application is online with internet connectivity', () => {
    jest.spyOn(UseNetworkStatusModule, 'useNetworkStatus').mockReturnValue({
      isConnected: true,
      isInternetReachable: true,
      isOffline: false,
      connectionType: 'wifi',
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<OfflineBanner />);
    });

    expect(renderer!.toJSON()).toBeNull();
  });

  it('renders visible alert banner with accessibility properties when offline', () => {
    jest.spyOn(UseNetworkStatusModule, 'useNetworkStatus').mockReturnValue({
      isConnected: false,
      isInternetReachable: false,
      isOffline: true,
      connectionType: 'none',
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<OfflineBanner />);
    });

    const root = renderer!.root;
    const banner = root.findByProps({ accessibilityRole: 'alert' });
    expect(banner).toBeTruthy();
    expect(banner.props.accessibilityLiveRegion).toBe('polite');
    expect(
      root.findByProps({ children: 'Offline Mode — Showing cached conference data' })
    ).toBeTruthy();
  });

  it('renders custom offline message when provided', () => {
    jest.spyOn(UseNetworkStatusModule, 'useNetworkStatus').mockReturnValue({
      isConnected: true,
      isInternetReachable: false,
      isOffline: true,
      connectionType: 'wifi',
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <OfflineBanner customMessage="No Internet Reachability in Hall B" />
      );
    });

    const root = renderer!.root;
    expect(
      root.findByProps({ children: 'No Internet Reachability in Hall B' })
    ).toBeTruthy();
  });
});
