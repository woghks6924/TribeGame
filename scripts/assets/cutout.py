"""
아이콘 원본의 배경을 AI 로 지운다(흰 배경 위 흰 물건도 남는다). 결과는 assets/raw/.cut/ 에 투명 PNG 로.
icons.mjs 는 여기에 파일이 있으면 그것을 쓰고, 없으면 색으로 지우는 방식으로 돌아간다.
사용: pip install "rembg[cpu]" 후  python scripts/assets/cutout.py   (처음 한 번 모델 180MB 를 받는다)
"""
import json
import os
import sys

from PIL import Image
from rembg import new_session, remove

RAW = 'assets/raw'
manifest = json.load(open('assets/raw-manifest.json', encoding='utf-8'))
only = set(sys.argv[1:])
session = new_session('isnet-general-use')
n = 0
for item in manifest['items']:
    # 아이콘, 방 가구·배경, 인증 카드용 캐릭터 전신
    if item['kind'] not in ('icon', 'furniture', 'room', 'character', 'portrait') or (only and item['id'] not in only):
        continue
    src = os.path.join(RAW, item['file'])
    out = os.path.join(RAW, '.cut', item['file'])
    if not os.path.exists(src) or (os.path.exists(out) and not only):
        continue
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im = Image.open(src).convert('RGB')
    if item.get('watermark'):
        # 오른쪽 아래 힉스필드 글자를 귀퉁이 색으로 덮는다
        w, h = im.size
        im.paste(im.getpixel((4, 4)), (int(w * 0.64), int(h * 0.92), w, h))
    im.thumbnail((1280, 1280))
    cut = remove(im, session=session)
    # 희미한 그림자 찌꺼기는 버린다
    a = cut.getchannel('A').point(lambda v: 0 if v < 24 else v)
    cut.putalpha(a)
    cut.save(out)
    n += 1
    print(item['id'])
print(f'{n}개 → {RAW}/.cut/')
