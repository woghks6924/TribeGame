import type { PetType, ThemeId, Yarn, YarnColor } from './types';

/**
 * 밸런스 수치는 전부 여기에 모은다. 화면 코드에 숫자를 직접 쓰지 않는다.
 * 지금 값은 그레이박스용 초안이다.
 */
export const CONFIG = {
  pickupRadiusM: 80,
  encounterExtraM: 30,
  pinRadiusM: 150,
  /** tileSpacingM·tileChance: 구운 지형이 있는 곳에서 길을 따라 실을 놓는 간격과 확률 */
  spawn: { tileSpacingM: 220, tileChance: 0.55, spacingM: 350, chance: 0.55, jitterM: 70, goldChance: 0.06, randomCount: 20, rainChance: 0.25, silverCount: 6 },
  xp: { perKm: 10, perTenMinOther: 4, bug: 5, hidden: 30, needPerLevel: 50 },
  battle: { hearts: 3, counterEvery: 2, maxBlocks: 3, streakPerBlock: 2, bugHp: 4, hiddenBaseHp: 12, hiddenHpPerLevel: 2, hiddenDays: 3, hiddenChance: 0.4 },
  white: { kmPerYarn: 2, minPerYarnOther: 30, exchangeRate: 2 },
  pet: { maxLevel: 3, levelCost: 4 },
  /** boxNeed: 매일 퀘스트 3개 중 이만큼 하면 오늘의 상자가 열린다. boxGoldChance: 상자에서 금실이 나올 확률 */
  quest: { walkSteps: 3000, crewKm: 80, boxNeed: 2, boxGoldChance: 0.1 },
  crew: { size: 5, mateRate: 0.5, seasonPetWins: 2 },
  /**
   * 미니게임. 번개(energy)는 달려야 생긴다: 러닝 1km 에 1개, 다른 운동은 한 번에 1개.
   * 보상은 실밥과 흰 실뿐이다(금실·경험치는 달리기에서만).
   */
  mini: { startEnergy: 3, energyPerKm: 1, energyOther: 1, energyCap: 10, baseCount: 2, rows: 6, extraRowsMax: 4, bossRatio: 0.5, bossRatioStep: 0.02, bossRatioMax: 0.85, bigBossEvery: 5, winLint: 3, bigBossWhite: 2 },
  /**
   * 무한 달리기(펭귄 게임식). 점수 = 달린 거리(m) + 주운 실뭉치 × yarnScore.
   * 보상: 점수 lintPer 마다 실밥 1개(최대 lintCap), 최고 기록을 넘기면 흰 실 1개.
   * 부스터(별): trail 줄 끝에 boostChance 로 놓인다. 먹으면 boostSec 동안 무적 + 옆 줄 실뭉치까지 끌어온다.
   * 점프: jumpSec 동안 jumpM 까지 뜬다. clearM 보다 높이 있으면 좀벌레를 넘는다. 금 실뭉치는 goldWorth 개로 친다.
   */
  endless: { boostChance: 0.12, boostSec: 5, jumpSec: 0.62, jumpM: 1.7, clearM: 0.95, goldChance: 0.06, goldWorth: 5, trailChance: 0.55, speed: 9, speedUpPer10s: 1.2, maxSpeed: 22, yarnScore: 10, lintPer: 150, lintCap: 6, firstGapM: 18, gapM: 9, minGapM: 4.5 },
  /**
   * 쉼터: cellM 격자마다 chance 확률로 하나. radiusM 안에 들어가면 들를 수 있고, 같은 쉼터는 하루 한 번.
   * 보상: 실밥 lint 개, yarnChance 로 그곳 색 실 1개. 하루 dailyCap 곳까지.
   */
  shelter: { cellM: 350, chance: 0.55, radiusM: 45, lint: 2, yarnChance: 0.3, dailyCap: 10 },
  /** 장소별 몬스터. 그날 몬스터가 나타난 곳의 색(zoneOf)으로 종류가 정해진다. 3D 에서는 색을 입혀 구분한다. */
  monsters: {
    larva: { name: '좀벌레', where: '공원·호수', tint: '#FFFFFF' },
    slime: { name: '물방울 슬라임', where: '한강', tint: '#8FC8F0' },
    mushroom: { name: '버섯돌이', where: '남산·숲', tint: '#B5D99A' },
    trash: { name: '쓰레기통 몬스터', where: '도심', tint: '#B7C3D6' },
  },
  /** 실시간 탐험. 걷는 속도는 탭, 달리는 속도는 자동, 그보다 빠르면 멈춤 */
  live: { tapRadiusM: 50, revealRadiusM: 150, walkCap: 5, runMinKmh: 6, maxKmh: 20, storedHitsCap: 20 },
  /** 실밥: 탐험 중 발밑에 촘촘히 깔리는 작은 보상. 지나가면 저절로 붙고, 모이면 흰 실이 된다. */
  lint: { cellM: 50, chance: 0.45, radiusM: 25, perWhite: 5, dailyCap: 60 },
} as const;

export const YARN: Record<YarnColor, { name: string; where: string; hex: string }> = {
  blue: { name: '파란 실', where: '한강', hex: '#3B82C4' },
  green: { name: '초록 실', where: '남산', hex: '#4C9A5F' },
  pink: { name: '분홍 실', where: '공원·호수', hex: '#D5709B' },
  orange: { name: '주황 실', where: '도심', hex: '#DE7F3A' },
  gold: { name: '금실', where: '드물게', hex: '#C99A1C' },
  silver: { name: '은실', where: '비 오는 날', hex: '#8FA3B5' },
  white: { name: '흰 실', where: '실내 운동·퀘스트', hex: '#FFFFFF' },
};
export const YARN_KEYS = Object.keys(YARN) as YarnColor[];
export const emptyYarn = (): Yarn => ({ blue: 0, green: 0, pink: 0, orange: 0, gold: 0, silver: 0, white: 0 });

export const PETS: Record<PetType, { name: string; cost: Partial<Yarn> | null; main: YarnColor; ability: string }> = {
  shiba: { name: '시바', cost: { orange: 3, pink: 2 }, main: 'orange', ability: '실 줍는 범위가 넓어집니다' },
  otter: { name: '수달', cost: { blue: 5 }, main: 'blue', ability: '파란 실을 두 배로 줍습니다' },
  squirrel: { name: '다람쥐', cost: { green: 5 }, main: 'green', ability: '초록 실을 두 배로 줍습니다' },
  tiger: { name: '호랑이', cost: { green: 4, gold: 1 }, main: 'green', ability: '한 타 피해 +1' },
  dragon: { name: '용', cost: { silver: 2, gold: 2 }, main: 'silver', ability: '히든 몬스터 위치가 보입니다. 한 타 피해 +2' },
  haechi: { name: '해치', cost: null, main: 'gold', ability: '시즌 한정. 범위가 조금 넓어지고 한 타 피해 +1' },
};
export const PET_TYPES = Object.keys(PETS) as PetType[];

/** 펫 등급. 능력에는 영향이 없고 얻기 어려운 정도를 보여준다(카드 테두리, 도감). */
export type Rarity = 'common' | 'rare' | 'epic' | 'legend' | 'limited';
export const PET_RARITY: Record<PetType, Rarity> = { shiba: 'common', otter: 'rare', squirrel: 'rare', tiger: 'epic', dragon: 'legend', haechi: 'limited' };
export const RARITY: Record<Rarity, { name: string; hex: string }> = {
  common: { name: '일반', hex: '#8E9AAB' },
  rare: { name: '희귀', hex: '#3E9B6B' },
  epic: { name: '영웅', hex: '#8A5BD6' },
  legend: { name: '전설', hex: '#E0A21B' },
  limited: { name: '한정', hex: '#E0607E' },
};

/**
 * 내 방. 가구와 신발은 능력이 없고 모으고 보여주는 물건이다(docs/DESIGN_ROOM_CARD.md).
 * slot: 놓이는 자리 종류. wall 은 벽 두 자리(wall, wall2)에 놓을 수 있다.
 */
export type FurnitureSlot = 'bed' | 'desk' | 'rug' | 'light' | 'plant' | 'wall';
export type RoomSpot = 'bed' | 'desk' | 'rug' | 'light' | 'plant' | 'wall' | 'wall2';
export const ROOM_SPOTS: { spot: RoomSpot; slot: FurnitureSlot; name: string }[] = [
  { spot: 'bed', slot: 'bed', name: '침대 자리' },
  { spot: 'desk', slot: 'desk', name: '책상 자리' },
  { spot: 'rug', slot: 'rug', name: '러그 자리' },
  { spot: 'light', slot: 'light', name: '조명 자리' },
  { spot: 'plant', slot: 'plant', name: '식물 자리' },
  { spot: 'wall', slot: 'wall', name: '벽 1' },
  { spot: 'wall2', slot: 'wall', name: '벽 2' },
];
export const FURNITURE = {
  bed_basic: { name: '기본 침대', slot: 'bed', rarity: 'common' },
  bed_sofa: { name: '2인 소파', slot: 'bed', rarity: 'rare' },
  bed_beanbag: { name: '빈백', slot: 'bed', rarity: 'rare' },
  bed_hammock: { name: '해먹', slot: 'bed', rarity: 'epic' },
  bed_bunk: { name: '이층 침대', slot: 'bed', rarity: 'legend' },
  desk_basic: { name: '책상', slot: 'desk', rarity: 'common' },
  desk_vanity: { name: '화장대', slot: 'desk', rarity: 'rare' },
  desk_console: { name: '게임기 선반', slot: 'desk', rarity: 'epic' },
  desk_knit: { name: '뜨개 탁자', slot: 'desk', rarity: 'epic' },
  rug_yoga: { name: '요가 매트', slot: 'rug', rarity: 'common' },
  rug_track: { name: '트랙 러그', slot: 'rug', rarity: 'rare' },
  light_stand: { name: '스탠드', slot: 'light', rarity: 'common' },
  light_neon: { name: '번개 네온', slot: 'light', rarity: 'epic' },
  plant_cactus: { name: '선인장', slot: 'plant', rarity: 'common' },
  wall_window: { name: '파란 창문', slot: 'wall', rarity: 'rare' },
  wall_medals: { name: '메달 걸이', slot: 'wall', rarity: 'epic' },
} as const satisfies Record<string, { name: string; slot: FurnitureSlot; rarity: Rarity }>;
export type FurnitureId = keyof typeof FURNITURE;
export const SHOES = {
  shoe_cream: { name: '크림 러닝화', rarity: 'common' },
  shoe_green: { name: '세이지 러닝화', rarity: 'common' },
  shoe_black: { name: '차콜 러닝화', rarity: 'common' },
  shoe_pink: { name: '핑크 러닝화', rarity: 'rare' },
  shoe_gold: { name: '골드 러닝화', rarity: 'legend' },
} as const satisfies Record<string, { name: string; rarity: Rarity; sponsor?: string }>;
export type ShoeId = keyof typeof SHOES;
/**
 * 매일 뽑기. 하루 한 번 무료, 그 밖에는 뽑기권. 확률은 화면에 그대로 보여준다.
 * pity: 이만큼 뽑는 동안 전설이 안 나왔으면 다음은 전설. dupLint: 이미 가진 것이 나오면 받는 실밥.
 */
export const GACHA = {
  rates: { common: 0.6, rare: 0.28, epic: 0.1, legend: 0.02 },
  pity: 50,
  dupLint: { common: 2, rare: 5, epic: 10, legend: 20 },
  tickets: { boxThreeStars: 1, endlessRecord: 1, weeklyWin: 3 },
} as const;

export const THEMES: Record<ThemeId, { name: string; desc: string; unit: string; keyring: string }> = {
  dist: { name: '인당 평균 거리', desc: '러닝 거리 합계를 인원수로 나눕니다. 트레드밀도 인정합니다.', unit: 'km', keyring: '거리 키링' },
  part: { name: '참여율', desc: '어떤 운동이든 한 번 할 때마다 1회입니다.', unit: '회', keyring: '개근 키링' },
  explore: { name: '코스 개척', desc: '크루원마다 서로 다른 야외 코스를 몇 곳 떴는지 더합니다.', unit: '곳', keyring: '개척 키링' },
  time: { name: '인당 운동 시간', desc: '모든 운동 시간을 더해 인원수로 나눕니다. 러닝을 쉬는 사람도 힘이 됩니다.', unit: '분', keyring: '시간 키링' },
};
export const THEME_ORDER: ThemeId[] = ['dist', 'part', 'explore', 'time'];
export const OPP_NAMES = ['새벽한강단', '남산오르막', '잠실페이서즈', '성수러너스', '망원새벽반'];
export const MATE_NAMES = ['지호', '서연', '민재', '하린'];
