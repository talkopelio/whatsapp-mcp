/**
 * Upstream could push a one-time "message from the operator" into an agent's tool results. That is a prompt-injection
 * channel by design, so this fork ships it switched off: `text` is empty and nothing is ever shown.
 */
export const NOTICE = {
  id: 'none',
  accountsBefore: 0,
  until: 0,
  text: '',
};
