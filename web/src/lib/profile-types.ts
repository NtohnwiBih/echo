/** What the onboarding form shows after the server has answered. `attempt` changes with every answer, so the form can restart from it. */
export type ProfileFormState = {
  attempt: number;
  step: 2 | 3;
  error: string;
  alias: string;
  birthDate: string;
  /** True when the account was removed because the person is under age. */
  ended?: boolean;
} | null;
