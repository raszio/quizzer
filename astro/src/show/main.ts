// Runs the Show: the Host signs in, everything loads, and then the Host moves
// through the steps. After that only the Votes and the closing time need the
// network: the Votes are read every minute, and again at the start of a Reveal.
import { eventIdIn, votingUrl } from '../address.ts';
import { n8n, readClosing, watchClosing, type HostError, type ShowData } from '../n8n';
import { setText } from '../text.ts';
import { directionOfKey } from './controls.ts';
import { downloadImage, loadPhotos } from './photos.ts';
import { resultStore } from './results.ts';
import { runShow, type Notice } from './run.ts';
import { drawScreen } from './screens.ts';
import { sessionStore, signIn } from './session.ts';
import type { Step } from './steps.ts';
import { REFRESH_MS, voteCopy } from './vote-copy.ts';

const PROBLEMS: Record<HostError['code'], string> = {
  wrong_password: 'Senha incorreta. Confira e tente de novo.',
  // The field is never empty, so this is a password of spaces only.
  invalid_request: 'Senha incorreta. Confira e tente de novo.',
  event_not_found: 'Evento não encontrado. Confira o endereço desta página.',
  unavailable: 'O servidor não respondeu. Confira a internet e tente de novo.',
};

const NOTICES: Record<Notice, string> = {
  counting: 'Contando os votos…',
  wrong_password: 'A senha da apresentação mudou. Recarregue a página para entrar de novo.',
  invalid_request: 'Não foi possível contar os votos. Recarregue a página.',
  event_not_found: 'O evento não foi encontrado, então não há votos para contar.',
  unavailable: 'Não foi possível contar os votos. Avance para tentar de novo.',
};

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = find<HTMLFormElement>('sign-in');
const passwordField = find<HTMLInputElement>('password');
const problem = find('problem');
const loading = find('loading');
const progress = find('progress');
const missingPhotos = find<HTMLDialogElement>('missing-photos');
const stage = find('stage');
const noticeLine = find('notice');
const stale = find('stale');
const clearResults = find<HTMLDialogElement>('clear-results');

const eventId = eventIdIn(location.href);
const session = sessionStore(() => sessionStorage, eventId);

function display(part: HTMLElement) {
  for (const each of [form, loading, stage]) each.hidden = each !== part;
}

function askPassword(message = '') {
  display(form);
  problem.textContent = message;
  passwordField.setAttribute('aria-invalid', String(message === PROBLEMS.wrong_password));
  passwordField.focus();
  passwordField.select();
}

async function openShow(password: string) {
  progress.textContent = '';
  display(loading);
  const result = await signIn({ n8n, session, eventId }, password);
  if (result.ok) await present(result.data.data, result.data.clockOffset, password);
  else askPassword(PROBLEMS[result.error.code]);
}

/** Such as "Votos das 22:14", with the day when it is not today. */
function describeStale(readAt: number): string {
  const date = new Date(readAt);
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === new Date().toDateString()) return `Votos das ${time}`;
  return `Votos de ${date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${time}`;
}

/** Opens a dialog and gives the `value` of the button that closed it: empty after the Escape key. */
function ask(dialog: HTMLDialogElement): Promise<string> {
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((resolve) => dialog.addEventListener('close', () => resolve(dialog.returnValue), { once: true }));
}

/** The photos by Nominee ID. With `mayAsk`, the Host decides whether to try again those that failed. */
async function preparePhotos({ contests }: ShowData, mayAsk: boolean): Promise<Map<string, HTMLImageElement>> {
  const nominees = contests.flatMap((contest) => contest.nominees);
  const photos = new Map<string, HTMLImageElement>();
  let missing = nominees;
  do {
    const loaded = await loadPhotos(missing, downloadImage, (done, total) => {
      progress.textContent = total ? `${done} de ${total} fotos` : '';
    });
    for (const [id, photo] of loaded) photos.set(id, photo);
    missing = nominees.filter(({ id }) => !photos.has(id));
    find('missing-photos-title').textContent = missing.length === 1
      ? `1 de ${nominees.length} fotos não carregou`
      : `${missing.length} de ${nominees.length} fotos não carregaram`;
  } while (missing.length && mayAsk && await ask(missingPhotos) !== 'continue');
  return photos;
}

async function present(data: ShowData, clockOffset: number, password: string) {
  const copy = voteCopy(() => localStorage, data.event.id, (options) => n8n.votes({ password, eventId: data.event.id }, options));
  // Before the photos, so that there is a copy as early as possible.
  void copy.refresh();
  const closing = watchClosing({ closesAt: data.event.closesAt, offset: clockOffset }, async () => {
    const result = await n8n.show({ password, eventId: data.event.id });
    if (!result.ok) return null;
    const answer = readClosing(result.data);
    session.save({ data: result.data, clockOffset: answer.offset });
    return answer;
  });
  setInterval(() => {
    void copy.refresh();
    // Also when voting is closed: the closing time can be extended.
    void closing.check({ again: true });
  }, REFRESH_MS);

  const run = runShow({
    data, copy, session,
    results: resultStore(() => localStorage, data.event.id),
    onStep: draw,
    onNotice: (notice) => { noticeLine.textContent = NOTICES[notice]; },
  });
  // In the middle of the Show, a reload must not stop at a question.
  const photos = await preparePhotos(data, run.step().kind === 'opening');
  const context = { data, photos, votingUrl: votingUrl(location.href) };

  function draw(step: Step) {
    noticeLine.textContent = '';
    stage.replaceChildren(drawScreen(step, context));
    update();
    offerToClear();
  }

  /** Brings what changes with time up to date, without drawing the screen again. */
  function update() {
    for (const invitation of stage.querySelectorAll<HTMLElement>('[data-voting]')) invitation.hidden = !closing.isOpen();
    const { voted, staleSince } = run.votes();
    const votedCount = stage.querySelector('[data-slot="voted"]');
    if (votedCount && voted) setText(votedCount, ` · ${voted.count} de ${voted.guests} votaram`);
    setText(stale, staleSince === undefined ? '' : describeStale(staleSince));
  }

  /** Lets the Host rehearse again. Shown on the opening, so results left over from a rehearsal are noticed. */
  function offerToClear() {
    const offer = stage.querySelector<HTMLElement>('[data-stored-results]');
    if (!offer) return;
    const count = run.storedResults();
    offer.hidden = count === 0;
    offer.querySelector('span')!.textContent = `Resultados guardados: ${count} de ${data.contests.length} categorias`;
    offer.querySelector('button')!.addEventListener('click', async (event) => {
      event.stopPropagation();
      if (await ask(clearResults) === 'clear') run.clearResults();
      // Also takes the focus off the button, so that Space moves the Show again.
      draw(run.step());
    });
  }

  document.addEventListener('keydown', (event) => {
    if (clearResults.open) return;
    // Space presses a button that has the focus.
    if (event.key === ' ' && event.target instanceof HTMLButtonElement) return;
    const direction = directionOfKey(event);
    if (!direction) return;
    event.preventDefault();
    void run.move(direction);
  });
  stage.addEventListener('click', () => void run.move(1));
  // Voting can close while a Contest's title is on the screen.
  setInterval(() => {
    void closing.check();
    update();
  }, 1000);

  document.documentElement.dataset.presenting = '';
  draw(run.step());
  display(stage);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void openShow(passwordField.value);
});

const { password: storedPassword } = session.load();
if (storedPassword) {
  // Ready to send again if N8N does not answer.
  passwordField.value = storedPassword;
  void openShow(storedPassword);
} else {
  askPassword();
}
