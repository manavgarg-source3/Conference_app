import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Alert } from 'react-native';
import { CreateTicketScreen } from '../../src/screens/helpdesk/CreateTicketScreen';
import * as HelpdeskHookModule from '../../src/features/helpdesk/hooks/useHelpdesk';
import { HelpdeskOfflineService } from '../../src/features/helpdesk/services/helpdesk-offline.service';

jest.mock('../../src/features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u-1', name: 'John Doe', email: 'john@example.com' },
  }),
}));

describe('CreateTicketScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    replace: jest.fn(),
    goBack: jest.fn(),
  } as any;

  const mockRoute = {
    params: {
      conferenceEditionId: 'ed-1',
    },
  } as any;

  const mockMutateAsync = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(HelpdeskHookModule, 'useCreateTicket').mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    } as any);
    jest.spyOn(HelpdeskOfflineService, 'getDraftTicket').mockResolvedValue(null);
    jest.spyOn(HelpdeskOfflineService, 'saveDraftTicket').mockResolvedValue();
    jest.spyOn(HelpdeskOfflineService, 'clearDraftTicket').mockResolvedValue();
  });

  it('renders form inputs for category, priority, subject, and description', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <CreateTicketScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const jsonStr = JSON.stringify(renderer.toJSON());

    expect(jsonStr).toContain('New Support Ticket');
    expect(jsonStr).toContain('Category *');
    expect(jsonStr).toContain('Priority');
    expect(jsonStr).toContain('Subject *');
    expect(jsonStr).toContain('Detailed Description *');
    expect(jsonStr).toContain('Submit Support Ticket');
  });

  it('validates subject length before submission', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <CreateTicketScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer.root;
    const submitBtn = root.findByProps({ title: 'Submit Support Ticket' });

    // Press submit with empty subject
    await ReactTestRenderer.act(async () => {
      submitBtn.props.onPress();
    });

    expect(mockMutateAsync).not.toHaveBeenCalled();
    const jsonStr = JSON.stringify(renderer.toJSON());
    expect(jsonStr).toContain('Subject must be at least 3 characters.');
  });

  it('submits valid ticket and triggers navigation', async () => {
    mockMutateAsync.mockResolvedValueOnce({
      id: 't-new-1',
      ticketNumber: 'TICK-TEST-9999',
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <CreateTicketScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer.root;
    const inputs = root.findAllByType('TextInput' as any);

    // Set subject (first text input)
    await ReactTestRenderer.act(async () => {
      inputs[0].props.onChangeText('Badge printing problem');
    });

    // Set description (second text input)
    await ReactTestRenderer.act(async () => {
      inputs[1].props.onChangeText('My affiliation is spelled incorrectly on the printed badge.');
    });

    const submitBtn = root.findByProps({ title: 'Submit Support Ticket' });

    await ReactTestRenderer.act(async () => {
      await submitBtn.props.onPress();
    });

    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: 'Badge printing problem',
        description: 'My affiliation is spelled incorrectly on the printed badge.',
        category: 'REGISTRATION',
      })
    );
    expect(Alert.alert).toHaveBeenCalledWith(
      'Ticket Submitted',
      expect.stringContaining('TICK-TEST-9999'),
      expect.any(Array)
    );
  });
});
