/** @jest-environment jsdom */
import { renderHook, waitFor, act } from '@testing-library/react';
import { useEventsQuery, useHomeEventsQuery, useEventMutations, EVENTS_KEY } from '../useEventsQuery';
import * as EventService from '../../../services/api/EventService';
import { createQueryWrapper } from '../../../tests/utils/queryWrapper';
import { createMockEvent, createMockBaladeEvent, eventChanges } from '../../../tests/factories/event.factory';

jest.mock('../../../services/api/EventService');
jest.mock('../../../services/api/FileService', () => ({ FileService: {}, fileDownloadKey: jest.fn() }));

const mockedGetEvents = EventService.getEvents as jest.MockedFunction<typeof EventService.getEvents>;
const mockedCreateEvent = EventService.createEvent as jest.MockedFunction<typeof EventService.createEvent>;
const mockedDeleteEvent = EventService.deleteEvent as jest.MockedFunction<typeof EventService.deleteEvent>;

describe('useEventsQuery', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('uses the correct query key', () => {
    expect(EVENTS_KEY).toEqual(['events']);
  });

  it('charges only the supplied home window', async () => {
    mockedGetEvents.mockResolvedValue([createMockEvent()]);
    const { result } = renderHook(() => useHomeEventsQuery('2026-12-30', '2027-01-06'), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockedGetEvents).toHaveBeenCalledWith(
      { dateFrom: '2026-12-30', dateTo: '2027-01-06', includeOverdueOpen: true }, expect.any(AbortSignal),
    );
  });

  it('returns undefined data initially', () => {
    mockedGetEvents.mockResolvedValue([]);
    const { result } = renderHook(() => useEventsQuery(), { wrapper: createQueryWrapper() });
    expect(result.current.data).toBeUndefined();
  });

  it('returns fetched events on success', async () => {
    const events = [createMockBaladeEvent(), createMockBaladeEvent()];
    mockedGetEvents.mockResolvedValue(events);

    const { result } = renderHook(() => useEventsQuery(), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(2);
  });

  it('sets isError when the service throws', async () => {
    mockedGetEvents.mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useEventsQuery(), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useEventMutations — create', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('create mutation calls EventService.createEvent', async () => {
    const event = createMockEvent();
    mockedCreateEvent.mockResolvedValue(eventChanges(event));
    mockedGetEvents.mockResolvedValue([]);

    const { result } = renderHook(() => useEventMutations(), { wrapper: createQueryWrapper() });

    await act(async () => {
      await result.current.create.mutateAsync({ nom: 'Balade', animaux: [1], eventtype: 'balade', dateevent: '2026-12-30' });
    });

    expect(mockedCreateEvent).toHaveBeenCalledWith({ nom: 'Balade', animaux: [1], eventtype: 'balade', dateevent: '2026-12-30' });
  });

  it('ajoute au cache l’événement confirmé sans relire la liste', async () => {
    const wrapper = createQueryWrapper();
    mockedGetEvents.mockResolvedValue([createMockEvent()]);

    const saved = createMockEvent({ id: 99 });
    mockedCreateEvent.mockResolvedValue(eventChanges(saved));

    const { result: queryResult } = renderHook(() => useEventsQuery().data, { wrapper });
    const { result: mutResult } = renderHook(() => useEventMutations(), { wrapper });

    await waitFor(() => expect(queryResult.current).toHaveLength(1));

    await act(async () => {
      await mutResult.current.create.mutateAsync({ nom: 'Balade', animaux: [1], eventtype: 'balade', dateevent: '2026-12-30' });
    });
    await waitFor(() => expect(queryResult.current).toContainEqual(saved));
    expect(mockedGetEvents).toHaveBeenCalledTimes(1);
  });

  it('create mutation rolls back on error', async () => {
    const wrapper = createQueryWrapper();
    const existing = [createMockEvent()];
    mockedGetEvents.mockResolvedValue(existing);
    mockedCreateEvent.mockRejectedValue(new Error('fail'));

    const { result: queryResult } = renderHook(() => useEventsQuery(), { wrapper });
    const { result: mutResult } = renderHook(() => useEventMutations(), { wrapper });

    await waitFor(() => expect(queryResult.current.isSuccess).toBe(true));

    await act(async () => {
      try { await mutResult.current.create.mutateAsync({ nom: 'Fail', animaux: [], eventtype: 'autre', dateevent: '2026-12-30' }); }
      catch {}
    });

    await waitFor(() => expect(queryResult.current.data).toHaveLength(1));
  });
});

describe('useEventMutations — remove', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('remove mutation calls EventService.deleteEvent', async () => {
    mockedDeleteEvent.mockResolvedValue({ event_id: 1, upserted: [], removed_ids: [1] });
    mockedGetEvents.mockResolvedValue([]);

    const { result } = renderHook(() => useEventMutations(), { wrapper: createQueryWrapper() });

    await act(async () => {
      await result.current.remove.mutateAsync('1');
    });

    expect(mockedDeleteEvent).toHaveBeenCalledWith('1');
  });
});
