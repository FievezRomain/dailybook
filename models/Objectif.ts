export type ObjectifEtape = {
    id: number;
    etape: string;
    state: string | boolean;
    order: number;
}

export type ObjectiveStatus = 'in_progress' | 'completed' | 'expired' | 'no_steps';

export type Objectif = {
    id: number;
    datedebut: Date | string | null;
    datefin: Date | string | null;
    status: ObjectiveStatus;
    title: string;
    animaux: number[];
    temporalityobjectif?: string;
    sousetapes: ObjectifEtape[];
    sharedgroups?: number[];
    /** UI-only — true pendant la sync optimiste */
    syncing?: boolean;
};
