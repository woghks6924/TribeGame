import type { ImageSourcePropType } from 'react-native';
import type { AvatarSkin } from '../assets-spec/spec';
import type { PetType, ThemeId, YarnColor } from '../game';
import iClap from '../../assets/icons/clap.png';
import iFlag from '../../assets/icons/crew_flag.png';
import iFigure from '../../assets/icons/figure.png';
import iFist from '../../assets/icons/fist.png';
import iGift from '../../assets/icons/gift.png';
import iKeyDist from '../../assets/icons/keyring_dist.png';
import iKeyExplore from '../../assets/icons/keyring_explore.png';
import iKeyPart from '../../assets/icons/keyring_part.png';
import iKeyTime from '../../assets/icons/keyring_time.png';
import iKnit from '../../assets/icons/knit.png';
import iLint from '../../assets/icons/lint.png';
import iMap from '../../assets/icons/map.png';
import iPaw from '../../assets/icons/paw.png';
import iShop from '../../assets/icons/shop_bag.png';
import iTrophy from '../../assets/icons/trophy.png';
import iBolt from '../../assets/icons/bolt.png';
import iChest from '../../assets/icons/chest.png';
import iChestOpen from '../../assets/icons/chest_open.png';
import iGear from '../../assets/icons/gear.png';
import iHeart from '../../assets/icons/heart.png';
import iLock from '../../assets/icons/lock.png';
import iStar from '../../assets/icons/star.png';
import iSteps from '../../assets/icons/steps.png';
import eBackpack from '../../assets/icons/eq_backpack.png';
import eHeadband from '../../assets/icons/eq_headband.png';
import eHoodie from '../../assets/icons/eq_hoodie.png';
import eShoes from '../../assets/icons/eq_shoes.png';
import yWhite from '../../assets/icons/yarn_white.png';
import bgArena from '../../assets/ui/bg_arena.jpg';
import bgClub from '../../assets/ui/bg_club.jpg';
import yBlue from '../../assets/icons/yarn_blue.png';
import yGold from '../../assets/icons/yarn_gold.png';
import yGreen from '../../assets/icons/yarn_green.png';
import yOrange from '../../assets/icons/yarn_orange.png';
import yPink from '../../assets/icons/yarn_pink.png';
import ySilver from '../../assets/icons/yarn_silver.png';
import charBase from '../../assets/portraits/char_base.jpg';
import charCat from '../../assets/portraits/char_cat.jpg';
import charLion from '../../assets/portraits/char_lion.jpg';
import charPanda from '../../assets/portraits/char_panda.jpg';
import charRabbit from '../../assets/portraits/char_rabbit.jpg';
import charRetriever from '../../assets/portraits/char_retriever.jpg';
import charShiba from '../../assets/portraits/char_shiba.jpg';
import monLarva from '../../assets/portraits/monster_larva.jpg';
import monThief from '../../assets/portraits/monster_thief.jpg';
import petDragon from '../../assets/portraits/pet_dragon.jpg';
import petHaechi from '../../assets/portraits/pet_haechi.jpg';
import petOtter from '../../assets/portraits/pet_otter.jpg';
import petShiba from '../../assets/portraits/pet_shiba.jpg';
import petSquirrel from '../../assets/portraits/pet_squirrel.jpg';
import petTiger from '../../assets/portraits/pet_tiger.jpg';
import bgShop from '../../assets/ui/bg_shop.jpg';
import bgShowcase from '../../assets/ui/bg_showcase.jpg';
import bgSoft from '../../assets/ui/bg_soft.jpg';
import kitRibbon from '../../assets/ui/kit/6.png';

import r_bed_basic from '../../assets/room/bed_basic.png';
import r_bed_beanbag from '../../assets/room/bed_beanbag.png';
import r_bed_bunk from '../../assets/room/bed_bunk.png';
import r_bed_hammock from '../../assets/room/bed_hammock.png';
import r_bed_sofa from '../../assets/room/bed_sofa.png';
import r_desk_basic from '../../assets/room/desk_basic.png';
import r_desk_console from '../../assets/room/desk_console.png';
import r_desk_knit from '../../assets/room/desk_knit.png';
import r_desk_vanity from '../../assets/room/desk_vanity.png';
import r_light_neon from '../../assets/room/light_neon.png';
import r_light_stand from '../../assets/room/light_stand.png';
import r_plant_cactus from '../../assets/room/plant_cactus.png';
import r_room from '../../assets/room/room.png';
import r_room_shoerack from '../../assets/room/room_shoerack.png';
import r_room_trophy from '../../assets/room/room_trophy.png';
import r_rug_track from '../../assets/room/rug_track.png';
import r_rug_yoga from '../../assets/room/rug_yoga.png';
import r_shoe_black from '../../assets/room/shoe_black.png';
import r_shoe_gold from '../../assets/room/shoe_gold.png';
import r_shoe_green from '../../assets/room/shoe_green.png';
import r_shoe_pink from '../../assets/room/shoe_pink.png';
import r_wall_medals from '../../assets/room/wall_medals.png';
import r_wall_window from '../../assets/room/wall_window.png';
import c_char_base from '../../assets/cards/char_base.png';
import c_char_cat from '../../assets/cards/char_cat.png';
import c_char_lion from '../../assets/cards/char_lion.png';
import c_char_panda from '../../assets/cards/char_panda.png';
import c_char_rabbit from '../../assets/cards/char_rabbit.png';
import c_char_retriever from '../../assets/cards/char_retriever.png';
import c_char_shiba from '../../assets/cards/char_shiba.png';

/** 묶인 그림을 Image 가 받는 모양으로. 앱은 에셋 번호, 웹 미리보기는 주소 문자열이다. */
export const img = (src: number | string): ImageSourcePropType => (typeof src === 'string' ? { uri: src } : src);

/** 아이콘 (assets/icons, 256 투명 PNG) */
export const ICON = {
  clap: img(iClap),
  flag: img(iFlag),
  figure: img(iFigure),
  fist: img(iFist),
  gift: img(iGift),
  knit: img(iKnit),
  lint: img(iLint),
  map: img(iMap),
  paw: img(iPaw),
  shop: img(iShop),
  trophy: img(iTrophy),
  bolt: img(iBolt),
  chest: img(iChest),
  chestOpen: img(iChestOpen),
  gear: img(iGear),
  heart: img(iHeart),
  lock: img(iLock),
  star: img(iStar),
  steps: img(iSteps),
} as const;

/** 장비 그림. 지금은 크루 후드만 실제로 가진다. 나머지는 곧 추가될 칸으로 보여준다. */
export const EQUIP_ICON = { hoodie: img(eHoodie), shoes: img(eShoes), headband: img(eHeadband), backpack: img(eBackpack) } as const;
export type IconName = keyof typeof ICON;

/** 실 아이콘 */
export const YARN_ICON: Record<YarnColor, ImageSourcePropType> = {
  white: img(yWhite),
  blue: img(yBlue),
  green: img(yGreen),
  pink: img(yPink),
  orange: img(yOrange),
  gold: img(yGold),
  silver: img(ySilver),
};

export const KEYRING_ICON: Record<ThemeId, ImageSourcePropType> = {
  dist: img(iKeyDist),
  part: img(iKeyPart),
  explore: img(iKeyExplore),
  time: img(iKeyTime),
};

/** 배경과 부품 (assets/ui) */
export const UI = { showcase: img(bgShowcase), shop: img(bgShop), soft: img(bgSoft), arena: img(bgArena), club: img(bgClub), ribbon: img(kitRibbon) } as const;

/** 캐릭터 고르기용 상반신 초상화 (scripts/assets/icons.mjs 가 만든다) */
export const CHAR_PORTRAIT: Record<AvatarSkin, ImageSourcePropType> = {
  base: img(charBase),
  shiba: img(charShiba),
  cat: img(charCat),
  rabbit: img(charRabbit),
  lion: img(charLion),
  retriever: img(charRetriever),
  panda: img(charPanda),
};

/** 펫 카드용 전신 초상화 */
export const PET_PORTRAIT: Record<PetType, ImageSourcePropType> = {
  shiba: img(petShiba),
  squirrel: img(petSquirrel),
  otter: img(petOtter),
  tiger: img(petTiger),
  dragon: img(petDragon),
  haechi: img(petHaechi),
};

export const MONSTER_PORTRAIT = { bug: img(monLarva), hidden: img(monThief) } as const;

/** 내 방 그림: 방(room), 가구·신발(id 그대로), 신발장·선반 (assets/room) */
export const ROOM_IMG: Record<string, ImageSourcePropType> = {
  bed_basic: img(r_bed_basic),
  bed_beanbag: img(r_bed_beanbag),
  bed_bunk: img(r_bed_bunk),
  bed_hammock: img(r_bed_hammock),
  bed_sofa: img(r_bed_sofa),
  desk_basic: img(r_desk_basic),
  desk_console: img(r_desk_console),
  desk_knit: img(r_desk_knit),
  desk_vanity: img(r_desk_vanity),
  light_neon: img(r_light_neon),
  light_stand: img(r_light_stand),
  plant_cactus: img(r_plant_cactus),
  room: img(r_room),
  room_shoerack: img(r_room_shoerack),
  room_trophy: img(r_room_trophy),
  rug_track: img(r_rug_track),
  rug_yoga: img(r_rug_yoga),
  shoe_black: img(r_shoe_black),
  shoe_gold: img(r_shoe_gold),
  shoe_green: img(r_shoe_green),
  shoe_pink: img(r_shoe_pink),
  wall_medals: img(r_wall_medals),
  wall_window: img(r_wall_window),
  shoe_cream: EQUIP_ICON.shoes,
};

/** 인증 카드용 캐릭터 전신 그림 (assets/cards) */
export const CHAR_FULL: Record<AvatarSkin, ImageSourcePropType> = {
  base: img(c_char_base),
  cat: img(c_char_cat),
  lion: img(c_char_lion),
  panda: img(c_char_panda),
  rabbit: img(c_char_rabbit),
  retriever: img(c_char_retriever),
  shiba: img(c_char_shiba),
};
