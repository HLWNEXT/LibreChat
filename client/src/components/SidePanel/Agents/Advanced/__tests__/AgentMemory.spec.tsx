import { FormProvider, useForm } from 'react-hook-form';
import { fireEvent, render, screen } from '@testing-library/react';
import type { UseFormReturn } from 'react-hook-form';
import type { AgentForm } from '~/common';
import AgentMemory from '../AgentMemory';

let mockAvailable = true;
let mockOptedOut = false;
let mockGetValues: UseFormReturn<AgentForm>['getValues'];

jest.mock('~/hooks', () => ({ useLocalize: () => (key: string) => key }));
jest.mock('../../Tools/hooks', () => ({
  useMemoryAvailability: () => ({ available: mockAvailable, optedOut: mockOptedOut }),
}));

function Harness({ memoryEnabled }: { memoryEnabled?: boolean }) {
  const methods = useForm<AgentForm>({ defaultValues: { memory_enabled: memoryEnabled } });
  mockGetValues = methods.getValues;
  return (
    <FormProvider {...methods}>
      <AgentMemory />
    </FormProvider>
  );
}

describe('AgentMemory', () => {
  beforeEach(() => {
    mockAvailable = true;
    mockOptedOut = false;
  });

  it('renders nothing when memory is unavailable to the user', () => {
    mockAvailable = false;
    const { container } = render(<Harness memoryEnabled={true} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('is enabled and offers no opted-out note when the user has memory on', () => {
    render(<Harness memoryEnabled={true} />);
    expect(screen.getByRole('switch', { name: 'com_agents_memory_enabled' })).toBeEnabled();
    expect(screen.queryByText('com_agents_memory_enabled_opted_out')).not.toBeInTheDocument();
  });

  it('greys out instead of hiding when the user opted out of memory', async () => {
    mockOptedOut = true;
    render(<Harness memoryEnabled={true} />);
    const toggle = screen.getByRole('switch', { name: 'com_agents_memory_enabled' });
    expect(toggle).toBeDisabled();
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(mockGetValues('memory_enabled')).toBe(true);
    fireEvent.focus(screen.getByRole('button', { name: 'com_ui_more_info' }));
    expect(await screen.findAllByText('com_agents_memory_enabled_opted_out')).not.toHaveLength(0);
  });

  it('reflects an agent that has memory off', () => {
    render(<Harness memoryEnabled={false} />);
    expect(screen.getByRole('switch', { name: 'com_agents_memory_enabled' })).not.toBeChecked();
  });

  it('reflects an agent that has memory on', () => {
    render(<Harness memoryEnabled={true} />);
    expect(screen.getByRole('switch', { name: 'com_agents_memory_enabled' })).toBeChecked();
  });

  it('writes the new value to the form when toggled', () => {
    render(<Harness memoryEnabled={false} />);
    const toggle = screen.getByRole('switch', { name: 'com_agents_memory_enabled' });
    fireEvent.click(toggle);
    expect(mockGetValues('memory_enabled')).toBe(true);
    fireEvent.click(toggle);
    expect(mockGetValues('memory_enabled')).toBe(false);
  });
});
