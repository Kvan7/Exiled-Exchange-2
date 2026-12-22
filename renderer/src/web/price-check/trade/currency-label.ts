const SHORT_LABELS: Record<string, string> = {
  "greater-orb-of-transmutation": "G. transmute",
  "perfect-orb-of-transmutation": "P. transmute",
  "greater-orb-of-augmentation": "G. aug",
  "perfect-orb-of-augmentation": "P. aug",
  "greater-chaos-orb": "G. chaos",
  "perfect-chaos-orb": "P. chaos",
  "greater-regal-orb": "G. regal",
  "perfect-regal-orb": "P. regal",
  "greater-exalted-orb": "G. exalted",
  "perfect-exalted-orb": "P. exalted",
};

export function currencyLabel(tradeId: string): string {
  return SHORT_LABELS[tradeId] ?? tradeId;
}
