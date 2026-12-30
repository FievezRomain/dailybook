export type SubTaskPayload = {
  id?: number;
  etape: string;
  state: string | boolean;
  order: number;
};

export type CreateObjectifPayload = {
  title: string;
  datedebut: string | null;
  datefin: string | null;
  animaux: number[];
  sousetapes?: SubTaskPayload[];
};

export type UpdateObjectifPayload = CreateObjectifPayload & { id: number };
