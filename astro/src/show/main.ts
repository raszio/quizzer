// Runs the Show: the Host signs in, everything loads, and then the Host moves
// through the steps. Only the start of a Reveal needs the network again.
import { n8n, type Contest, type HostError, type ShowData } from '../n8n';
import { directionOfKey } from './controls.ts';
import { loadPhotos } from './photos.ts';
import { countPlaces } from './places.ts';
import { showResults } from './results.ts';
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

const COUNT_PROBLEMS: Record<HostError['code'], string> = {
  wrong_password: 'A senha da apresentação mudou. Recarregue a página para entrar de novo.',
  invalid_request: 'Não foi possível contar os votos. Recarregue a página.',
  event_not_found: 'O evento não foi encontrado, então não há votos para contar.',
  unavailable: 'Não foi possível contar os votos. Avance para tentar de novo.',
};

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = find<HTMLFormElement>('sign-in');
const password = find<HTMLInputElement>('password');
const problem = find('problem');
const loading = find('loading');
const progress = find('progress');
const stage = find('stage');
const notice = find('notice');
const clearResults = find<HTMLDialogElement>('clear-results');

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
    return present(result.data, typed);
  }
  const { code } = result.error;
  if (code === 'unavailable' && copy) return present(copy, typed);
  if (code !== 'unavailable') session.clear();
  askPassword(PROBLEMS[code]);
}

/** The one place where the Votes for a Reveal come from. */
function votesForReveal(password: string, eventId: string) {
  return n8n.votes({ password, eventId });
}

async function present(data: ShowData, password: string) {
  const photos = await loadPhotos(data.contests, (done, total) => {
    progress.textContent = total ? `${done} de ${total} fotos` : '';
  });
  const context = { data, photos, votingUrl: votingUrl(location.href, eventId) };
  const results = showResults(localStorage, data.event.id);
  /** A Contest gets its Reveal's steps once its Votes are counted. */
  const steps = () => buildSteps(data.contests, results.load());
  let current = resumeAt(steps(), session.load().stepId);
  let counting = false;

  function showVoting() {
    const open = isVotingOpen(data.event.closesAt, Date.now());
    for (const invitation of stage.querySelectorAll<HTMLElement>('[data-voting]')) invitation.hidden = !open;
  }

  /** Lets the Host rehearse again. Shown on the opening, so results left over from a rehearsal are noticed. */
  function offerToClear() {
    const offer = stage.querySelector<HTMLElement>('[data-stored-results]');
    if (!offer) return;
    const count = Object.keys(results.load()).length;
    offer.hidden = count === 0;
    offer.querySelector('span')!.textContent = `Resultados guardados: ${count} de ${data.contests.length} categorias`;
    offer.querySelector('button')!.addEventListener('click', (event) => {
      event.stopPropagation();
      clearResults.returnValue = '';
      clearResults.showModal();
    });
  }

  function draw() {
    notice.textContent = '';
    stage.replaceChildren(drawScreen(current, context));
    showVoting();
    offerToClear();
  }

  /** Counts the Votes and fixes the result. False when they could not be read; the Host can try again. */
  async function startReveal(contest: Contest): Promise<boolean> {
    counting = true;
    notice.textContent = 'Contando os votos…';
    try {
      const votes = await votesForReveal(password, data.event.id);
      if (votes.ok) results.keep(contest.id, countPlaces(contest, votes.data.votes));
      else notice.textContent = COUNT_PROBLEMS[votes.error.code];
      return votes.ok;
    } finally {
      counting = false;
    }
  }

  async function move(direction: Direction) {
    if (counting) return;
    if (direction === 1 && current.kind === 'nominees' && !results.load()[current.contest.id]) {
      if (!await startReveal(current.contest)) return;
    }
    const next = stepFrom(steps(), current.id, direction);
    if (next.id === current.id) return;
    current = next;
    session.save({ stepId: current.id });
    draw();
  }

  document.addEventListener('keydown', (event) => {
    if (clearResults.open) return;
    // Space presses a button that has the focus.
    if (event.key === ' ' && event.target instanceof HTMLButtonElement) return;
    const direction = directionOfKey(event);
    if (!direction) return;
    event.preventDefault();
    void move(direction);
  });
  stage.addEventListener('click', () => void move(1));
  clearResults.addEventListener('close', () => {
    if (clearResults.returnValue === 'clear') results.clear();
    // Also takes the focus off the button, so that Space moves the Show again.
    draw();
  });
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
