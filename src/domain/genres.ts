import type { GenreFilter, RawTrack, Track } from './types';

/** Ordered family list for the genre picker. "Other" is the catch-all and stays last. */
export const GENRE_FAMILIES = [
  'Rock',
  'Metal',
  'Punk',
  'Pop',
  'Indie & Alternative',
  'Hip Hop',
  'R&B & Soul',
  'Funk & Disco',
  'House',
  'Techno & Trance',
  'Bass & Breaks',
  'Electronic',
  'Jazz & Blues',
  'Folk & Country',
  'Classical & Soundtrack',
  'Latin',
  'Reggae & Caribbean',
  'World',
  'Other',
] as const;
export type GenreFamily = (typeof GENRE_FAMILIES)[number];

export interface GenreStat {
  name: string;
  family: string;
  count: number;
}

/** Exact-name overrides for strings the keyword rules would put in the wrong family. */
const OVERRIDES: Record<string, GenreFamily> = {
  drumstep: 'Bass & Breaks',
  'big room': 'House',
  'melbourne bounce': 'House',
  mathcore: 'Metal',
  deathcore: 'Metal',
  azonto: 'World',
  hiplife: 'World',
  'new orleans bounce': 'Hip Hop',
  plunderphonics: 'Electronic',
  'space music': 'Electronic',
  'musique concrète': 'Classical & Soundtrack',
  ballet: 'Classical & Soundtrack',
  'private school piano': 'Classical & Soundtrack',
  aor: 'Rock',
  freestyle: 'Funk & Disco',
  'blues rock': 'Rock',
  'folk rock': 'Rock',
  'country rock': 'Rock',
  'funk rock': 'Rock',
  'roots rock': 'Rock',
  'pop rock': 'Pop',
  'k-pop': 'Pop',
  'soul jazz': 'Jazz & Blues',
  'jazz funk': 'Jazz & Blues',
  'electro swing': 'Electronic',
  'future funk': 'Electronic',
  'western swing': 'Folk & Country',
  amapiano: 'House',
  'bass house': 'House',
  'hip house': 'House',
  'tech house': 'House',
  'disco polo': 'World',
  cyberpunk: 'Electronic',
  'new rave': 'Indie & Alternative',
  'trap soul': 'R&B & Soul',
  'nu disco': 'Funk & Disco',
  'drum and bass': 'Bass & Breaks',
  synthwave: 'Electronic',
  synthpop: 'Pop',
  trap: 'Hip Hop',
  'trip hop': 'Electronic',
  'lo-fi beats': 'Electronic',
  'new age': 'Electronic',
  ambient: 'Electronic',
};

const rule = (family: GenreFamily, re: RegExp): [GenreFamily, RegExp] => [family, re];

/** First match wins: specific families sit before the general ones they overlap with. */
const RULES: [GenreFamily, RegExp][] = [
  rule('Metal', /metal|djent|grindcore|\bdoom|sludge|thrash|nwobhm/),
  rule('Latin', /\blatin|reggaeton|\bsalsa|bachata|cumbia|mariachi|\btango|bossa|\bsamba\b|\bmpb\b|sertanejo|\bforr[oó]|tropic[aá]l[ií]a|flamenco|merengue|vallenato|corrido|norte[ñn]o|\bbanda\b|\burbano|dembow|baile funk|funk (carioca|brasileiro|paulista|mineiro)|brazilian|mexican|\bbolero|ranchera|tejano|colombian|argentin|chilean|peruvian|cuban|\bperreo|pagode|\bm[uú]sica|\bspanish|puerto rican|dominican|\bmambo|\brumba|\bbrega|regional mexican|grupera/),
  rule('Bass & Breaks', /drum (and|&|n) bass|drill and bass|\bdnb\b|\bjungle\b|dubstep|brostep|riddim|\bgarage\b(?! (rock|punk|psych))|2-step|breakbeat|\bbreaks\b|big beat|bassline|(future|uk|midtempo|melodic) bass|bass music|glitch hop|moombahton|neurofunk|liquid funk|footwork|\bjuke\b|\bgqom|techstep|breakcore/),
  rule('House', /house/),
  rule('Techno & Trance', /techno|trance|hardstyle|gabber|\brave\b|happy hardcore|hard dance|\bgoa\b/),
  rule('Hip Hop', /hip.?hop|rap\b|\bdrill\b|grime|crunk|boom bap|phonk|g-funk|hyphy|chopped and screwed|chillhop|jazzhop|turntablism|gangster/),
  rule('R&B & Soul', /r&b|\brnb\b|\bsoul|motown|gospel|doo-wop|quiet storm|new jack swing|urban contemporary|rhythm and blues|blue-eyed|slow jam/),
  rule('Indie & Alternative', /indie|alternative|\balt\b|shoegaze|dream pop|post-?punk|post-?rock|math rock|britpop|madchester|new wave|darkwave|coldwave|\bgoth|slowcore|\btwee|noise pop|jangle|bedroom pop|neo-psychedel|art pop|chamber pop|baroque pop|freak folk|college rock|new romantic|noise rock|no wave/),
  rule('Punk', /punk|hardcore|\bemo|screamo|\boi\b|riot grrrl|crust|powerviolence/),
  rule('Reggae & Caribbean', /reggae|dancehall|\bska\b|rocksteady|\bdub\b|\bsoca|calypso|zouk|ragga|lovers rock|caribbean|jamaican|\bmento\b|\bkompa|\bkonpa|bouyon|steel ?pan|\bcompas\b/),
  rule('Jazz & Blues', /jazz|blues|\bswing\b|bebop|\bbop\b|big band|ragtime|dixieland|\bscat\b|adult standards|easy listening|\blounge|\bcrooner|exotica/),
  rule('Funk & Disco', /funk|disco|boogie|\bgo-go\b|hi-nrg/),
  rule('Folk & Country', /folk|country|americana|bluegrass|singer-songwriter|\broots\b|honky|outlaw|cowboy|western|nashville|red dirt|appalachian|old-time|celtic|\birish|\bscottish|acoustic|\btraditional|hillbilly|zydeco|cajun|sea shanty|neo mellow|\bskiffle/),
  rule('Classical & Soundtrack', /classical|orchestra|\bopera\b|baroque|romantic|soundtrack|\bscore\b|\bfilm\b|\bmovie|video game|\banime|musical|broadway|show tunes|composer|choral|chamber|string quartet|symphon|cinematic|\bost\b|\btv\b|medieval|renaissance|early music|gregorian|^(solo |jazz |classical )?piano$|impressionism|minimalism|\bvgm\b|hollywood|disney/),
  rule('Pop', /pop|\bidol|boy band|girl group|bubblegum|talent show|\bcontemporary\b|top 40|mainstream|\bviral\b|\bballad/),
  rule('Rock', /rock|grunge|glam|psychedelic|\bpsych\b|stoner|\bsurf\b|\bprog\b|progressive|mellow gold|permanent wave|beatlesque|heartland|\bmod\b|british invasion|merseybeat|jam ?band|oldies/),
  rule('World', /afro|african|highlife|\bindian|bollywood|\bdesi\b|filmi|carnatic|hindustani|qawwali|\barab|turkish|persian|israeli|klezmer|\bfado|polka|balkan|gnawa|kuduro|soukous|mbalax|\brai\b|taarab|hawaiian|polynesian|native american|tuvan|world|chanson|schlager|volksmusik|\benka\b|gamelan|\bthai\b|vietnamese|indonesian|malay|philippine|\bopm\b|chinese|cantonese|mandarin|japanese|korean|\bgreek|rebetiko|\blaiko|italian|french|german|dutch|swedish|norwegian|finnish|danish|polish|russian|ukrainian|hungarian|czech|romanian|bulgarian|serbian|croatian|manele|turbo-?folk|\bsega\b|nasheed|mizrahi|bhangra|punjabi|tamil|telugu|malayalam|kannada|bengali|marathi|gujarati|pakistani|sufi|ghazal|kirtan|bhajan|\balte\b|naija|\btrot\b/),
  rule('Electronic', /electr|\bedm\b|synth|ambient|\bidm\b|downtempo|chill|vaporwave|\bdance|eurodance|drone|glitch|lo-?fi|industrial|\bebm\b|chiptune|8-?bit|nightcore|sleep|meditation|nature sounds|soundscape|field recording|complextro|\bcyber|retrowave|outrun|\bwave$|\bbleep/),
];

const familyCache = new Map<string, string>();

/** Curated keyword mapping from a Spotify genre string to one of GENRE_FAMILIES. */
export function familyOf(genre: string): string {
  const g = genre.trim().toLowerCase();
  const hit = familyCache.get(g);
  if (hit) return hit;
  let fam: string = OVERRIDES[g] ?? '';
  if (!fam) {
    fam = 'Other';
    for (const [family, re] of RULES) {
      if (re.test(g)) {
        fam = family;
        break;
      }
    }
  }
  familyCache.set(g, fam);
  return fam;
}

/** Fill `genres` on tracks from a per-artist map (union over the track's artists, deduped, lowercase). */
export function attachGenres(tracks: Track[], raw: RawTrack[], byArtist: Map<string, string[]>): Track[] {
  const ids = new Map(raw.map((r) => [r.id, r.artistIds ?? []]));
  return tracks.map((t) => {
    const set = new Set<string>();
    for (const a of ids.get(t.id) ?? t.artistIds ?? []) for (const g of byArtist.get(a) ?? []) set.add(g.toLowerCase());
    return { ...t, genres: [...set] };
  });
}

/** One entry per distinct genre present on >=1 track; sorted by count desc, then name. */
export function genreIndex(tracks: Track[]): GenreStat[] {
  const counts = new Map<string, number>();
  for (const t of tracks) for (const g of new Set(t.genres)) counts.set(g, (counts.get(g) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, family: familyOf(name), count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export const EMPTY_GENRE_FILTER: GenreFilter = { keep: [], drop: [], mode: 'any' };

export const isGenreFilterActive = (f: GenreFilter): boolean => f.keep.length > 0 || f.drop.length > 0;

/** keep empty OR (any: >=1 keep genre; all: every keep genre), AND none of the drop genres. */
export function passesGenre(t: Track, f: GenreFilter): boolean {
  const has = (g: string) => t.genres.includes(g);
  if (f.drop.some(has)) return false;
  if (!f.keep.length) return true;
  return f.mode === 'all' ? f.keep.every(has) : f.keep.some(has);
}
