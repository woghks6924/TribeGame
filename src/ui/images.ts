import type { ImageSourcePropType } from 'react-native';
import type { AvatarSkin } from '../assets-spec/spec';
import type { PetType } from '../game';
import charBase from '../../assets/portraits/char_base.jpg';
import charCat from '../../assets/portraits/char_cat.jpg';
import charLion from '../../assets/portraits/char_lion.jpg';
import charPanda from '../../assets/portraits/char_panda.jpg';
import charRabbit from '../../assets/portraits/char_rabbit.jpg';
import charRetriever from '../../assets/portraits/char_retriever.jpg';
import charShiba from '../../assets/portraits/char_shiba.jpg';
import petDragon from '../../assets/portraits/pet_dragon.jpg';
import petHaechi from '../../assets/portraits/pet_haechi.jpg';
import petOtter from '../../assets/portraits/pet_otter.jpg';
import petShiba from '../../assets/portraits/pet_shiba.jpg';
import petSquirrel from '../../assets/portraits/pet_squirrel.jpg';
import petTiger from '../../assets/portraits/pet_tiger.jpg';

/** 묶인 그림을 Image 가 받는 모양으로. 앱은 에셋 번호, 웹 미리보기는 주소 문자열이다. */
export const img = (src: number | string): ImageSourcePropType => (typeof src === 'string' ? { uri: src } : src);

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
