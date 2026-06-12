import type { FieldType } from "../constants";

export const FIELD_GROUPS = [
  "choices",
  "text",
  "contact",
  "number_date",
  "rating",
  "legal",
  "structure",
] as const;
export type FieldGroup = (typeof FIELD_GROUPS)[number];

export const FIELD_GROUP_LABELS: Record<FieldGroup, string> = {
  choices: "Choices",
  text: "Text",
  contact: "Contact info",
  number_date: "Number & Date",
  rating: "Rating & Ranking",
  legal: "Legal & Acceptance",
  structure: "Structure",
};

export interface FieldTypeMeta {
  type: FieldType;
  label: string;
  /** lucide-react icon name (mapped on the web side). */
  icon: string;
  group: FieldGroup;
  description: string;
  /** Whether this field captures an answer (false = statement/group). */
  collectsAnswer: boolean;
}

export const FIELD_REGISTRY: Record<FieldType, FieldTypeMeta> = {
  multiple_choice: {
    type: "multiple_choice",
    label: "Multiple Choice",
    icon: "ListChecks",
    group: "choices",
    description: "Pick one or several from a list.",
    collectsAnswer: true,
  },
  picture_choice: {
    type: "picture_choice",
    label: "Picture Choice",
    icon: "Image",
    group: "choices",
    description: "Choose from images.",
    collectsAnswer: true,
  },
  yes_no: {
    type: "yes_no",
    label: "Yes / No",
    icon: "ToggleLeft",
    group: "choices",
    description: "A simple binary choice.",
    collectsAnswer: true,
  },
  dropdown: {
    type: "dropdown",
    label: "Dropdown",
    icon: "ChevronDown",
    group: "choices",
    description: "Pick one from a searchable list.",
    collectsAnswer: true,
  },
  short_text: {
    type: "short_text",
    label: "Short Text",
    icon: "Type",
    group: "text",
    description: "One-line text answer.",
    collectsAnswer: true,
  },
  long_text: {
    type: "long_text",
    label: "Long Text",
    icon: "AlignLeft",
    group: "text",
    description: "Multi-line text answer.",
    collectsAnswer: true,
  },
  email: {
    type: "email",
    label: "Email",
    icon: "Mail",
    group: "contact",
    description: "Collect an email address.",
    collectsAnswer: true,
  },
  phone: {
    type: "phone",
    label: "Phone Number",
    icon: "Phone",
    group: "contact",
    description: "Collect a phone number.",
    collectsAnswer: true,
  },
  website: {
    type: "website",
    label: "Website",
    icon: "Link",
    group: "contact",
    description: "Collect a URL.",
    collectsAnswer: true,
  },
  number: {
    type: "number",
    label: "Number",
    icon: "Hash",
    group: "number_date",
    description: "Collect a number.",
    collectsAnswer: true,
  },
  currency: {
    type: "currency",
    label: "Currency",
    icon: "DollarSign",
    group: "number_date",
    description: "Collect a monetary amount.",
    collectsAnswer: true,
  },
  date: {
    type: "date",
    label: "Date",
    icon: "Calendar",
    group: "number_date",
    description: "Collect a date.",
    collectsAnswer: true,
  },
  time: {
    type: "time",
    label: "Time",
    icon: "Clock",
    group: "number_date",
    description: "Collect a time of day.",
    collectsAnswer: true,
  },
  rating: {
    type: "rating",
    label: "Rating",
    icon: "Star",
    group: "rating",
    description: "Star/heart/thumb rating.",
    collectsAnswer: true,
  },
  opinion_scale: {
    type: "opinion_scale",
    label: "Opinion Scale",
    icon: "BarChart3",
    group: "rating",
    description: "A numeric opinion scale.",
    collectsAnswer: true,
  },
  slider: {
    type: "slider",
    label: "Slider",
    icon: "SlidersHorizontal",
    group: "rating",
    description: "Drag along a continuous scale.",
    collectsAnswer: true,
  },
  nps: {
    type: "nps",
    label: "Net Promoter Score®",
    icon: "Gauge",
    group: "rating",
    description: "Classic 0–10 NPS question.",
    collectsAnswer: true,
  },
  ranking: {
    type: "ranking",
    label: "Ranking",
    icon: "ArrowUpDown",
    group: "rating",
    description: "Drag to rank options.",
    collectsAnswer: true,
  },
  matrix: {
    type: "matrix",
    label: "Matrix",
    icon: "Grid3x3",
    group: "rating",
    description: "Rows × columns single-select.",
    collectsAnswer: true,
  },
  file_upload: {
    type: "file_upload",
    label: "File Upload",
    icon: "Upload",
    group: "text",
    description: "Let respondents upload a file.",
    collectsAnswer: true,
  },
  address: {
    type: "address",
    label: "Address",
    icon: "MapPin",
    group: "contact",
    description: "Collect a postal address.",
    collectsAnswer: true,
  },
  legal: {
    type: "legal",
    label: "Legal",
    icon: "Scale",
    group: "legal",
    description: "Accept / don't accept terms.",
    collectsAnswer: true,
  },
  signature: {
    type: "signature",
    label: "Signature",
    icon: "PenLine",
    group: "legal",
    description: "Capture a drawn signature.",
    collectsAnswer: true,
  },
  statement: {
    type: "statement",
    label: "Statement",
    icon: "Quote",
    group: "structure",
    description: "Show a message, no answer.",
    collectsAnswer: false,
  },
  question_group: {
    type: "question_group",
    label: "Question Group",
    icon: "FolderTree",
    group: "structure",
    description: "Group related questions together.",
    collectsAnswer: false,
  },
};

export const FIELD_LIST: FieldTypeMeta[] = Object.values(FIELD_REGISTRY);
