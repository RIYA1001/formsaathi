export const formMatch = 'https://docs.google.com/forms/*';
export const scholarshipForm = 'https://docs.google.com/forms/d/e/1FAIpQLSdqAfO8I80GZajvcJyJVKGdiuXp-DSv3a7o0WvKOWSNHO7lGQ/viewform';

export interface Question {
  id: string;
  label: string;
  instructions: string[];
  type: string;
  required: boolean;
  choices: string[];
  editable: boolean;
}

export type FormRequest =
  | { type: 'formsaathi:read' }
  | { type: 'formsaathi:fill'; questionId: string; answer: string };

export type FillResult = { ok: true } | { ok: false; error: string };