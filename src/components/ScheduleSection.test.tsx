import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { configFixture, createHass } from '../test/fixtures';
import type { HomeAssistant, RoborockVacuumMapCardConfig } from '../types';
import { ScheduleSection } from './ScheduleSection';

const action = { name: 'Vacuum', script: 'script.clean' };

function scheduleHass(): HomeAssistant {
  const hass = createHass();
  hass.states['script.clean'] = { entity_id: 'script.clean', state: 'off', attributes: {} } as HomeAssistant['states'][string];
  hass.services = { scheduler: { add: {} }, script: { clean: { fields: {} } } };
  hass.config = { version: '2026.12.0', time_zone: 'UTC' };
  hass.callWS = vi.fn(async () => []) as HomeAssistant['callWS'];
  hass.callService = vi.fn(async () => undefined) as HomeAssistant['callService'];
  return hass;
}

function renderSection(hass: HomeAssistant) {
  const config = { ...configFixture, schedule_actions: [action] } as RoborockVacuumMapCardConfig;
  return render(<ScheduleSection hass={hass} config={config} language="en" onToast={() => undefined} />);
}

describe('ScheduleSection', () => {
  it('picks the start time on a 24-hour wheel under the field, with no end time', async () => {
    const hass = scheduleHass();
    const { container } = renderSection(hass);
    fireEvent.click(await screen.findByRole('button', { name: /add/i }));

    expect(container.querySelector('input[type="time"]')).toBeNull();
    const field = screen.getByRole('button', { name: 'Time: 09:00' });
    expect(container.querySelectorAll('.time-wheel-button')).toHaveLength(1);
    expect(field.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(field);
    const hours = screen.getByRole('listbox', { name: 'hours' });
    const minutes = screen.getByRole('listbox', { name: 'min' });
    expect(hours.querySelectorAll('[role="option"]')).toHaveLength(24);
    expect(minutes.querySelectorAll('[role="option"]')).toHaveLength(60);
    expect(hours.querySelector('[aria-selected="true"]')?.textContent).toBe('09');
    expect(container.textContent).not.toMatch(/AM|PM/);

    // Turning the hours and then the minutes keeps both.
    hours.scrollTop = 21 * 36;
    fireEvent.scroll(hours);
    minutes.scrollTop = 45 * 36;
    fireEvent.scroll(minutes);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Time: 21:45' })).toBeTruthy());

    // Tapping a value picks it too.
    fireEvent.click(screen.getByRole('listbox', { name: 'min' }).querySelectorAll('[role="option"]')[5]);
    expect(screen.getByRole('button', { name: 'Time: 21:05' })).toBeTruthy();

    // A tap outside the dropdown closes it.
    fireEvent.pointerDown(container.querySelector('.schedule-days') as Element);
    await waitFor(() => expect(screen.queryByRole('listbox', { name: 'hours' })).toBeNull());
  });

  it('starts with no day selected and saves that as a one-time schedule', async () => {
    const hass = scheduleHass();
    renderSection(hass);
    fireEvent.click(await screen.findByRole('button', { name: /add/i }));

    const days = screen.getByRole('group', { name: 'Days' }).querySelectorAll('button');
    expect([...days].every((day) => day.getAttribute('aria-pressed') === 'false')).toBe(true);
    expect(screen.getByText(/runs once at the next start time/)).toBeTruthy();

    const save = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    await waitFor(() => expect(hass.callService).toHaveBeenCalledWith('scheduler', 'add', expect.objectContaining({ repeat_type: 'single', weekdays: ['daily'], start_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })));
  });

  it('saves selected days as a weekly schedule', async () => {
    const hass = scheduleHass();
    renderSection(hass);
    fireEvent.click(await screen.findByRole('button', { name: /add/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Mon' }));
    expect(screen.queryByText(/runs once at the next start time/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(hass.callService).toHaveBeenCalledWith('scheduler', 'add', expect.objectContaining({ repeat_type: 'repeat', weekdays: ['mon'] })));
  });
});
