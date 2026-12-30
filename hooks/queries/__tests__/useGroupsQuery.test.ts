/** @jest-environment jsdom */
import { renderHook, waitFor, act } from '@testing-library/react';
import { useGroupsQuery, useGroupMutations, useGroupAnimalsQuery, useInvitationsQuery, usePendingAnimalSharesQuery, GROUPS_KEY, INVITATIONS_KEY } from '../useGroupsQuery';
import * as GroupService from '../../../services/api/GroupService';
import * as Haptics from 'expo-haptics';
import { createQueryTestClient, createQueryWrapper } from '../../../tests/utils/queryWrapper';
import { createMockGroup } from '../../../tests/factories/group.factory';

jest.mock('../../../services/api/GroupService');
jest.mock('../../../services/api/FileService', () => ({ FileService: {}, fileDownloadKey: jest.fn() }));
jest.mock('../useAnimalsQuery', () => ({ ANIMALS_KEY: ['animals'] }));
jest.mock('../useEventsQuery', () => ({ EVENTS_KEY: ['events'] }));

const mockedGetGroups = GroupService.getGroups as jest.MockedFunction<typeof GroupService.getGroups>;
const mockedCreateGroup = GroupService.createGroup as jest.MockedFunction<typeof GroupService.createGroup>;
const mockedDeleteGroup = GroupService.deleteGroup as jest.MockedFunction<typeof GroupService.deleteGroup>;

describe('useGroupsQuery', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('uses the correct query key', () => {
    expect(GROUPS_KEY).toEqual(['groups']);
  });

  it('returns undefined data initially', () => {
    mockedGetGroups.mockResolvedValue([]);
    const { result } = renderHook(() => useGroupsQuery(), { wrapper: createQueryWrapper() });
    expect(result.current.data).toBeUndefined();
  });

  it('returns fetched groups on success', async () => {
    const groups = [createMockGroup(), createMockGroup()];
    mockedGetGroups.mockResolvedValue(groups as any);

    const { result } = renderHook(() => useGroupsQuery(), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(2);
  });

  it('excludes inactive groups while keeping legacy responses visible', async () => {
    mockedGetGroups.mockResolvedValue([
      createMockGroup({ id: 1, active: true }),
      createMockGroup({ id: 2, active: false }),
      createMockGroup({ id: 3 }),
    ] as any);

    const { result } = renderHook(() => useGroupsQuery(), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((group) => group.id)).toEqual([1, 3]);
  });

  it('sets isError when the service throws', async () => {
    mockedGetGroups.mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useGroupsQuery(), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useGroupMutations — create', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('create mutation calls GroupService.createGroup', async () => {
    const group = createMockGroup() as any;
    mockedCreateGroup.mockResolvedValue(group);
    mockedGetGroups.mockResolvedValue([]);

    const { result } = renderHook(() => useGroupMutations(), { wrapper: createQueryWrapper() });

    await act(async () => {
      await result.current.create.mutateAsync({ nom: 'Écurie du Soleil', members: [] } as any);
    });

    expect(mockedCreateGroup).toHaveBeenCalledWith({ nom: 'Écurie du Soleil', members: [] });
  });
});

describe('useGroupMutations — remove', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('remove mutation calls GroupService.deleteGroup', async () => {
    mockedDeleteGroup.mockResolvedValue(undefined as any);
    mockedGetGroups.mockResolvedValue([]);

    const { result } = renderHook(() => useGroupMutations(), { wrapper: createQueryWrapper() });

    await act(async () => {
      await result.current.remove.mutateAsync('1');
    });

    expect(mockedDeleteGroup).toHaveBeenCalledWith('1');
  });
});

describe('parcours invitations et partage', () => {
  const service = jest.mocked(GroupService);
  const haptics = jest.mocked(Haptics.notificationAsync);

  beforeEach(() => jest.clearAllMocks());

  it('charge les invitations, les animaux et les propositions dès que le groupe est sélectionné', async () => {
    service.getInvitations.mockResolvedValue([{ id: 2, group_id: 7, email: 'membre@example.test', status: 'pending' }]);
    service.getGroupAnimals.mockResolvedValue([]);
    service.getPendingAnimalShares.mockResolvedValue([{ id: 9, group_id: 7, animal_id: 4, status: 'pending' }]);
    const { result, rerender } = renderHook(({ groupId, enabled }) => ({
      invitations: useInvitationsQuery(),
      animals: useGroupAnimalsQuery(groupId),
      proposals: usePendingAnimalSharesQuery(groupId, enabled),
    }), { initialProps: { groupId: '', enabled: false }, wrapper: createQueryWrapper() });

    await waitFor(() => expect(result.current.invitations.data?.[0]?.id).toBe(2));
    expect(service.getGroupAnimals).not.toHaveBeenCalled();
    expect(service.getPendingAnimalShares).not.toHaveBeenCalled();
    rerender({ groupId: '7', enabled: false });
    await waitFor(() => expect(result.current.animals.data).toEqual([]));
    expect(service.getPendingAnimalShares).not.toHaveBeenCalled();
    rerender({ groupId: '7', enabled: true });
    await waitFor(() => expect(result.current.proposals.data?.[0]?.animal_id).toBe(4));
    expect(service.getGroupAnimals).toHaveBeenCalledWith('7');
    expect(service.getPendingAnimalShares).toHaveBeenCalledWith('7');
  });

  const changes = [
    { name: 'inviter un membre', request: service.inviteMembers, args: ['7', { members: ['membre@example.test'] }], apply: (m: ReturnType<typeof useGroupMutations>) => m.inviteMembers.mutateAsync({ groupId: '7', body: { members: ['membre@example.test'] } }), keys: [GROUPS_KEY] },
    { name: 'accepter une invitation', request: service.respondInvitation, args: ['2', { status: 'accepted' }], apply: (m: ReturnType<typeof useGroupMutations>) => m.respondInvitation.mutateAsync({ invitationId: '2', body: { status: 'accepted' } }), keys: [INVITATIONS_KEY, GROUPS_KEY, ['animals'], ['events']] },
    { name: 'proposer un animal', request: service.proposeAnimal, args: ['7', { animals: [4] }], apply: (m: ReturnType<typeof useGroupMutations>) => m.proposeAnimal.mutateAsync({ groupId: '7', body: { animals: [4] } }), keys: [GROUPS_KEY] },
    { name: 'refuser une proposition', request: service.respondAnimalShare, args: ['9', { status: 'declined' }], apply: (m: ReturnType<typeof useGroupMutations>) => m.respondAnimalShare.mutateAsync({ shareId: '9', body: { status: 'declined' } }), keys: [GROUPS_KEY, ['animals'], ['events']] },
    { name: 'retirer un membre', request: service.removeMember, args: ['7', { email: 'membre@example.test' }], apply: (m: ReturnType<typeof useGroupMutations>) => m.removeMember.mutateAsync({ groupId: '7', body: { email: 'membre@example.test' } }), keys: [GROUPS_KEY, ['animals'], ['events']] },
    { name: 'retirer un animal', request: service.removeGroupAnimal, args: ['7', '4'], apply: (m: ReturnType<typeof useGroupMutations>) => m.removeAnimal.mutateAsync({ groupId: '7', animalId: '4' }), keys: [GROUPS_KEY, ['animals'], ['events']] },
  ];

  it.each(changes)('$name actualise les données concernées après confirmation', async ({ request, args, apply, keys }) => {
    const client = createQueryTestClient();
    keys.forEach((key) => client.setQueryData(key, []));
    request.mockResolvedValueOnce(undefined);
    const { result } = renderHook(useGroupMutations, { wrapper: createQueryWrapper(client) });

    await act(async () => { await apply(result.current); });

    expect(request).toHaveBeenCalledWith(...args);
    expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual(keys.map(() => true));
  });

  it.each(changes)('$name conserve les données si le serveur refuse', async ({ request, apply, keys }) => {
    const client = createQueryTestClient();
    const failure = new Error('Modification refusée');
    keys.forEach((key) => client.setQueryData(key, []));
    request.mockRejectedValueOnce(failure);
    haptics.mockRejectedValueOnce(new Error('Vibration indisponible'));
    const { result } = renderHook(useGroupMutations, { wrapper: createQueryWrapper(client) });

    await act(async () => { await expect(apply(result.current)).rejects.toBe(failure); });

    expect(haptics).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);
    expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual(keys.map(() => false));
  });
});
