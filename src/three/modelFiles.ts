/**
 * 앱에 묶는 3D 모델 파일. 아이폰은 Metro 가 에셋 번호로, 웹 미리보기는 esbuild 가 파일 주소로 바꾼다.
 * 새 모델은 scripts/assets/meshy.mjs (또는 prepare-avatar.mjs) 로 만들어 assets/models 에 넣고 여기에 한 줄 더한다.
 */
import type { AvatarSkin } from '../assets-spec/spec';
import type { PetType, ShelterKind } from '../game';
import avatarBase from '../../assets/models/avatar_base_v1.glb';
import avatarCat from '../../assets/models/avatar_cat_v1.glb';
import avatarLion from '../../assets/models/avatar_lion_v1.glb';
import avatarPanda from '../../assets/models/avatar_panda_v1.glb';
import avatarRabbit from '../../assets/models/avatar_rabbit_v1.glb';
import avatarRetriever from '../../assets/models/avatar_retriever_v1.glb';
import avatarShiba from '../../assets/models/avatar_shiba_v1.glb';
import monsterLarva from '../../assets/models/monster_larva_v1.glb';
import monsterThief from '../../assets/models/monster_thief_v1.glb';
import petDragon from '../../assets/models/pet_dragon_v1.glb';
import petHaechi from '../../assets/models/pet_haechi_v1.glb';
import petOtter from '../../assets/models/pet_otter_v1.glb';
import petShiba from '../../assets/models/pet_shiba_v1.glb';
import petSquirrel from '../../assets/models/pet_squirrel_v1.glb';
import petTiger from '../../assets/models/pet_tiger_v1.glb';
import propBuilding from '../../assets/models/prop_building_v1.glb';
import propShop from '../../assets/models/prop_shop_v1.glb';
import propYarn from '../../assets/models/prop_yarn_v1.glb';
import propBench from '../../assets/models/prop_bench_v1.glb';
import propBridge from '../../assets/models/prop_bridge_v1.glb';
import propBusStop from '../../assets/models/prop_bus_stop_v1.glb';
import propFountain from '../../assets/models/prop_fountain_v1.glb';
import propStore from '../../assets/models/prop_store_v1.glb';
import propTreePine from '../../assets/models/prop_tree_pine_v1.glb';
import propTreeRound from '../../assets/models/prop_tree_round_v1.glb';

export type ModelFile = number | string;

/** 리깅·동작이 들어간 아바타 (키 1.8m 로 맞춰 쓴다) */
export const AVATAR_FILES: Record<AvatarSkin, ModelFile> = {
  base: avatarBase,
  shiba: avatarShiba,
  cat: avatarCat,
  rabbit: avatarRabbit,
  lion: avatarLion,
  retriever: avatarRetriever,
  panda: avatarPanda,
};

/** 펫·몬스터·소품은 뼈 없는 정지 모델이다. 움직임은 코드로 준다. */
export const PET_FILES: Record<PetType, ModelFile> = {
  shiba: petShiba,
  squirrel: petSquirrel,
  otter: petOtter,
  tiger: petTiger,
  dragon: petDragon,
  haechi: petHaechi,
};
export const MONSTER_FILES = { bug: monsterLarva, hidden: monsterThief } as const;
export const PROP_FILES = { yarn: propYarn, shop: propShop, building: propBuilding, bridge: propBridge, treeRound: propTreeRound, treePine: propTreePine } as const;

/** 쉼터 종류별 모델 (src/game/shelters.ts 의 ShelterKind) */
export const SHELTER_FILES: Record<ShelterKind, ModelFile> = { bus_stop: propBusStop, store: propStore, bench: propBench, fountain: propFountain };
