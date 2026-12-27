// Invented data, in the shape of the N8N tables in docs/n8n-contract.md.

/** N8N numbers the rows of every table itself. */
type Row<T> = T & { id: number };

export interface Tables {
  events: Row<{ event_id: string; title: string; active: boolean; closes_at: string; show_password: string }>[];
  contests: Row<{ contest_id: string; event_id: string; title: string; subtitle: string; description: string; position: number }>[];
  nominees: Row<{ nominee_id: string; contest_id: string; name: string; photo_url: string; text: string; position: number }>[];
  guests: Row<{ guest_id: string; event_id: string; first_name: string; phone: string }>[];
  votes: Row<{ event_id: string; contest_id: string; nominee_id: string; guest_id: string; voted_at: string }>[];
}

const PASSWORD = 'senha-de-exemplo';
const OPEN = '2036-12-31T23:30:00-03:00';
const CLOSED = '2025-12-31T23:30:00-03:00';

const numbered = <T extends object>(rows: T[]): Row<T>[] => rows.map((row, i) => ({ ...row, id: i + 1 }));

/** The rows printed under "Example data" in the contract. */
export function exampleTables(): Tables {
  const photo = (name: string) => `https://example.com/fotos/${name}.jpg`;
  return {
    events: numbered([
      { event_id: 'exemplo', title: 'Evento de Exemplo', active: false, closes_at: OPEN, show_password: PASSWORD },
      { event_id: 'exemplo-fechado', title: 'Evento Encerrado', active: false, closes_at: CLOSED, show_password: PASSWORD },
    ]),
    contests: numbered([
      { contest_id: 'exemplo-risada', event_id: 'exemplo', title: 'Melhor Risada', subtitle: 'O Alto-Falante', description: 'Contagia a sala inteira', position: 1 },
      { contest_id: 'exemplo-atraso', event_id: 'exemplo', title: 'Maior Atraso', subtitle: '', description: '', position: 2 },
      { contest_id: 'fechado-foto', event_id: 'exemplo-fechado', title: 'Melhor Foto', subtitle: '', description: '', position: 1 },
    ]),
    nominees: numbered([
      { nominee_id: 'exemplo-risada-carla', contest_id: 'exemplo-risada', name: 'Carla', photo_url: photo('carla'), text: 'Ri antes de contar a piada', position: 1 },
      { nominee_id: 'exemplo-risada-diego', contest_id: 'exemplo-risada', name: 'Diego', photo_url: photo('diego'), text: '', position: 2 },
      { nominee_id: 'exemplo-atraso-bruno', contest_id: 'exemplo-atraso', name: 'Bruno', photo_url: photo('bruno'), text: '', position: 1 },
      { nominee_id: 'exemplo-atraso-carla', contest_id: 'exemplo-atraso', name: 'Carla', photo_url: photo('carla'), text: '', position: 2 },
      { nominee_id: 'fechado-foto-elisa', contest_id: 'fechado-foto', name: 'Elisa', photo_url: photo('elisa'), text: '', position: 1 },
    ]),
    guests: numbered([
      { guest_id: 'g7k2m9x', event_id: 'exemplo', first_name: 'Ana', phone: '11900000001' },
      { guest_id: 'g4t8w1c', event_id: 'exemplo', first_name: 'Bruno', phone: '11900000002' },
      { guest_id: 'g9p3q6z', event_id: 'exemplo-fechado', first_name: 'Ana', phone: '11900000001' },
    ]),
    votes: numbered([
      { event_id: 'exemplo', contest_id: 'exemplo-risada', nominee_id: 'exemplo-risada-carla', guest_id: 'g4t8w1c', voted_at: '2026-12-20T23:15:00.000Z' },
    ]),
  };
}

const GALA_GUESTS = [
  'Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fábio', 'Gabi', 'Hugo', 'Inês', 'João',
  'Karina', 'Leo', 'Marina', 'Nando', 'Olívia', 'Paulo', 'Quésia', 'Rafa', 'Sofia', 'Tiago',
  'Úrsula', 'Vítor', 'Wanda', 'Xande', 'Yara', 'Zeca', 'Alice', 'Beto', 'Clara', 'Dalva',
];

interface GalaContest {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  /** Number of the first Guest who voted; the next ones follow in order. */
  firstGuest: number;
  nominees: { name: string; votes: number; text?: string; photo?: string }[];
}

const GALA_CONTESTS: GalaContest[] = [
  {
    // Two Winners. Everyone but Ana and Bruno has voted.
    id: 'gala-risada', title: 'Melhor Risada', firstGuest: 3,
    subtitle: 'O Alto-Falante',
    description: 'Contagia a sala inteira',
    nominees: [
      { name: 'Carla', votes: 6, text: 'Ri antes de contar a piada' },
      { name: 'Hugo', votes: 9, text: 'Dá para ouvir da rua' },
      { name: 'Marina', votes: 4 },
      { name: 'Zeca', votes: 9, text: 'Começa baixinho e termina no chão' },
    ],
  },
  {
    // Fewer than four Nominees, so all are Finalists.
    id: 'gala-atraso', title: 'Maior Atraso do Ano', firstGuest: 2,
    nominees: [
      { name: 'Bruno', votes: 12, text: '"Já estou chegando"' },
      { name: 'Olívia', votes: 7 },
      { name: 'Tiago', votes: 0, text: 'Chegou na hora uma vez' },
    ],
  },
  {
    // Nobody has voted.
    id: 'gala-karaoke', title: 'Karaokê de Ouro', firstGuest: 2,
    nominees: [
      { name: 'Gabi', votes: 0, text: 'Só canta refrão' },
      { name: 'Paulo', votes: 0 },
    ],
  },
  {
    // The most Nominees a Contest has. Fábio's photo does not exist.
    id: 'gala-churrasco', title: 'Mestre do Churrasco', firstGuest: 2,
    description: 'Acende o fogo, cuida da carne e ainda pergunta o ponto de cada um. Sem essa pessoa, o grupo almoça pão de alho.',
    nominees: [
      { name: 'Ana', votes: 1 },
      { name: 'Diego', votes: 6, text: 'Trouxe a própria grelha' },
      { name: 'Fábio', votes: 2, photo: '/photos/ausente.jpg' },
      { name: 'Inês', votes: 10, text: 'Ponto perfeito, sempre' },
      { name: 'Leo', votes: 1 },
      { name: 'Rafa', votes: 4, text: 'Cuida só do pão de alho' },
      { name: 'Sofia', votes: 1 },
      { name: 'Yara', votes: 0, text: 'É vegetariana' },
    ],
  },
];

const slug = (name: string) => name.normalize('NFD').replace(/[^\w]/g, '').toLowerCase();

/** The contract's example rows plus `gala`, a full-size active Event. */
export function mockTables(): Tables {
  const example = exampleTables();
  const guests = GALA_GUESTS.map((first_name, i) => ({
    guest_id: `g${(1_000_003 * (i + 7)).toString(36)}`,
    event_id: 'gala',
    first_name,
    phone: `119${String(i + 1).padStart(8, '0')}`,
  }));

  const votes = GALA_CONTESTS.flatMap(({ id, firstGuest, nominees }) => {
    const choices = nominees.flatMap(({ name, votes }) => Array<string>(votes).fill(`${id}-${slug(name)}`));
    return choices.map((nominee_id, i) => ({
      event_id: 'gala', contest_id: id, nominee_id, guest_id: guests[firstGuest - 1 + i].guest_id,
    }));
  });
  // Diego's vote was stored twice. Only his first row counts, so Yara still has no votes.
  votes.push({ event_id: 'gala', contest_id: 'gala-churrasco', nominee_id: 'gala-churrasco-yara', guest_id: guests[3].guest_id });

  return {
    events: numbered([
      ...example.events,
      { event_id: 'gala', title: 'Gala de Exemplo', active: true, closes_at: OPEN, show_password: PASSWORD },
    ]),
    contests: numbered([
      ...example.contests,
      ...GALA_CONTESTS.map(({ id, title, subtitle = '', description = '' }, i) => ({ contest_id: id, event_id: 'gala', title, subtitle, description, position: i + 1 })),
    ]),
    nominees: numbered([
      ...example.nominees,
      ...GALA_CONTESTS.flatMap(({ id, nominees }) => nominees.map(({ name, text = '', photo }, i) => ({
        nominee_id: `${id}-${slug(name)}`, contest_id: id, name, photo_url: photo ?? `/photos/${slug(name)}.svg`, text, position: i + 1,
      }))),
    ]),
    guests: numbered([...example.guests, ...guests]),
    votes: numbered([
      ...example.votes,
      ...votes.map((vote, i) => ({ ...vote, voted_at: new Date(Date.UTC(2026, 11, 20, 12, i)).toISOString() })),
    ]),
  };
}
