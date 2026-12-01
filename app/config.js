// Change the model here. This is the only place it is set.
// Options include 'claude-opus-5-5' (best writing), 'claude-sonnet-5-5' (about half Opus's price),
// and 'claude-haiku-5-5' (cheapest). Re-run the eval in tests/eval after switching.
// If you change MODEL, also update PRICE_PER_MILLION so the cost log stays accurate.
module.exports = {
  MODEL: 'claude-sonnet-5-5',

  // How much Claude reasons before answering: 'low', 'medium', or 'high'.
  // Higher can improve quality but costs more and takes longer.
  // Set it explicitly: Sonnet 5.5 defaults to 'high' if this is left out.
  EFFORT: 'medium',

  // USD per 1M tokens, used to estimate the cost of each generation.
  // Claude Opus 5.5: input 4, output 20. Claude Sonnet 5.5: input 2, output 10.
  // Claude Haiku 5.5: input 0.1, output 0.5.
  PRICE_PER_MILLION: { input: 2, output: 10 },

  MAX_EMAIL_WORDS: 120,

  // Tone for the 1- and 2-minute intros. Suggested tones skip the tone check;
  // anything else the user types is checked by Claude first.
  DEFAULT_TONE: 'Professional',
  TONE_SUGGESTIONS: ['Professional', 'Warm', 'Cheerful', 'Confident', 'Curious', 'Humble', 'Enthusiastic'],
  MAX_TONE_CHARS: 80,
  MAX_TONES: 3, // tones can be combined, e.g. "Warm, Curious"

  // Limits that protect the Claude bill on the public site.
  RATE_LIMITS: {
    // Per visitor (IP address): Generate clicks in a rolling window. A click counts once, even with a tone check.
    generate: { windowMinutes: 15, max: 10 },
    // Per visitor: PDF uploads (resumes and LinkedIn exports).
    pdf: { windowMinutes: 10, max: 20 },
    // All visitors together: Claude calls per day (tone checks and email retries count).
    dailyGenerationsTotal: 60,
  },
};
