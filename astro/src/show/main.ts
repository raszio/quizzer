// Runs the Show: the Host signs in, everything loads, and then the Host moves
// through the steps without needing the network.
import { n8n, type HostError, type ShowData } from '../n8n';
import { directionOfKey } from './controls.ts';
import { loadPhotos } from './photos.ts';
import { drawScreen } from './screens.ts';
import { showSession } from './session.ts';
import { buildSteps, resumeAt, stepFrom, type Direction } from './steps.ts';
import { isVotingOpen, votingUrl } from './voting.ts';

/** After a reload the data is already in the session, so do not keep the audience waiting for N8N. */
const RELOAD_TIMEOUT_MS = 4_000;

const PROBLEMS: Record<HostError['code'], string> = {
  wrong_password: 'Senha incorreta. Confira e tente de novo.',
  // The field is never empty, so this is a password of spaces only.
  invalid_request: 'Senha incorreta. Confira e tente de novo.',
  event_not_found: 'Evento não encontrado. Confira o endereço desta página.',
  unavailable: 'O servidor não respondeu. Confira a internet e tente de novo.',
};

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = find<HTMLFormElement>('sign-in');
const password = find<HTMLInputElement>('password');
const problem = find('problem');
const loading = find('loading');
const progress = find('progress');
const stage = find('stage');

const eventId = new URLSearchParams(location.search).get('event')?.trim() || undefined;
const session = showSession(sessionStorage, eventId);

function display(part: HTMLElement) {
  for (const each of [form, loading, stage]) each.hidden = each !== part;
}

function askPassword(message = '') {
  display(form);
  problem.textContent = message;
  password.setAttribute('aria-invalid', String(message === PROBLEMS.wrong_password));
  password.focus();
  password.select();
}

async function open(typed: string) {
  const { data: copy } = session.load();
  progress.textContent = '';
  display(loading);
  const result = await n8n.show({ password: typed, eventId }, copy && { timeoutMs: RELOAD_TIMEOUT_MS });
  if (result.ok) {
    session.save({ password: typed, data: result.data });
    return present(result.data);
  }
  const { code } = result.error;
  if (code === 'unavailable' && copy) return present(copy);
  if (code !== 'unavailable') session.clear();
  askPassword(PROBLEMS[code]);
}

async function present(data: ShowData) {
  const photos = await loadPhotos(data.contests, (done, total) => {
    progress.textContent = total ? `${done} de ${total} fotos` : '';
  });
  const context = { data, photos, votingUrl: votingUrl(location.href, eventId) };
  const steps = buildSteps(data.contests);
  let current = resumeAt(steps, session.load().stepId);

  function showVoting() {
    const open = isVotingOpen(data.event.closesAt, Date.now());
    for (const invitation of stage.querySelectorAll<HTMLElement>('[data-voting]')) invitation.hidden = !open;
  }

  function draw() {
    stage.replaceChildren(drawScreen(current, context));
    showVoting();
  }

  function move(direction: Direction) {
    const next = stepFrom(steps, current.id, direction);
    if (next === current) return;
    current = next;
    session.save({ stepId: current.id });
    draw();
  }

  document.addEventListener('keydown', (event) => {
    const direction = directionOfKey(event);
    if (!direction) return;
    event.preventDefault();
    move(direction);
  });
  stage.addEventListener('click', () => move(1));
  // Voting can close while the nominees are on the screen.
  setInterval(showVoting, 1000);

  document.documentElement.dataset.presenting = '';
  draw();
  display(stage);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void open(password.value);
});

const stored = session.load();
if (stored.password) {
  // Ready to send again if N8N does not answer.
  password.value = stored.password;
  void open(stored.password);
} else {
  askPassword();
}
