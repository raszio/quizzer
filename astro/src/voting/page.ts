// Draws the voting page's views in the markup of pages/index.astro. Names and
// texts come from N8N, so they are only ever set as text, never as HTML.
import { eventIdIn } from '../address.ts';
import { n8n, type Contest, type Nominee, type Vote } from '../n8n';
import { jsonStore } from '../storage.ts';
import { matchesSearch, setText, sortByName } from '../text.ts';
import { createSession, type Draft, type DraftMemory, type PhoneMemory, type Submission, type View } from './session.ts';

const PHONE_PROBLEMS = {
  incomplete: 'Número incompleto ou inválido. Digite o DDD e os 9 dígitos do celular, como (11) 90000-0000.',
  not_found: 'Número não encontrado, fale com o Davi',
};

const votes = (count: number) => (count === 1 ? '1 voto' : `${count} votos`);
const contests = (count: number) => (count === 1 ? '1 categoria' : `${count} categorias`);

interface SubmissionTexts {
  title: string;
  text: string;
  /** The button that sends the Choices. Without a text it is hidden. */
  send?: string;
  /** The button that leaves. Without a text it is hidden. */
  cancel?: string;
}

/** `unsent` is how many Choices are left to send, `remaining` how many Contests have neither a Vote nor a Choice. */
function submissionTexts(submission: Submission, unsent: number, remaining: number): SubmissionTexts {
  switch (submission.status) {
    case 'confirm': return {
      title: 'Selar o envelope?',
      text: `Dentro ${unsent === 1 ? 'vai' : 'vão'} ${votes(unsent)}. ${remaining ? `Você ainda não escolheu em ${contests(remaining)}, e não vai poder votar depois. ` : ''}O envio é definitivo: depois de selar, não dá para mudar nem rever seus votos.`,
      send: 'Selar e enviar', cancel: 'Voltar',
    };
    case 'sending': return {
      title: 'Selando seu envelope', text: `Enviando ${votes(unsent)}. Não feche esta página.`, send: 'Enviando…',
    };
    case 'unanswered': return {
      title: unsent === 1 ? 'Falta confirmar 1 voto' : `Falta confirmar ${votes(unsent)}`,
      text: 'Ficamos sem resposta, então não sabemos se tudo chegou. Confira sua internet e tente de novo: nenhum voto conta duas vezes.',
      send: 'Tentar de novo', cancel: 'Voltar',
    };
    case 'late': return {
      title: 'Votação encerrada',
      text: unsent === 1
        ? 'O prazo acabou antes de 1 voto ser enviado, então ele não foi registrado.'
        : `O prazo acabou antes de ${votes(unsent)} serem enviados, então eles não foram registrados.`,
      cancel: 'Fechar',
    };
    case 'refused': return {
      title: unsent === 1 ? '1 voto não registrado' : `${votes(unsent)} não registrados`,
      text: 'A votação mudou desde que você abriu a página. Recarregue e escolha de novo. Se não der certo, fale com o Davi.',
      cancel: 'Voltar',
    };
  }
}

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
const drafts: DraftMemory = jsonStore<Draft | null>(() => localStorage, 'gg-awards:choices', null);

/** Sets the text, or hides the element when there is none. */
function setOptional(element: HTMLElement, text: string | null | undefined) {
  element.hidden = !text;
  setText(element, text ?? '');
}

function drawContest(contest: Contest, index: number, { length }: Contest[]): HTMLElement {
  const section = clone('contest');
  section.dataset.contestId = contest.id;
  const title = part(section, 'contest-title');
  title.id = `contest-${contest.id}`;
  title.textContent = contest.title;
  section.setAttribute('aria-labelledby', title.id);
  const [number, total] = [index + 1, length].map((n) => String(n).padStart(2, '0'));
  part(section, 'contest-number').textContent = `Categoria ${number} de ${total}`;
  setOptional(part(section, 'contest-subtitle'), contest.subtitle);
  setOptional(part(section, 'contest-description'), contest.description);
  part(section, 'contest-choose').addEventListener('click', () => openPicker(contest));
  return section;
}

const contestSections = () => [...document.querySelectorAll<HTMLElement>('[data-contest-id]')];

function progressText({ data, choices, remaining, closed }: ContestsView): string {
  if (closed) return 'Votação encerrada';
  if (!data.contests.length) return '';
  if (choices.length) return `${data.contests.length - remaining} de ${data.contests.length} · envelope ainda aberto`;
  if (!remaining) return 'Envelope selado';
  return remaining === 1 ? 'Falta 1 categoria' : `Faltam ${contests(remaining)}`;
}

const nameIn = (contest: Contest, list: Vote[]) => {
  const vote = list.find(({ contestId }) => contestId === contest.id);
  return vote && (contest.nominees.find(({ id }) => id === vote.nomineeId)?.name ?? 'indicado removido');
};

/** Brings the drawn Contests up to date in place, so scroll and focus stay. */
function updateContests(view: ContestsView) {
  current = view;
  setText(part(document, 'progress'), progressText(view));
  part(document, 'instructions').hidden = view.closed || (!view.remaining && !view.choices.length);
  const review = part(document, 'review');
  review.hidden = view.closed || !view.choices.length;
  const { contests: all } = view.data;
  part(document, 'progress-bar').style.width = `${all.length ? (100 * (all.length - view.remaining)) / all.length : 0}%`;

  for (const section of contestSections()) {
    const contest = view.data.contests.find(({ id }) => id === section.dataset.contestId);
    if (!contest) continue;
    const voted = nameIn(contest, view.data.votes);
    const chosen = nameIn(contest, view.choices);
    const choose = part(section, 'contest-choose');
    choose.hidden = !!voted || view.closed;
    choose.toggleAttribute('data-chosen', !!chosen);
    setText(part(section, 'contest-choice'), chosen ?? 'Escolher o vencedor');
    setText(part(section, 'contest-hint'), chosen ? 'Trocar' : '');
    const missed = view.closed ? (chosen ? `Não enviado: ${chosen}` : 'Você não votou nesta categoria.') : null;
    setOptional(part(section, 'contest-result'), voted ? `✓ Voto selado: ${voted}` : missed);
    part(section, 'contest-earlier').hidden = !view.earlier.includes(contest.id);
  }
  if (view.closed) picker.close();
  updateSubmission(view);
}

/** The Contests as last shown. */
let current: ContestsView | undefined;

const picker = part<HTMLDialogElement>(document, 'picker');
const search = part<HTMLInputElement>(picker, 'picker-search');
let picking: Contest | undefined;

function openPicker(contest: Contest) {
  if (picker.open) return;
  picking = contest;
  const chosen = current?.choices.find(({ contestId }) => contestId === contest.id)?.nomineeId;
  part(picker, 'picker-title').textContent = contest.title;
  setOptional(part(picker, 'picker-subtitle'), contest.subtitle);
  part(picker, 'picker-clear').hidden = !chosen;
  part(picker, 'picker-names').replaceChildren(...sortByName(contest.nominees).map((nominee) => drawName(contest, nominee, nominee.id === chosen)));
  search.value = '';
  filterNames();
  picker.showModal();
  part(picker, 'picker-names').scrollTop = 0;
}

function drawName(contest: Contest, nominee: Nominee, chosen: boolean): HTMLElement {
  const item = clone('name');
  item.dataset.nominee = nominee.name;
  part(item, 'name-name').textContent = nominee.name;
  setOptional(part(item, 'name-text'), nominee.text);
  part(item, 'name-check').hidden = !chosen;
  const button = item.querySelector('button')!;
  button.setAttribute('aria-pressed', String(chosen));
  button.addEventListener('click', () => pick(contest, nominee.id));
  return item;
}

function pick(contest: Contest, nomineeId: string | null) {
  session.choose(contest.id, nomineeId);
  // The browser puts the focus back on the button of the Contest.
  picker.close();
}

function filterNames() {
  const names = part(picker, 'picker-names');
  let found = 0;
  for (const item of names.querySelectorAll<HTMLElement>('[data-nominee]')) {
    item.hidden = !matchesSearch(item.dataset.nominee!, search.value);
    if (!item.hidden) found++;
  }
  // Two columns, read down the first and then down the second.
  names.style.setProperty('--rows', String(Math.max(1, Math.ceil(found / 2))));
  setText(part(picker, 'picker-empty'), found ? '' : 'Nenhum nome encontrado.');
}

search.addEventListener('input', filterNames);

const submitDialog = part<HTMLDialogElement>(document, 'submit-dialog');
let submitOpenedAt = 0;

/** Hides a button that has no text. */
function setButton(button: HTMLElement, text: string | undefined) {
  button.hidden = text === undefined;
  button.textContent = text ?? '';
}

function updateSubmission({ submission, choices, remaining }: ContestsView) {
  if (!submission) return submitDialog.close();
  const { status } = submission;
  const texts = submissionTexts(submission, choices.length, remaining);
  const send = part(submitDialog, 'submit-send');
  setText(part(submitDialog, 'submit-title'), texts.title);
  setText(part(submitDialog, 'submit-text'), texts.text);
  setButton(send, texts.send);
  // Not `disabled`, which would drop the keyboard focus.
  send.setAttribute('aria-disabled', String(status === 'sending'));
  part(submitDialog, 'submit-reload').hidden = status !== 'refused';
  setButton(part(submitDialog, 'submit-cancel'), texts.cancel);

  if (!submitDialog.open) {
    submitOpenedAt = performance.now();
    submitDialog.showModal();
  } else if (send.hidden) part(submitDialog, 'submit-title').focus();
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
    const { guest, event } = view.data;
    part(section, 'event-title').textContent = event.title;
    part(section, 'guest-name').textContent = guest.firstName;
    part(section, 'contests').replaceChildren(...view.data.contests.map(drawContest));
    updateContests(view);
  } else if (view.name === 'sealed') {
    part(section, 'sealed-name').textContent = view.firstName;
    setOptional(part(section, 'sealed-earlier'), view.earlier
      ? `Você já tinha votado em ${contests(view.earlier)}, talvez em outro aparelho. Vale o primeiro voto.`
      : null);
  }
}

const sections = [...document.querySelectorAll<HTMLElement>('[data-view]')];
const status = part(document, 'status');
let opened = false;
let shown: View['name'] | undefined;

function show(view: View) {
  if (view.name === 'contests' && shown === 'contests') return updateContests(view);
  // Checking the closing time can show the envelope again.
  if (view.name === 'sealed' && shown === 'sealed') return;
  shown = view.name;
  picker.close();
  submitDialog.close();
  for (const section of sections) section.hidden = section.dataset.view !== view.name;
  const section = sections.find((s) => !s.hidden)!;
  // The Votes of a sealed envelope do not stay in the page either.
  if (view.name !== 'contests') part(document, 'contests').replaceChildren();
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

const session = createSession({ n8n, memory, drafts, eventId: eventIdIn(location.href), show });

part(document, 'phone-form').addEventListener('submit', (event) => {
  event.preventDefault();
  void session.submitPhone(part<HTMLInputElement>(document, 'phone-input').value);
});

/** A double tap on the button that opens the dialog must not also confirm in it. */
const DOUBLE_TAP_MS = 500;

function send() {
  if (performance.now() - submitOpenedAt >= DOUBLE_TAP_MS) void session.send();
}

submitDialog.addEventListener('close', () => {
  // The Escape key or the phone's back button can close the dialog. While Votes
  // are being sent the session keeps the submission, and the dialog opens again.
  session.cancel();
  // The browser puts the focus back on the button that opened it, unless it is
  // gone. A button that has just been hidden can still count as focused.
  const focused = document.activeElement;
  if (submitDialog.open || shown !== 'contests' || (focused && focused !== document.body && focused.getClientRects().length)) return;
  part(document, 'event-title').focus();
});

const actions: Record<string, () => unknown> = {
  confirm: session.confirm,
  back: session.goBack,
  retry: session.retry,
  'change-number': session.changeNumber,
  review: session.review,
  send,
  cancel: session.cancel,
  'close-picker': () => picker.close(),
  'clear-choice': () => picking && pick(picking, null),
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
