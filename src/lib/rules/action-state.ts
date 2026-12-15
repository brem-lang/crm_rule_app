/** Result of a rule write, shown by forms and buttons. */
export type ActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  /** Field name -> problem, from our validation or the CRM's 422 response. */
  fields?: Record<string, string>;
  /** The record changed in the CRM since it was opened (409). */
  conflict?: boolean;
  /** Bumps on every result so clients can react to repeats. */
  at?: number;
};

export const IDLE: ActionState = { status: "idle" };
