// Draws the voting page's views in the markup of pages/index.astro. Names and
// texts come from N8N, so they are only ever set as text, never as HTML.
import { eventIdIn } from '../address.ts';
import { n8n, type Contest, type Nominee } from '../n8n';
import { jsonStore } from '../storage.ts';
import { initialOf, setText } from '../text.ts';
import { createSession, type PendingVote, type PhoneMemory, type View } from './session.ts';

const PHONE_PROBLEMS = {
  incomplete: 'Número incompleto ou inválido. Digite o DDD e os 9 dígitos do celular, como (11) 90000-0000.',
  not_found: 'Número não encontrado, fale com o Davi',
};

interface PendingVoteTexts {
  title: (nominee: string) => string;
  text: string;
  /** The button that sends the Vote. Without a text it is hidden. */
  send?: string;
  /** The button that leaves. Without a text it is hidden. */
  cancel?: string;
}

const PENDING_VOTE: Record<PendingVote['status'], PendingVoteTexts> = {
  confirm: {
    title: (nominee) => `Votar em ${nominee}?`,
    text: 'O voto é definitivo: depois de confirmar, não dá para mudar.',
    send: 'Confirmar voto', cancel: 'Voltar',
  },
  sending: { title: (nominee) => `Votar em ${nominee}?`, text: 'Enviando seu voto…', send: 'Enviando…' },
  unanswered: {
    title: () => 'Voto não confirmado',
    send: 'Tentar de novo', cancel: 'Voltar',
    text: 'Ficamos sem resposta, então não sabemos se o seu voto chegou. Confira sua internet e tente de novo: ele não conta duas vezes.',
  },
  late: { title: () => 'Votação encerrada', text: 'O prazo acabou antes do seu voto, então ele não foi registrado.', cancel: 'Fechar' },
  refused: {
    title: () => 'Voto não registrado',
    text: 'Esta votação mudou desde que você abriu a página. Recarregue e vote de novo. Se não der certo, fale com o Davi.',
    cancel: 'Voltar',
  },
};

type ContestsView = Extract<View, { name: 'contests' }>;

/** The element marked `data-<part>` inside `root`. */
function part<E extends HTMLElement = HTMLElement>(root: ParentNode, name: string): E {
  const element = root.querySelector<E>(`[data-${name}]`);
  if (!element) throw new Error(`The page has no data-${name}`);
  return element;
}

function clone(template: string): HTMLElement {
  const { content } = part<HTMLTemplateElement>(document, template);
  return (content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement;
}

/** When the browser refuses storage, the Guest types the number on each visit. */
const memory: PhoneMemory = jsonStore<string | null>(() => localStorage, 'gg-awards:phone', null);

function drawNominee(contest: Contest, nominee: Nominee): HTMLElement {
  const item = clone('nominee');
  item.dataset.nomineeId = nominee.id;
  part(item, 'nominee-name').textContent = nominee.name;
  part(item, 'nominee-text').textContent = nominee.text;
  part(item, 'nominee-text').hidden = !nominee.text;
  const vote = part(item, 'nominee-vote');
  vote.setAttribute('aria-label', `Votar em ${nominee.name}`);
  vote.addEventListener('click', () => session.choose(contest.id, nominee.id));
  // The initial sits behind the photo and stays when the photo does not load.
  part(item, 'nominee-initial').textContent = initialOf(nominee.name);
  const photo = part<HTMLImageElement>(item, 'nominee-photo');
  photo.addEventListener('error', () => photo.remove());
  photo.src = nominee.photoUrl;
  return item;
}

function drawContest(contest: Contest): HTMLElement {
  const section = clone('contest');
  section.dataset.contestId = contest.id;
  const title = part(section, 'contest-title');
  title.id = `contest-${contest.id}`;
  title.textContent = contest.title;
  part(section, 'contest-description').textContent = contest.description;
  part(section, 'contest-description').hidden = !contest.description;
  section.setAttribute('aria-labelledby', title.id);
  part(section, 'nominees').replaceChildren(...contest.nominees.map((nominee) => drawNominee(contest, nominee)));
  return section;
}

const contestSections = () => [...document.querySelectorAll<HTMLElement>('[data-contest-id]')];

function progressText({ data, remaining, closed }: ContestsView): string {
  if (closed) return 'Votação encerrada';
  if (!data.contests.length) return '';
  if (!remaining) return 'Pronto! Você votou em todas as categorias.';
  return remaining === 1 ? 'Falta 1 categoria para votar' : `Faltam ${remaining} categorias para votar`;
}

/** Brings the drawn Contests up to date in place, so photos, scroll and focus stay. */
function updateContests(view: ContestsView) {
  setText(part(document, 'progress'), progressText(view));

  for (const section of contestSections()) {
    const id = section.dataset.contestId!;
    const vote = view.data.votes.find(({ contestId }) => contestId === id);
    part(section, 'contest-voted').hidden = !vote || view.earlier.includes(id);
    part(section, 'contest-earlier').hidden = !view.earlier.includes(id);
    for (const item of section.querySelectorAll<HTMLElement>('[data-nominee-id]')) {
      const chosen = item.dataset.nomineeId === vote?.nomineeId;
      item.toggleAttribute('data-chosen', chosen);
      part(item, 'nominee-choice').hidden = !chosen;
      part(item, 'nominee-vote').hidden = !!vote || view.closed;
    }
  }
  updatePendingVote(view.pending);
}

const voteDialog = part<HTMLDialogElement>(document, 'vote-dialog');
/** The Contest of the Vote in the dialog. */
let voteContestId: string | undefined;
let voteOpenedAt = 0;

/** Hides a button that has no text. */
function setButton(button: HTMLElement, text: string | undefined) {
  button.hidden = text === undefined;
  button.textContent = text ?? '';
}

function updatePendingVote(pending: PendingVote | null) {
  if (!pending) return voteDialog.close();
  const { contest, nominee, status } = pending;
  const texts = PENDING_VOTE[status];
  const send = part(voteDialog, 'vote-send');
  part(voteDialog, 'vote-contest').textContent = contest.title;
  part(voteDialog, 'vote-title').textContent = texts.title(nominee.name);
  setText(part(voteDialog, 'vote-text'), texts.text);
  setButton(send, texts.send);
  // Not `disabled`, which would drop the keyboard focus.
  send.setAttribute('aria-disabled', String(status === 'sending'));
  part(voteDialog, 'vote-reload').hidden = status !== 'refused';
  setButton(part(voteDialog, 'vote-cancel'), texts.cancel);

  if (!voteDialog.open) {
    voteContestId = contest.id;
    voteOpenedAt = performance.now();
    voteDialog.showModal();
  } else if (send.hidden) part(voteDialog, 'vote-title').focus();
}

/** Fills the view's section. */
function draw(view: View, section: HTMLElement) {
  if (view.name === 'phone') {
    const input = part<HTMLInputElement>(section, 'phone-input');
    const problem = part(section, 'phone-problem');
    input.value = view.typed;
    input.setAttribute('aria-invalid', String(!!view.problem));
    problem.textContent = view.problem ? PHONE_PROBLEMS[view.problem] : '';
  } else if (view.name === 'confirm') {
    part(section, 'first-name').textContent = view.firstName;
  } else if (view.name === 'contests') {
    const { guest, event, contests } = view.data;
    part(section, 'event-title').textContent = event.title;
    part(section, 'guest-name').textContent = guest.firstName;
    part(section, 'contests').replaceChildren(...contests.map(drawContest));
    updateContests(view);
  }
}

const sections = [...document.querySelectorAll<HTMLElement>('[data-view]')];
const status = part(document, 'status');
let opened = false;
let shown: View['name'] | undefined;

function show(view: View) {
  if (view.name === 'contests' && shown === 'contests') return updateContests(view);
  shown = view.name;
  voteDialog.close();
  for (const section of sections) section.hidden = section.dataset.view !== view.name;
  const section = sections.find((s) => !s.hidden)!;
  draw(view, section);
  // `loading` has nothing to focus, so it is announced instead.
  status.textContent = view.name === 'loading' ? 'Carregando…' : '';
  if (view.name === 'loading') return;

  // Take keyboard and screen reader users to what changed, but do not open the
  // keyboard on a Guest who has only just opened the page.
  if (view.name === 'phone' && view.problem) part(section, 'phone-input').focus();
  else if (opened) {
    section.querySelector('h1')?.focus({ preventScroll: true });
    scrollTo(0, 0);
  }
  opened = true;
}

const session = createSession({ n8n, memory, eventId: eventIdIn(location.href), show });

part(document, 'phone-form').addEventListener('submit', (event) => {
  event.preventDefault();
  void session.submitPhone(part<HTMLInputElement>(document, 'phone-input').value);
});

/** A double tap on a Nominee must not also confirm the Vote in the dialog that opens under the finger. */
const DOUBLE_TAP_MS = 500;

function sendVote() {
  if (performance.now() - voteOpenedAt >= DOUBLE_TAP_MS) void session.sendVote();
}

voteDialog.addEventListener('close', () => {
  // The Escape key or the phone's back button can close the dialog. While a Vote
  // is being sent the session keeps it pending, and the dialog opens again.
  session.cancelVote();
  // The browser puts the focus back on the Nominee's button, unless it is gone.
  // A button that has just been hidden can still count as focused.
  const focused = document.activeElement;
  if (voteDialog.open || (focused && focused !== document.body && focused.getClientRects().length)) return;
  const section = contestSections().find(({ dataset }) => dataset.contestId === voteContestId);
  if (section) part(section, 'contest-title').focus();
});

const actions: Record<string, () => unknown> = {
  confirm: session.confirm,
  back: session.goBack,
  retry: session.retry,
  'change-number': session.changeNumber,
  'send-vote': sendVote,
  'cancel-vote': session.cancelVote,
};
for (const button of document.querySelectorAll<HTMLElement>('[data-action]')) {
  button.addEventListener('click', () => actions[button.dataset.action!]());
}

// Often, because a phone stops long timers while its screen is off.
setInterval(session.checkClosing, 1000);
// The closing time can have been extended since the Guest last looked.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void session.checkClosing({ again: true });
});

void session.start();
