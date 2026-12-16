export type SessionPayload = {
  firstName?: string;
  timezone: string;
  expotoken?: string;
};

export type UpdateUserPayload = {
  prenom?: string;
  image?: string | null;
};
