# 힉스필드 프롬프트: 내 방 가구와 신발

설계는 `docs/DESIGN_ROOM_CARD.md`. 아래를 하나씩 통째로 복사해 쓴다.

- 매번 기존 이미지(실 뭉치 아이콘이나 시바 펫)를 **참조 이미지로 첨부**한다. 화풍이 맞는다.
- 비율: 가구·신발 1:1, 방 배경 9:16.
- 저장할 때 파일 이름을 굵은 글씨의 이름으로 바꾸면 정리가 쉽다(예: `bed_basic.png`). `assets\raw\room\` 폴더에 넣는다.
- 얼굴이나 사람이 붙어 나오면 그 장만 다시 뽑는다.

## 0. 방 배경 (9:16, 가장 먼저)

**bg_room**
```
An empty cozy one-room studio apartment interior, matte vinyl diorama style matching the reference image, seen from the front-left at a three-quarter angle slightly from above, two walls and a wooden floor visible, cream walls, cobalt blue baseboard, one window on the left wall, completely empty with no furniture, no characters, no people, no text, no logos, soft even lighting.
```

## 1. 침대 자리

**bed_basic**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a small single bed with a cream blanket and a cobalt blue pillow. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**bed_sofa**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a small two-seat sofa, cobalt blue with cream cushions. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**bed_beanbag**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a large round beanbag chair, soft pink. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**bed_hammock**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: an indoor hammock on a small wooden stand, cream fabric. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**bed_bunk**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a small bunk bed with a ladder, cream and sage green. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

## 2. 책상 자리

**desk_basic**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a small wooden desk with a chair, cream and cobalt blue. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**desk_shelf**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a tall bookshelf filled with a few books and yarn balls, cream wood. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**desk_vanity**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a small vanity table with a round mirror, soft pink. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**desk_console**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a small TV stand with a retro game console, cream and cobalt blue. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**desk_knit**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a knitting table with a yarn basket and knitting needles, cream wood. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

## 3. 러그 자리

**rug_round**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a round fluffy rug lying flat, cobalt blue with a cream border. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**rug_yoga**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a yoga mat rolled out flat, sage green. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**rug_track**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: an oval rug that looks like a running track, terracotta orange with white lane lines. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**rug_paw**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a rug shaped like a paw print lying flat, cream and soft pink. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

## 4. 벽 장식

**wall_clock**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a round wall clock, cream face with a cobalt blue rim. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**wall_medals**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a wall medal hanger with three medals hanging, gold and cobalt blue ribbons. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**wall_poster**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a framed poster of a simple mountain and sun, flat colors, cream frame. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**wall_window**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a small window with a cobalt blue curtain. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**wall_bib**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a framed race bib with a blank white rectangle, cobalt blue frame. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

## 5. 조명

**light_stand**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a floor lamp with a cream shade and a cobalt blue pole. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**light_mood**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a small round mood lamp glowing warm yellow. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**light_neon**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a neon light shaped like a lightning bolt on a small stand, yellow. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**light_string**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a string of round fairy lights hanging in a gentle curve, warm white. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

## 6. 식물

**plant_pot**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a potted monstera plant in a cream pot. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**plant_cactus**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a small round cactus in a cobalt blue pot. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**plant_fishbowl**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a round fish bowl with one small orange fish, on a little stand. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**plant_tree**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a small indoor tree in a cream pot, round sage green leaves. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

## 7. 고정 가구(신발장·선반)

**room_shoerack**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: an empty open shoe rack with two shelves, cream wood. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**room_trophy**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: an empty wall shelf, cream wood with cobalt blue brackets. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

## 8. 한정 가구

**sp_treadmill**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a small treadmill, cream and cobalt blue. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**sp_trophy_gold**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a large gold trophy cup on a small base. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

**sp_water**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a water dispenser with a blue bottle on top. Seen from the front-left at a three-quarter angle, slightly from above. Plain object only, no face, no eyes, no character, no person.
```

## 9. 신발 (신발장에 진열)

**shoe_cream**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a pair of chunky running shoes, cream and cobalt blue, plain sides. No logo, no brand mark, no swoosh, no stripes. Plain object only, no face, no character.
```

**shoe_pink**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a pair of chunky running shoes, soft pink and white, plain sides. No logo, no brand mark, no swoosh, no stripes. Plain object only, no face, no character.
```

**shoe_green**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a pair of chunky running shoes, sage green and cream, plain sides. No logo, no brand mark, no swoosh, no stripes. Plain object only, no face, no character.
```

**shoe_orange**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a pair of chunky running shoes, warm orange and white, plain sides. No logo, no brand mark, no swoosh, no stripes. Plain object only, no face, no character.
```

**shoe_black**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a pair of chunky running shoes, charcoal black with a cream sole, plain sides. No logo, no brand mark, no swoosh, no stripes. Plain object only, no face, no character.
```

**shoe_gold**
```
A single game UI icon, 3D rendered matte vinyl toy style matching the reference image, chunky rounded shapes, flat solid colors, centered, pure white background, soft even lighting, no shadow on the ground, no text, no logos.
Icon: a pair of chunky running shoes, shiny gold with a white sole, small sparkles, plain sides. No logo, no brand mark, no swoosh, no stripes. Plain object only, no face, no character.
```
