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
} as const;
export type IconName = keyof typeof ICON;

/** 실 아이콘. 흰 실은 그림이 없어서 화면에서 흰 공으로 그린다(src/ui/bits 의 YarnIcon). */
export const YARN_ICON: Partial<Record<YarnColor, ImageSourcePropType>> = {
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
export const UI = { showcase: img(bgShowcase), shop: img(bgShop), soft: img(bgSoft), ribbon: img(kitRibbon) } as const;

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
