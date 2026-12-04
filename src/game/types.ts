export type LatLng = { lat: number; lng: number };
export type Rand = () => number;

export type YarnColor = 'blue' | 'green' | 'pink' | 'orange' | 'gold' | 'silver' | 'white';
export type Yarn = Record<YarnColor, number>;

export type PetType = 'shiba' | 'otter' | 'squirrel' | 'tiger' | 'dragon' | 'haechi';
export type Pet = { type: PetType; lv: number };

/** 건강 앱·GPX 등 어떤 출처든 이 모양으로 바꿔서 게임에 넣는다. */
export type Workout = {
  id: string;
  kind: 'run' | 'other';
  indoor: boolean;
  label: string;
  distanceKm: number;
  durationMin: number;
  route?: LatLng[];
  /** 건강 앱에 있으면 채워지는 값들. 인증 카드에만 쓴다(게임 규칙은 보지 않는다). */
  kcal?: number;
  avgHr?: number;
  /** 분당 걸음 수 */
  cadence?: number;
  /** 오른 높이(m) */
  climbM?: number;
  /** 시작 시각: 자정부터 몇 분 */
  startMin?: number;
};
/** outdoor: 경로 있는 야외 러닝 / indoor: 트레드밀·경로 없는 러닝 / other: 그 밖의 운동 */
export type Tier = 'outdoor' | 'indoor' | 'other';

export type YarnSpawn = { id: string; pos: LatLng; color: YarnColor };
/** 몬스터 종류. 히든 몬스터는 따로 thief. */
export type MonsterKind = 'larva' | 'slime' | 'mushroom' | 'trash' | 'thief';
export type Monster = {
  id: string;
  kind?: MonsterKind;
  name: string;
  pos: LatLng;
  hp: number;
  maxHp: number;
  hidden: boolean;
  daysLeft: number;
  /** 히든 몬스터의 '낌새' 중심. 실제 위치에서 일부러 어긋나 있다. */
  hint?: LatLng;
  /** 산책 중에 가까이 가서 정확한 위치를 알아냈는가 */
  revealed?: boolean;
};
export type DayWorld = { day: number; rain: boolean; yarns: YarnSpawn[]; bug: Monster };

export type BattleStep =
  | { t: 'hit'; n: number; dmg: number; hp: number }
  | { t: 'block' }
  | { t: 'hurt'; hearts: number };
export type BattleResult = {
  monster: Monster;
  win: boolean;
  steps: BattleStep[];
  hpLeft: number;
  dmg: number;
  hits: number;
  reason: string;
};

export type Member = { name: string; km: number; minutes: number; workouts: number; areas: string[] };
export type ThemeId = 'dist' | 'part' | 'explore' | 'time';
export type Week = {
  n: number;
  theme: ThemeId;
  oppName: string;
  oppRate: number;
  ours: Member[];
  opp: Member[];
  questDone: boolean;
};

export type GameState = {
  day: number;
  avatar: { level: number; xp: number; km: number; streak: number };
  yarn: Yarn;
  pets: Pet[];
  /** 데려가는 펫의 인덱스. 없으면 -1 */
  active: number;
  keyrings: string[];
  wins: number;
  losses: number;
  history: string[];
  /** 지금까지 뜬 길. 지도에 옅게 남는다. */
  knitRoutes: LatLng[][];
  knitted: Record<string, number>;
  hidden: Monster | null;
  /** 운동할 때마다 쌓이는 타수. 걷다가 몬스터를 만나면 여기서 꺼내 쓴다. */
  storedHits: number;
  /** 흰 실이 되기 전까지 모인 실밥 수 */
  lint: number;
  /** routes: 오늘 뜬 길의 수. knitRoutes의 마지막 N개가 오늘 것이다. */
  today: { collected: string[]; imported: string[]; bugDone: boolean; didWorkout: boolean; routes: number; walkPicks: number; liveFought: string[]; lint: number; boxOpened: boolean; shelters: string[] };
  /** 내 방: 가진 가구와 자리마다 놓은 가구 */
  room: { owned: string[]; placed: Partial<Record<string, string>> };
  shoes: { owned: string[]; wearing: string | null };
  /** 뽑기권과 뽑기 기록(freeDay: 무료 뽑기를 쓴 날, sinceLegend: 전설 없이 뽑은 횟수) */
  tickets: number;
  gacha: { freeDay: number; sinceLegend: number };
  /** 브랜드 제안 때 쓸 숫자 */
  stats: { cards: number };
  /** 미니게임 입장에 쓰는 번개. 운동 기록을 반영하면 생긴다. */
  energy: number;
  /** 미니게임 진행: 다음에 도전할 스테이지 */
  mini: { stage: number; best?: number };
  /** 도감: 한 번이라도 얻은 실 색, 잡은 몬스터 수 */
  dex: { yarn: YarnColor[]; bug: number; hidden: number; kinds?: MonsterKind[] };
  quests: { walkDone: boolean; pin: string | null; pinDone: boolean; cheered: boolean; cheersReceived: number };
  week: Week;
  feed: string;
};

export type LiveMode = 'walk' | 'run' | 'paused';
export type LiveEvent =
  | { t: 'yarn'; color: YarnColor; n: number }
  | { t: 'battle'; result: BattleResult }
  | { t: 'reveal' }
  | { t: 'lint'; n: number; white: number }
  | { t: 'shelter'; id: string; name: string };

export type RunReport = {
  workout: Workout;
  tier: Tier;
  yarn: Partial<Yarn>;
  pinBonus: YarnColor | null;
  battles: BattleResult[];
  support: { dmg: number; killed: boolean } | null;
  xp: number;
  levelUps: number;
  level: number;
  streak: number;
  hits: number;
  questGold: boolean;
  /** 경로에서 들른 쉼터 수 */
  shelters: number;
};
