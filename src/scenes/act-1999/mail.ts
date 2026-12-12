import { MODEM_FAILED, MODEM_READY, playHandshake, type Handshake } from './modem';

/**
 * The 1999 mail window at the end of the descent, in both modes. Under the mail-client look it
 * stays a normal form: real labels, errors written next to their fields and announced, focus
 * moved to the first problem, and a plain line in the status bar for everything that happens.
 * Sending plays a modem handshake beside that line (modem.ts). Cloudflare Turnstile loads only
 * once someone reaches the form; the message posts to the Worker at /api/contact
 * (worker/contact.ts).
 */

type Field = 'name' | 'email' | 'subject' | 'message';
/** In the order they sit in the window. */
const FIELDS: readonly Field[] = ['name', 'email', 'subject', 'message'];

interface Turnstile {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(id?: string): void;
  getResponse(id?: string): string | undefined;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** The browser's own checks, in the words the server would use. The subject may stay empty. */
export function clientErrors(values: Record<Field, string>): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  if (!values.name.trim()) errors.name = 'Please add your name.';
  if (!values.email.trim()) errors.email = 'Please add your email, so I can reply.';
  else if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(values.email.trim()))
    errors.email = 'That email address does not look right.';
  if (!values.message.trim()) errors.message = 'Please write a message.';
  return errors;
}

let turnstileLoading: Promise<Turnstile> | undefined;
function loadTurnstile(): Promise<Turnstile> {
  turnstileLoading ??= new Promise((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const script = document.createElement('script');
    script.src = TURNSTILE_SRC;
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error('no turnstile'));
    script.onerror = () => reject(new Error('turnstile blocked'));
    document.head.append(script);
  });
  return turnstileLoading;
}

export function mountMail(root: HTMLElement): () => void {
  const form = root.querySelector<HTMLFormElement>('[data-mail-form]');
  const status = root.querySelector<HTMLElement>('[data-mail-status]');
  const slot = root.querySelector<HTMLElement>('[data-mail-turnstile]');
  const modem = root.querySelector<HTMLElement>('[data-mail-modem]');
  const submit = form?.querySelector<HTMLButtonElement>('button[type="submit"]');
  const again = root.querySelector<HTMLButtonElement>('[data-mail-again]');
  if (!form || !status || !slot || !modem || !submit || !again) return () => {};
  const instant = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ready = status.textContent;
  const control = (name: Field) =>
    form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement;

  let widget: string | undefined;
  let token = '';
  let tokenWaiters: ((t: string) => void)[] = [];
  let handshake: Handshake | undefined;

  const setState = (state: 'idle' | 'sending' | 'sent' | 'error') => {
    root.dataset.state = state;
    // Not `disabled`: that would throw keyboard focus off the button in the middle of sending.
    submit.setAttribute('aria-disabled', String(state === 'sending'));
    submit.hidden = state === 'sent';
    again.hidden = state !== 'sent';
    for (const name of FIELDS) control(name).readOnly = state === 'sending' || state === 'sent';
    if (state === 'idle') modem.textContent = MODEM_READY;
    if (state === 'error') modem.textContent = MODEM_FAILED;
    if (state === 'sent') modem.textContent = '';
  };

  const ensureWidget = async () => {
    if (widget !== undefined) return;
    try {
      const turnstile = await loadTurnstile();
      if (widget !== undefined) return;
      widget = turnstile.render(slot, {
        sitekey: form.dataset.sitekey,
        appearance: 'interaction-only',
        theme: 'dark',
        action: 'contact',
        callback: (t: string) => {
          token = t;
          for (const resolve of tokenWaiters.splice(0)) resolve(t);
        },
        'expired-callback': () => (token = ''),
        'error-callback': () => (token = ''),
      });
    } catch {
      status.textContent =
        'The bot check could not load (an ad blocker can stop it). You can still email me instead.';
    }
  };

  /** Waits for Turnstile's token, up to a limit, so a quick submit still works. */
  const waitForToken = (ms: number) =>
    token
      ? Promise.resolve(token)
      : new Promise<string>((resolve) => {
          tokenWaiters.push(resolve);
          setTimeout(() => resolve(token), ms);
        });

  const showErrors = (errors: Partial<Record<Field | 'form', string>>) => {
    let first: HTMLElement | undefined;
    for (const name of FIELDS) {
      const input = control(name);
      const note = root.querySelector<HTMLElement>(`#mail-${name}-error`);
      const message = errors[name];
      if (note) {
        note.textContent = message ?? '';
        note.hidden = !message;
      }
      if (message) {
        input.setAttribute('aria-invalid', 'true');
        first ??= input;
      } else {
        input.removeAttribute('aria-invalid');
      }
    }
    const count = FIELDS.filter((f) => errors[f]).length;
    status.textContent =
      errors.form ??
      (count
        ? `Please check ${count === 1 ? 'the marked field' : `the ${count} marked fields`}.`
        : '');
    first?.focus();
  };

  const sent = () => {
    setState('sent');
    const headline = document.createElement('strong');
    headline.textContent = 'Message sent.';
    status.replaceChildren(headline, ' Thank you: I read every message and reply by email.');
    // Send has gone, so focus moves to what took its place, unless the visitor has moved on.
    if (document.activeElement === document.body || root.contains(document.activeElement))
      again.focus();
  };

  const onAgain = () => {
    form.reset();
    status.textContent = ready;
    setState('idle');
    control('name').focus();
  };

  const onSubmit = async (e: SubmitEvent) => {
    e.preventDefault();
    if (root.dataset.state === 'sending' || root.dataset.state === 'sent') return;
    const values = Object.fromEntries(FIELDS.map((f) => [f, control(f).value])) as Record<
      Field,
      string
    >;
    const errors = clientErrors(values);
    if (Object.keys(errors).length) return showErrors(errors);
    showErrors({});

    setState('sending');
    status.textContent = 'Sending your message…';
    handshake = playHandshake((label) => (modem.textContent = label), instant);
    void ensureWidget();
    const t = await waitForToken(12_000);
    if (!t) {
      handshake.stop();
      setState('error');
      status.textContent = 'The bot check has not finished. Please wait a moment and try again.';
      return;
    }
    const body = new FormData(form);
    body.set('cf-turnstile-response', t);
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body,
        headers: { accept: 'application/json' },
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        errors?: Record<string, string>;
      };
      if (res.ok && data.ok) {
        // Good news waits for the handshake to finish; a problem is shown at once.
        await handshake.done;
        return sent();
      }
      handshake.stop();
      setState('error');
      showErrors(
        data.errors ?? { form: 'The message could not be sent. Please try again, or email me.' },
      );
    } catch {
      handshake.stop();
      setState('error');
      showErrors({
        form: 'The message could not be sent (no connection). Please try again, or email me.',
      });
    } finally {
      // A token is good for one submit only.
      token = '';
      if (widget !== undefined) window.turnstile?.reset(widget);
    }
  };

  // Turnstile loads once the visitor shows interest: reaching the form or focusing a field. In
  // the descent every layer sits on screen at once, so the act's scene says when the window is
  // near ('mail:near'); stacked, the form scrolling into view says it.
  const warm = () => void ensureWidget();
  form.addEventListener('focusin', warm, { once: true });
  root.addEventListener('mail:near', warm, { once: true });
  const seen = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      warm();
      seen.disconnect();
    }
  });
  if (document.documentElement.dataset.mode !== 'descent') seen.observe(form);
  else if (root.dataset.near !== undefined) warm();
  form.addEventListener('submit', onSubmit);
  again.addEventListener('click', onAgain);
  setState('idle');

  return () => {
    seen.disconnect();
    handshake?.stop();
    form.removeEventListener('submit', onSubmit);
    again.removeEventListener('click', onAgain);
    form.removeEventListener('focusin', warm);
    root.removeEventListener('mail:near', warm);
    tokenWaiters = [];
  };
}
