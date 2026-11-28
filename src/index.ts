export {
  addSuggestionMarks,
  insertion,
  deletion,
  modification,
  blockBoundarySuggestion,
  type ExtraAttr,
} from "./schema.js";

export {
  selectSuggestion,
  revertSuggestion,
  revertSuggestions,
  revertSuggestionsInRange,
  applySuggestion,
  applySuggestions,
  applySuggestionsInRange,
  enableSuggestChanges,
  disableSuggestChanges,
  toggleSuggestChanges,
  type ApplySuggestionsOptions,
} from "./commands.js";

export {
  suggestChanges,
  suggestChangesKey,
  isSuggestChangesEnabled,
} from "./plugin.js";

export {
  withSuggestChanges,
  transformToSuggestionTransaction,
} from "./withSuggestChanges.js";
