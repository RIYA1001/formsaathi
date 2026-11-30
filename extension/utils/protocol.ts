export const formMatch = 'https://docs.google.com/forms/*';

export interface Question {
  id: string;
  label: string;
  instructions: string[];
  type: string;
  dateFormat?: string;
  required: boolean;
  choices: string[];
  optionValues?: [string,string][];
  selected: string[];
  choiceMode?: "single" | "multiple";
  editable: boolean;
}

export type FormRequest =
  | { type: 'formsaathi:read' }
  | { type: 'formsaathi:fill'; questionId: string; answer: string | string[] };

export type FillResult = { ok: true } | { ok: false; error: string };
