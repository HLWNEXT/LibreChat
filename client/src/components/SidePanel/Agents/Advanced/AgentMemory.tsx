import { Controller, useFormContext } from 'react-hook-form';
import type { AgentForm } from '~/common';
import { useMemoryAvailability } from '../Tools/hooks';
import { useLocalize } from '~/hooks';
import { ToggleSetting } from './ui';

/**
 * Per-agent opt in to memory. Hidden when memory is unavailable to the user's
 * role; greyed out, with the reason in the help popover, when the user has
 * turned memory off in personalization.
 */
export default function AgentMemory() {
  const localize = useLocalize();
  const { available, optedOut } = useMemoryAvailability();
  const { control } = useFormContext<AgentForm>();

  if (!available) {
    return null;
  }

  return (
    <Controller
      name="memory_enabled"
      control={control}
      render={({ field }) => (
        <ToggleSetting
          id="agent-memory-enabled"
          label={localize('com_agents_memory_enabled')}
          checked={field.value === true}
          onCheckedChange={field.onChange}
          disabled={optedOut}
          info={
            <>
              <p>{localize('com_agents_memory_enabled_info')}</p>
              {optedOut && <p>{localize('com_agents_memory_enabled_opted_out')}</p>}
            </>
          }
        />
      )}
    />
  );
}
