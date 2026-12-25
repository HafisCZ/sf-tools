#!/usr/bin/env python3

# Extracts item, portrait, endpoint, monster and coat of arms pictures from the game asset bundles into res/items, res/portraits, res/endpoint, res/monsters and res/coats-of-arms
# Requires: pip install UnityPy Pillow

import json
import os
import re

import PIL.Image
import PIL.ImageChops
import UnityPy

STREAMING_ASSETS_PATH = '/mnt/c/Program Files (x86)/Steam/steamapps/common/Shakes & Fidget/shakesandfidget_Data/StreamingAssets'
ITEMS_PATH = os.path.join(STREAMING_ASSETS_PATH, 'items')
PORTRAITS_PATH = os.path.join(STREAMING_ASSETS_PATH, 'portraits')
MONSTERS_PATH = os.path.join(STREAMING_ASSETS_PATH, 'monsters')
SHARED_ASSETS_PATH = os.path.join(os.path.dirname(STREAMING_ASSETS_PATH), 'sharedassets1.assets')

ROOT_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

SIZE = 125

# Fight animations, projectiles and workbench icons are not items, the huge legendaries repeat the regular art
SKIPPED_BUNDLES = {'fightanimations', 'legendarieshuge', 'magehits', 'mageshots', 'scoutshots', 'wbupgradeitems'}

NAME_WITH_CLASS = re.compile(r'^itm(\d+)_(\d+)_(\d+)_(\d+)$')

# Amulets, rings, talismans and the rest are the same for every class
NAME_WITHOUT_CLASS = re.compile(r'^itm(\d+)_(\d+)_(\d+)$')

PORTRAIT_SIZE = 256

# Race ids 1-8 and gender ids 1-2 from the save
PORTRAIT_RACES = ['human', 'elf', 'dwarf', 'gnome', 'orc', 'darkelf', 'goblin', 'demon']
PORTRAIT_GENDERS = ['male', 'female']

# Class ids 1-9, the game has no body for the newer classes
PORTRAIT_BODY_FIELDS = {1: 'warriorSprite', 2: 'mageSprite', 3: 'scoutSprite', 4: 'assassinSprite', 5: 'battlemageSprite', 6: 'berserkerSprite', 7: 'demonhunterSprite', 8: 'druidSprite', 9: 'bardSprite'}

PORTRAIT_PART_FIELDS = {'eyes': 'EyesSprites', 'ears': 'EarsSprites', 'nose': 'NoseSprites', 'mouth': 'MouthSprites', 'special': 'SpecialSprites', 'special2': 'Special2Sprites'}

# Hair, brows and beard have a list of types per colour
PORTRAIT_COLORED_PART_FIELDS = {'hair': 'HairSprites', 'brows': 'BrowsSprites', 'beard': 'BeardSprites'}

SPECIAL_PORTRAIT_NAME = re.compile(r'^special(\d+)$')

ENDPOINT_SIZE = 256

# Character tile of the S&F Account screen
ENDPOINT_SPRITES = {'portrait_glow_background': 'tile', 'ovl_portrait_sso_noface': 'noface'}

MONSTER_SIZE = 256

MONSTER_NAME = re.compile(r'^m(\d+)$')

COAT_OF_ARMS_SIZE = 240

COAT_OF_ARMS_FIELDS = {'helm': 'helmSprites', 'supporter': 'supporterSprites', 'shield': 'shieldSprites', 'emblem': 'emblemSprites', 'banner': 'bannerSprites', 'helmet': 'helmetSprites', 'order': 'orderSprites'}

# The shield mask marks the area of the first colour green and the area of the second colour blue
COAT_OF_ARMS_COLOR_CHANNELS = {'shieldcolor1': 'G', 'shieldcolor2': 'B'}


def target_name(name):
    match = NAME_WITH_CLASS.match(name)
    if match:
        return f'{match[1]}_{match[2]}_{match[3]}_{match[4]}.png'

    match = NAME_WITHOUT_CLASS.match(name)
    if match:
        return f'{match[1]}_{match[2]}_{match[3]}_1.png'

    return None


# Sprites come out of the atlas trimmed and in their own size, res/items keeps them centered in a square
def render(image):
    scale = min(SIZE / image.width, SIZE / image.height)
    resized = image.resize((max(1, round(image.width * scale)), max(1, round(image.height * scale))), PIL.Image.LANCZOS)

    canvas = PIL.Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    canvas.paste(resized, ((SIZE - resized.width) // 2, (SIZE - resized.height) // 2))

    return canvas


def bundles():
    for name in sorted(os.listdir(ITEMS_PATH)):
        if name.endswith('.manifest') or name.endswith('_sd') or name in SKIPPED_BUNDLES:
            continue

        yield name, os.path.join(ITEMS_PATH, name)


def extract_items():
    target = os.path.join(ROOT_PATH, 'res', 'items')

    added = 0
    skipped = 0

    env = UnityPy.Environment()
    loaded = [(bundle, env.load_file(path)) for bundle, path in bundles()]

    for bundle, bundle_file in loaded:
        for entry in bundle_file.get_objects():
            if entry.type.name != 'Sprite':
                continue

            sprite = entry.read()
            name = target_name(sprite.m_Name)

            if name is None:
                continue

            file = os.path.join(target, name)

            if os.path.exists(file):
                skipped += 1
                continue

            render(sprite.image).save(file)
            added += 1

        print(f'{bundle:20} done')

    print(f'\nadded {added}, skipped {skipped}')


# Every part is drawn with its pivot on the centre of the portrait frame, Unity counts y from the bottom
def portrait_box(sprite, image, size):
    offset = sprite.m_RD.textureRectOffset

    left = size / 2 - sprite.m_Pivot.x * sprite.m_Rect.width + offset.x
    top = size / 2 - (offset.y - sprite.m_Pivot.y * sprite.m_Rect.height + image.height)

    return [round(left, 1), round(top, 1), image.width, image.height]


def save_portrait_part(sprites, pointer, folder, name):
    sprite = sprites[pointer['m_PathID']].read()
    image = sprite.image

    # The game marks a missing part with a blank sprite of a few pixels
    if image.width <= 4 or image.height <= 4:
        return None

    file = os.path.join(folder, f'{name}.webp')

    if not os.path.exists(file):
        image.save(file, 'WEBP', quality=90)

    return portrait_box(sprite, image, PORTRAIT_SIZE)


def extract_portrait_parts(env, folder):
    sprites = {entry.path_id: entry for entry in env.objects if entry.type.name == 'Sprite'}
    table = next(entry.read_typetree() for entry in env.objects if entry.type.name == 'MonoBehaviour')

    parts = {'body': {str(class_id): save_portrait_part(sprites, table[field], folder, f'body_{class_id}') for class_id, field in PORTRAIT_BODY_FIELDS.items()}}

    for part, field in PORTRAIT_PART_FIELDS.items():
        parts[part] = [save_portrait_part(sprites, pointer, folder, f'{part}_{index}') for index, pointer in enumerate(table[field], 1)]

    for part, field in PORTRAIT_COLORED_PART_FIELDS.items():
        parts[part] = [[save_portrait_part(sprites, pointer, folder, f'{part}_{color}_{kind}') for kind, pointer in enumerate(entry['Sprites'], 1)] for color, entry in enumerate(table[field], 1)]

    return parts


def extract_special_portraits(folder):
    os.makedirs(folder, exist_ok=True)

    ids = []

    for name in os.listdir(os.path.join(PORTRAITS_PATH, 'special')):
        match = SPECIAL_PORTRAIT_NAME.match(name)

        if match is None:
            continue

        ids.append(int(match[1]))

        file = os.path.join(folder, f'{match[1]}.webp')

        if os.path.exists(file):
            continue

        env = UnityPy.load(os.path.join(PORTRAITS_PATH, 'special', name))
        sprite = next(entry.read() for entry in env.objects if entry.type.name == 'Sprite')
        image = sprite.image

        # Special portraits only come in full size, they fill the whole frame
        size = round(sprite.m_Rect.width)
        left, top, _, _ = portrait_box(sprite, image, size)

        canvas = PIL.Image.new('RGBA', (size, size), (0, 0, 0, 0))
        canvas.paste(image, (round(left), round(top)))
        canvas.resize((PORTRAIT_SIZE, PORTRAIT_SIZE), PIL.Image.LANCZOS).save(file, 'WEBP', quality=90)

    print(f'{"special":20} done')

    return sorted(ids)


def extract_portraits():
    target = os.path.join(ROOT_PATH, 'res', 'portraits')

    parts = {}

    for race_id, race in enumerate(PORTRAIT_RACES, 1):
        for gender_id, gender in enumerate(PORTRAIT_GENDERS, 1):
            name = f'{race}{gender}'
            folder = os.path.join(target, name)

            os.makedirs(folder, exist_ok=True)

            # The _sd bundles are the game's half size copies, which match the 256px frame
            env = UnityPy.load(os.path.join(PORTRAITS_PATH, gender, f'{name}sprites_sd'))

            parts.setdefault(str(race_id), {})[str(gender_id)] = {'folder': name, **extract_portrait_parts(env, folder)}

            print(f'{name:20} done')

    data = {'size': PORTRAIT_SIZE, 'special': extract_special_portraits(os.path.join(target, 'special')), 'parts': parts}

    with open(os.path.join(ROOT_PATH, 'src', 'playa', 'portraits.json'), 'w') as file:
        json.dump(data, file, separators=(',', ':'))
        file.write('\n')


# Atlas sprites come out trimmed, they go back into their full rect before scaling
def save_endpoint_sprite(sprite, file):
    if os.path.exists(file):
        return

    image = sprite.image
    width = round(sprite.m_Rect.width)
    height = round(sprite.m_Rect.height)
    offset = sprite.m_RD.textureRectOffset

    canvas = PIL.Image.new('RGBA', (width, height), (0, 0, 0, 0))
    canvas.paste(image, (round(offset.x), round(height - offset.y - image.height)))
    canvas.resize((ENDPOINT_SIZE, ENDPOINT_SIZE), PIL.Image.LANCZOS).save(file, 'WEBP', quality=90)


def extract_endpoint():
    target = os.path.join(ROOT_PATH, 'res', 'endpoint')

    os.makedirs(target, exist_ok=True)

    for entry in UnityPy.load(SHARED_ASSETS_PATH).objects:
        if entry.type.name != 'Sprite':
            continue

        sprite = entry.read()
        name = ENDPOINT_SPRITES.get(sprite.m_Name)

        if name is not None:
            save_endpoint_sprite(sprite, os.path.join(target, f'{name}.webp'))

    print(f'{"endpoint":20} done')


def extract_monsters():
    target = os.path.join(ROOT_PATH, 'res', 'monsters')

    os.makedirs(target, exist_ok=True)

    for name in sorted(os.listdir(MONSTERS_PATH)):
        match = MONSTER_NAME.match(name)

        if match is None:
            continue

        file = os.path.join(target, f'{int(match[1])}.webp')

        if os.path.exists(file):
            continue

        # The texture is the whole monster frame, monster 199 is invisible on purpose and only 1px
        texture = next(entry.read() for entry in UnityPy.load(os.path.join(MONSTERS_PATH, name)).objects if entry.type.name == 'Texture2D')
        texture.image.resize((MONSTER_SIZE, MONSTER_SIZE), PIL.Image.LANCZOS).save(file, 'WEBP', quality=90)

    print(f'{"monsters":20} done')


def save_coat_of_arms_part(sprite, image, folder, name):
    # Shields without this colour have an empty mask
    if image.getchannel('A').getbbox() is None:
        return None

    file = os.path.join(folder, f'{name}.webp')

    if not os.path.exists(file):
        image.save(file, 'WEBP', quality=90)

    return portrait_box(sprite, image, COAT_OF_ARMS_SIZE)


def coat_of_arms_mask(image, channel):
    mask = PIL.Image.new('RGBA', image.size, (255, 255, 255, 0))
    mask.putalpha(PIL.ImageChops.multiply(image.getchannel(channel), image.getchannel('A')))

    return mask


def extract_coats_of_arms():
    target = os.path.join(ROOT_PATH, 'res', 'coats-of-arms')

    os.makedirs(target, exist_ok=True)

    env = UnityPy.load(os.path.join(STREAMING_ASSETS_PATH, 'coasprites'))
    sprites = {entry.path_id: entry for entry in env.objects if entry.type.name == 'Sprite'}
    table = next(entry.read_typetree() for entry in env.objects if entry.type.name == 'MonoBehaviour')

    parts = {}

    for part, field in COAT_OF_ARMS_FIELDS.items():
        parts[part] = []

        for index, pointer in enumerate(table[field]):
            sprite = sprites[pointer['m_PathID']].read()

            parts[part].append(save_coat_of_arms_part(sprite, sprite.image.convert('RGBA'), target, f'{part}_{index}'))

    for part, channel in COAT_OF_ARMS_COLOR_CHANNELS.items():
        parts[part] = []

        for index, pointer in enumerate(table['shieldColorSprites']):
            sprite = sprites[pointer['m_PathID']].read()

            parts[part].append(save_coat_of_arms_part(sprite, coat_of_arms_mask(sprite.image.convert('RGBA'), channel), target, f'{part}_{index}'))

    with open(os.path.join(ROOT_PATH, 'src', 'playa', 'coats-of-arms.json'), 'w') as file:
        json.dump({'size': COAT_OF_ARMS_SIZE, 'parts': parts}, file, separators=(',', ':'))
        file.write('\n')

    print(f'{"coats of arms":20} done')


def main():
    extract_items()
    extract_portraits()
    extract_endpoint()
    extract_monsters()
    extract_coats_of_arms()


if __name__ == '__main__':
    main()
