#!/usr/bin/env ruby

# frozen_string_literal: true

require 'httparty'
require 'fileutils'
require 'json'

module Synchronize
  module_function

  PLAYA_CONFIG_URL = 'https://sfgame.net/config.json'
  PLAYA_TRANSLATION_URL = '%<prefix>s%<version>s/sfgame_%<language>s.bin'

  REGEXP_MONSTER = /^monster_name_(\d+)$/ 
  REGEXP_ITEM = /^item_type_(\d+)_(?:class_(\d+)_)?pic_(\d+)$/
  REGEXP_PET_REQUIREMENT = /^pet_requirements_(fire|water|earth|shadow|light)_(\d\d)(?:_new)?$/
  REGEXP_RAID_NAME = /^guild_raid_name_(\d+)$/
  REGEXP_ACHIEVEMENT = /^album_ach_(\d+)_title$/
  REGEXP_LOCATION = /^location_\d+$/

  NAMES = {
    **(1..13).to_h { |id| ["class#{id}", "class_name_#{id}"] },
    **(1..8).to_h { |id| ["race#{id}", "folk_name_#{id}_singular"] },
    **(1..5).to_h { |id| ["attribute#{id}", "attribute_#{id}"] },
    **(1..5).to_h { |id| ["gem#{id}", "attribute_#{id}"] },
    **(1..5).to_h { |id| ["potion#{id}", "attribute_#{id}"] },
    **(1..14).to_h { |id| ["snack#{id}", format('gt_snack_%02d_title', id)] },
    **%w[shadow light earth fire water].each_with_index.to_h { |type, id| ["pet_type#{id}", "pets_tab_#{type}"] },
    'enchantment_gold' => 'enchantment_name_91',
    'enchantment_experience' => 'enchantment_name_61',
    'enchantment_arcane' => 'enchantment_name_101'
  }.freeze

  BUILDING_NAMES = {
    **(1..12).to_h { |id| ["fortress#{id}", format('fort_building_name_%02d', id)] },
    **(1..10).to_h { |id| ["underworld#{id}", format('underworld_building_name_%02d', id)] }
  }.freeze

  IDLE_BUILDING_NAMES = {
    'seat' => 'idle_game_item_1',
    'popcorn_stand' => 'idle_game_item_2',
    'parking_lot' => 'idle_game_item_3',
    'trap' => 'idle_game_item_4',
    'drinks' => 'idle_game_item_5',
    'deadly_trap' => 'idle_game_item_6',
    'vip_seat' => 'idle_game_item_7',
    'snacks' => 'idle_game_item_8',
    'straying_monsters' => 'idle_game_item_9',
    'toilet' => 'toilet_still_locked_title'
  }.freeze

  EVENT_NAMES = {
    'epics_shops' => 'event_name_epic_shop',
    'epics_expeditions' => 'event_name_epic_adventure',
    'epics_dice_wheel' => 'event_name_epic_gamble',
    'epics_bbq' => 'event_name_grillmaster',
    'epics_far_east' => 'event_name_samurai',
    'epics_gloom' => 'event_name_edgelord',
    'epics_valentine' => 'event_name_valentine',
    'epics_viking' => 'event_name_viking',
    'experience' => 'event_name_xp',
    'gold' => 'event_name_gold',
    'gold_arena' => 'event_name_arenagold',
    'souls' => 'event_name_underworld',
    'pets' => 'event_name_petday',
    'hourglasses' => 'event_name_hourglass',
    'lucky_coins' => 'event_name_luckyday',
    'mushrooms' => 'event_name_dealer',
    'fortress' => 'event_name_fortress',
    'black_gems' => 'event_name_blackgems',
    'blacksmith' => 'event_name_blacksmith',
    'toilet' => 'event_name_cleaning',
    'witch' => 'event_name_witch',
    'expeditions_free_skip' => 'event_name_work',
    'expeditions_free_beer' => 'event_name_free_beer',
    'legendary_dungeon' => 'event_name_dot',
    'legendary_dungeon_birthday' => 'event_name_dot',
    'hellevator' => 'event_name_gt',
    'circus' => 'circus_event_name',
    'world_boss' => 'wb_event_name',
    'world_boss_catalysts' => 'event_name_wb_catalysts',
    'winter_wonderland' => 'ww_event_name',
    'advent_calendar' => 'event_name_adventscalendar',
    'egg_hunt' => 'event_name_egghunt',
    'summer' => 'event_name_summer',
    'black_friday' => 'event_comb_14'
  }.freeze

  EVENT_DESCRIPTIONS = {
    'epics_shops' => 'event_description_epic_shop',
    'epics_expeditions' => 'event_description_epic_adventure',
    'epics_dice_wheel' => 'event_description_epic_gamble',
    'epics_bbq' => 'event_description_grillmaster',
    'epics_far_east' => 'event_description_samurai',
    'epics_gloom' => 'event_description_edgelord',
    'epics_valentine' => 'event_description_valentine',
    'epics_viking' => 'event_description_viking',
    'experience' => 'event_description_xp',
    'gold' => 'event_description_gold',
    'gold_arena' => 'event_description_arenagold',
    'souls' => 'event_description_underworld',
    'pets' => 'event_description_petday',
    'hourglasses' => 'event_description_hourglass',
    'lucky_coins' => 'event_description_luckyday',
    'mushrooms' => 'event_description_sale',
    'fortress' => 'event_description_fortress',
    'black_gems' => 'event_description_blackgems',
    'blacksmith' => 'event_description_blacksmith_new',
    'toilet' => 'event_description_cleaning_new',
    'witch' => 'event_description_witch',
    'expeditions_free_skip' => 'event_description_work',
    'expeditions_free_beer' => 'event_description_free_beer',
    'legendary_dungeon' => 'event_description_dot',
    'legendary_dungeon_birthday' => 'event_description_dot',
    'hellevator' => 'event_description_gt',
    'circus' => 'event_description_circus',
    'world_boss' => 'wb_event_description',
    'world_boss_catalysts' => 'event_description_wb_catalysts',
    'black_friday' => 'event_description_blackfriday'
  }.freeze

  # Values of %1, %2 and so on, a text is the key of another string
  EVENT_DESCRIPTION_VALUES = {
    'epics_shops' => ['monster_name_837'],
    'experience' => [2, 2, 2, 2, 2, 'monster_name_816'],
    'gold' => [5, 5, 50, 5, 5, 'monster_name_856'],
    'souls' => [2, 2, 2, 2],
    'pets' => [3, 9, 3],
    'hourglasses' => [2],
    'lucky_coins' => [40, 20, 20, 10],
    'mushrooms' => [20],
    'fortress' => [2, 2],
    'blacksmith' => [15, 5, 2, 2, 2],
    'toilet' => ['monster_name_875']
  }.freeze

  LOCATION_NAMES = {
    201 => 'fort_building_name_05',
    202 => 'weapon_shop',
    203 => 'magic_shop',
    204 => 'toilet_of_arcane_gods'
  }.freeze

  # Deed number used by trophy ids (deed n has trophies 3n-2 to 3n), number 36 is unused
  DEED_NUMBERS = {
    'soul_eater' => 1,
    'gladiator' => 2,
    'dungeon_master' => 3,
    'dungeon_jesus' => 4,
    'luck_or_glory' => 5,
    'architect' => 6,
    'stoned' => 7,
    'booze_level' => 8,
    'sleep_and_earn' => 9,
    'heroic' => 10,
    'fortytwo' => 11,
    'beer_blessed' => 12,
    'hercules' => 13,
    'three_right_thumbs' => 14,
    'brainiac' => 15,
    'whirlwind' => 16,
    'golddigga' => 17,
    'immortal' => 18,
    'pentagram' => 19,
    'achiever' => 20,
    'master_brewer' => 21,
    'leaf_clover' => 22,
    'professor_gadget' => 23,
    'one_for_all' => 24,
    'tamer' => 25,
    'epic_outfit' => 26,
    'halo' => 27,
    'collector' => 28,
    'secret_sign' => 29,
    'dug_too_deep' => 30,
    'bad_luck' => 31,
    'goldie' => 32,
    'witch' => 33,
    'pizza' => 34,
    'goblin' => 35,
    'equestrianism' => 37,
    'hero_for_more_than_just_one_day' => 38,
    'plush_riot' => 39,
    'man_of_honor' => 40,
    'mushroom_expert' => 41
  }.freeze

  REGEXP_DEED_NAME = /^deed_(#{DEED_NUMBERS.keys.join('|')})_name$/
  REGEXP_DEED_DESCRIPTION = /^deed_(#{DEED_NUMBERS.keys.join('|')})_description$/
  REGEXP_HERO_TITLE = /^hero_title_type_\d+$/
  REGEXP_DEED_SHELF = /^deed_shelf_\d+$/
  REGEXP_TROPHY_TIER = /^trophy_(bronze|silver|gold)$/

  REGEXP_DUNGEON_TITLE = /^dungeon_(\d+)_title$/
  REGEXP_DUNGEON_FLOOR = /^dungeon_(\d+)_level_(\d+)_text$/
  REGEXP_QUOTES = /\A[\s"„“”«»]+|[\s"„“”«»]+\.?\z/

  DUNGEON_NAMES = {
    15 => 'tower_name'
  }.freeze

  DUNGEON_DESCRIPTIONS = {
    15 => 'tower_overview_description',
    18 => 'yt_dungeon_overview_description',
    32 => 'sandstorm_overview_description'
  }.freeze

  DUNGEON_IDS = {
    15 => 201,
    18 => 202,
    31 => nil,
    32 => 204,
    33 => 31,
    34 => 32,
    35 => 33,
    36 => 34,
    37 => 35,
    100 => 300,
    101 => 301,
    102 => 302,
    103 => 303,
    104 => 304
  }.freeze

  LANGUAGE_LIST = {
    'en' => 'en',
    'de' => 'de',
    'pl' => 'pl',
    'pt' => 'pt',
    'cs' => 'cs',
    'fr' => 'fr',
    'it' => 'it',
    'es' => 'es',
    'hu' => 'hu',
    'ch' => 'de'
  }

  LANG_DIR = File.expand_path('../js/playa/lang', __dir__)

  def call(argv:)
    config = JSON.parse(HTTParty.get(PLAYA_CONFIG_URL).body)

    version = argv.first || config['required_client_version_min'][..3] + '00'

    # Save translations
    LANGUAGE_LIST.each do |sftools_language, playa_language|
      FileUtils.mkdir_p("#{LANG_DIR}/#{sftools_language}")

      response = HTTParty.get(format(PLAYA_TRANSLATION_URL, prefix: config['language_path'], version:, language: playa_language))
      unless response.success?
        puts "[#{sftools_language}] Failed to fetch #{playa_language}"
        puts response.body

        next
      end

      strings = decode(response.body)

      monsters = strings.select { |key, _| key.match?(REGEXP_MONSTER) }
      monsters = monsters.map do |key, text|
        [
          key[REGEXP_MONSTER, 1].to_i,
          text.split('|').first
        ]
      end.to_h

      File.write("#{LANG_DIR}/#{sftools_language}/monsters.json", JSON.pretty_generate(monsters))

      items = strings.select { |key, _| key.match?(REGEXP_ITEM) }
      items = items.map do |key, text|
        [
          key,
          text.split('|').first
        ]
      end.to_h

      File.write("#{LANG_DIR}/#{sftools_language}/items.json", JSON.pretty_generate(items))

      general = strings.select { |key, _| [REGEXP_PET_REQUIREMENT, REGEXP_RAID_NAME, REGEXP_ACHIEVEMENT, REGEXP_DEED_NAME, REGEXP_DEED_DESCRIPTION, REGEXP_HERO_TITLE, REGEXP_DEED_SHELF, REGEXP_TROPHY_TIER, REGEXP_LOCATION].any? { key.match?(_1) } }
      general = general.map do |key, text|
        parsed_key = case key
        when REGEXP_PET_REQUIREMENT
          "pet_requirement_#{%w[shadow light earth fire water].index(Regexp.last_match(1)) * 20 + Regexp.last_match(2).to_i - 1}"
        when REGEXP_RAID_NAME
          "guild_raid_#{Regexp.last_match(1).to_i}"
        when REGEXP_ACHIEVEMENT
          "achievement_#{Regexp.last_match(1).to_i - 1}"
        when REGEXP_DEED_NAME
          "deed_#{DEED_NUMBERS[Regexp.last_match(1)]}"
        when REGEXP_DEED_DESCRIPTION
          "deed_#{DEED_NUMBERS[Regexp.last_match(1)]}_description"
        else
          key
        end

        [
          parsed_key,
          text.split('|').first.gsub(/<br>/, ' ')
        ]
      end.to_h

      LOCATION_NAMES.each { |id, key| general["location_#{id}"] = strings[key] }

      general.merge!(NAMES.transform_values { |key| strings[key] })
      general['buildings'] = BUILDING_NAMES.transform_values { |key| strings[key] }
      general['idle_building'] = IDLE_BUILDING_NAMES.transform_values { |key| strings[key].split('<br>').first }
      general['events'] = EVENT_NAMES.transform_values { |key| strings[key] }
      general['event_descriptions'] = EVENT_DESCRIPTIONS.to_h { |type, key| [type, format_event_description(strings, strings[key], EVENT_DESCRIPTION_VALUES[type] || [])] }

      File.write("#{LANG_DIR}/#{sftools_language}/general.json", JSON.pretty_generate(general))

      dungeons = {}

      strings.each do |key, text|
        next unless (match = key.match(REGEXP_DUNGEON_TITLE))

        game_id = match[1].to_i
        id = DUNGEON_IDS.fetch(game_id, game_id)
        next unless id

        title = text.split('|', 2)
        description = DUNGEON_DESCRIPTIONS[game_id] ? strings[DUNGEON_DESCRIPTIONS[game_id]] : (title[1] || strings["dungeon_#{match[1]}_comment"])

        dungeons[id] = {
          name: DUNGEON_NAMES[game_id] ? strings[DUNGEON_NAMES[game_id]] : title.first,
          description: description&.gsub(/(?:<br>)+/, ' ')&.gsub(REGEXP_QUOTES, '')
        }.compact
      end

      dungeons[203] = {
        name: strings['dungeon_15_title'],
        description: strings['twister_overview_description'].gsub(/(?:<br>)+/, ' ')
      }

      dungeons[205] = {
        name: strings['lists_fight_type_6'],
        description: strings['single_portal_overview_description'].gsub(/(?:<br>)+/, ' ')
      }

      strings.each do |key, text|
        next unless (match = key.match(REGEXP_DUNGEON_FLOOR))

        id = DUNGEON_IDS.fetch(match[1].to_i, match[1].to_i)
        next unless id

        floors = (dungeons[id][:floors] ||= {})
        floors[match[2].to_i] = text.gsub(/(?:<br>)+/, ' ')
      end

      dungeons.each_value { |dungeon| dungeon[:floors] = dungeon[:floors].sort.to_h if dungeon[:floors] }

      File.write("#{LANG_DIR}/#{sftools_language}/dungeons.json", JSON.pretty_generate(dungeons.sort.to_h))
    end
  end

  # One line per list item, items with a value that is not known are left out
  def format_event_description(strings, text, values)
    lines = text.scan(%r{<li>(.*?)</li>}m).flatten.map do |line|
      line.gsub(/%(\d)/) do |placeholder|
        value = values[Regexp.last_match(1).to_i - 1]

        value.is_a?(String) ? strings[value].split('|').first : value || placeholder
      end
    end

    lines.grep_v(/%\d/).map { |line| line.gsub(/<[^>]+>/, '').strip }.join("\n")
  end
  private_class_method :format_event_description

  def decode(text)
    bytes = text.bytes

    read_value = lambda do |bytes|
      head_len = bytes.shift.ord
      head_len += 64 * (2 * bytes.shift - 2) if bytes.first.ord <= 32
 
      bytes.shift(head_len).map(&:chr).join
    end
    
    strings = {}
    until bytes.empty?
      key = read_value.call(bytes)
      val = read_value.call(bytes)

      strings[key.force_encoding(Encoding::UTF_8)] = val.force_encoding(Encoding::UTF_8)
    end
    
    hash = Hash[strings.sort_by { |key, val| key.to_s }]
  end
  private_class_method :decode
end

Synchronize.call(argv: ARGV) if __FILE__ == $0
