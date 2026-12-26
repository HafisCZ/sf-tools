<template>
  <Page>
    <template #nav-left>
      <CharacterSynchronization v-if="synchronization.isAvailable" :synchronization="synchronization" />
      <StatisticsIntegration v-if="!synchronization.isActive" type="players" :profile="SELF_PROFILE_WITH_GROUP" :scope="() => DatabaseManager.getLatestPlayers(true)" @select="fillFromPlayer" />
      <span class="mx-1.5 h-5 w-px bg-tint-strong" />
      <SFTabs v-model="tab" :options="tabOptions" />
    </template>

    <div v-if="tab === 'fortress' || tab === 'underworld'" class="fixed top-[84px] right-[28px] z-[99] w-[216px] rounded-md border border-line bg-surface p-3.5">
      <SFHeading level="5" class="mb-3.5">{{ localize('float.title') }}</SFHeading>
      <div class="flex flex-col gap-3.5">
        <SFNumber v-model="fortressLevel" :label="localize.global('general.level')" :min="1" :max="999" :step="1" />
        <SFNumber v-model="quartersLevel" :label="localize('float.quarters')" :min="0" :max="15" :step="1" />
      </div>
    </div>

    <div v-show="tab === 'gold_experience'" role="tabpanel" class="flex flex-col gap-3.5 [&_label]:text-xs">
      <div class="rounded-md border border-line bg-surface p-3.5">
        <SFHeading level="5" class="mb-3.5">{{ localize.global('general.gold') }}</SFHeading>
        <div class="grid grid-cols-2 gap-3.5 md:grid-cols-6">
          <SFNumber v-model="goldLevel" :label="localize.global('general.level')" :min="1" :max="999" :step="1" />
          <SFNumber v-model="goldGuild" :min="0" :max="200" :step="1">
            <template #label><SFPing color="blue" /> {{ localize('gold.group') }}</template>
          </SFNumber>
          <SFNumber v-model="goldTower" :min="0" :max="100" :step="1">
            <template #label><SFPing color="blue" /> {{ localize('gold.tower') }}</template>
          </SFNumber>
          <SFNumber v-model="goldMine" :min="1" :max="100" :step="1">
            <template #label><SFPing color="red" /> {{ localize.global('general.buildings.fortress5') }}</template>
          </SFNumber>
          <SFNumber v-model="goldPit" :min="1" :max="100" :step="1">
            <template #label><SFPing color="accent" /> {{ localize.global('general.buildings.underworld3') }}</template>
          </SFNumber>
          <SFNumber v-model="goldRunes" :min="0" :max="5" :step="1">
            <template #label><SFPing color="green" /> {{ localize('gold.rune') }}</template>
          </SFNumber>

          <SFSelect v-model="goldEvent" :label="localize('gold.event')" :options="yesNoOptions" />
          <div class="hidden md:block" />
          <div class="hidden md:block" />
          <div class="hidden md:block" />
          <div class="hidden md:block" />
          <div class="hidden md:block" />

          <SFInput :model-value="gold.reward" :label="localize('gold.reward')" readonly />
          <SFInput :model-value="gold.guard" readonly>
            <template #label><SFPing color="blue" /> {{ localize('gold.guard_hr') }}</template>
          </SFInput>
          <SFInput :model-value="gold.dice1" :label="localize('gold.dice_3')" readonly />
          <SFInput :model-value="gold.gem1" readonly>
            <template #label><SFPing color="red" /> {{ localize('gold.gem_s') }}</template>
          </SFInput>
          <SFInput :model-value="gold.capacity" readonly>
            <template #label><SFPing color="accent" /> {{ localize('gold.pit_cap') }}</template>
          </SFInput>
          <SFInput :model-value="gold.potion10" readonly>
            <template #label><SFPing color="green" /> {{ localize('gold.pot_10') }}</template>
          </SFInput>

          <SFInput :model-value="gold.scroll" :label="localize('gold.scroll')" readonly />
          <SFInput :model-value="gold.hourglass1" readonly>
            <template #label><SFPing color="green" /> {{ localize('gold.glass') }}</template>
          </SFInput>
          <SFInput :model-value="gold.dice2" :label="localize('gold.dice_4')" readonly />
          <SFInput :model-value="gold.gem2" readonly>
            <template #label><SFPing color="red" /> {{ localize('gold.gem_m') }}</template>
          </SFInput>
          <SFInput :model-value="gold.hourly" readonly>
            <template #label><SFPing color="accent" /> {{ localize('gold.pit_hr') }}</template>
          </SFInput>
          <SFInput :model-value="gold.potion15" readonly>
            <template #label><SFPing color="green" /> {{ localize('gold.pot_15') }}</template>
          </SFInput>

          <SFInput :model-value="gold.bar1" :label="localize('gold.calendar_1')" readonly />
          <SFInput :model-value="gold.hourglass10" readonly>
            <template #label><SFPing color="green" /> {{ localize('gold.glass_10') }}</template>
          </SFInput>
          <SFInput :model-value="gold.dice3" :label="localize('gold.dice_5')" readonly />
          <SFInput :model-value="gold.gem3" readonly>
            <template #label><SFPing color="red" /> {{ localize('gold.gem_l') }}</template>
          </SFInput>
          <SFInput :model-value="gold.time" readonly>
            <template #label><SFPing color="accent" /> {{ localize('gold.pit_time') }}</template>
          </SFInput>
          <SFInput :model-value="gold.potion25" readonly>
            <template #label><SFPing color="green" /> {{ localize('gold.pot_25') }}</template>
          </SFInput>

          <SFInput :model-value="gold.bar3" :label="localize('gold.calendar_3')" readonly />
          <SFInput :model-value="gold.witchPotion" :label="localize('gold.pot_w')" readonly />
          <SFInput :model-value="gold.dailyTasks" :label="localize('gold.daily_tasks')" readonly />
          <SFInput :model-value="gold.eventTasksLarge" :label="localize('gold.event_tasks_large')" readonly />
          <SFInput :model-value="gold.eventTasksSmall" :label="localize('gold.event_tasks_small')" readonly />
          <SFInput :model-value="gold.lifePotion" readonly>
            <template #label><SFPing color="green" /> {{ localize('gold.pot_pm') }}</template>
          </SFInput>

          <SFInput :model-value="gold.arena" :label="localize('gold.arena')" readonly />
          <SFInput :model-value="gold.reroll" :label="localize('gold.reroll')" readonly />
          <SFInput :model-value="gold.towerEnemy" :label="localize('gold.tower_reward')" readonly />
          <SFInput :model-value="gold.twisterEnemy" :label="localize('gold.twister_reward')" readonly />
          <SFInput :model-value="gold.eventTasksChristmas" :label="localize('gold.event_tasks_christmas')" readonly />
          <SFInput :model-value="gold.lifePotionGold" readonly>
            <template #label><SFPing color="green" /> {{ localize('gold.pot_pg') }}</template>
          </SFInput>

          <SFInput :model-value="gold.arenaScroll" :label="localize('gold.arena_scroll')" readonly />
          <SFInput :model-value="gold.petFood" :label="localize('gold.pet_food')" readonly />
        </div>
      </div>

      <div class="rounded-md border border-line bg-surface p-3.5">
        <SFHeading level="5" class="mb-3.5">{{ localize('experience.title') }}</SFHeading>
        <div class="grid grid-cols-2 gap-3.5 md:grid-cols-6">
          <SFNumber v-model="experienceLevel" :label="localize.global('general.level')" :min="1" :max="999" :step="1" />
          <SFNumber v-model="experienceHydra" :min="0" :max="20" :step="1">
            <template #label><SFPing color="green" /> {{ localize('experience.hydra') }}</template>
          </SFNumber>
          <SFNumber v-model="experienceAcademy" :min="1" :max="20" :step="1">
            <template #label><SFPing color="accent" /> {{ localize.global('general.buildings.fortress6') }}</template>
          </SFNumber>
          <SFSelect v-model="experienceEvent" :label="localize('experience.event')" :options="yesNoOptions" />
          <div class="hidden md:block" />
          <div class="hidden md:block" />

          <SFInput :model-value="experience.next" :label="localize('experience.next')" readonly />
          <SFInput :model-value="experience.daily" readonly>
            <template #label><SFPing color="green" /> {{ localize('experience.daily') }}</template>
          </SFInput>
          <SFInput :model-value="experience.hourly" readonly>
            <template #label><SFPing color="accent" /> {{ localize('experience.academy_hr') }}</template>
          </SFInput>
          <SFInput :model-value="experience.calendar1" :label="localize('experience.calendar_1')" readonly />
          <SFInput :model-value="experience.arena" :label="localize('experience.arena')" readonly />
          <SFInput :model-value="experience.dungeon" :label="localize('experience.dungeon')" readonly />

          <SFInput :model-value="experience.guildFight" :label="localize('experience.guild_fight')" readonly />
          <SFInput :model-value="experience.dailyTasks" :label="localize('experience.daily_tasks')" readonly />
          <SFInput :model-value="experience.time" readonly>
            <template #label><SFPing color="accent" /> {{ localize('experience.academy_time') }}</template>
          </SFInput>
          <SFInput :model-value="experience.calendar2" :label="localize('experience.calendar_2')" readonly />
          <SFInput :model-value="experience.wheel1" :label="localize('experience.wheel_1')" readonly />
          <SFInput :model-value="experience.twister" :label="localize('experience.twister')" readonly />

          <div class="hidden md:block" />
          <div class="hidden md:block" />
          <SFInput :model-value="experience.capacity" readonly>
            <template #label><SFPing color="accent" /> {{ localize('experience.academy_cap') }}</template>
          </SFInput>
          <SFInput :model-value="experience.calendar3" :label="localize('experience.calendar_3')" readonly />
          <SFInput :model-value="experience.wheel2" :label="localize('experience.wheel_2')" readonly />
          <SFInput :model-value="experience.habitat" :label="localize('experience.habitat')" readonly />
        </div>
      </div>

      <div class="rounded-md border border-line bg-surface p-3.5">
        <SFHeading level="5" class="mb-3.5">{{ localize('rewards.title') }}</SFHeading>
        <div class="grid grid-cols-2 gap-3.5 md:grid-cols-5">
          <SFNumber v-model="rewardLevel" :min="1" :max="999" :step="1">
            <template #label><SFPing color="green" /> {{ localize.global('general.level') }}</template>
          </SFNumber>
          <SFNumber v-model="rewardFortress" :min="1" :max="20" :step="1">
            <template #label><SFPing color="blue" /> {{ localize.global('general.buildings.fortress1') }}</template>
          </SFNumber>
          <SFNumber v-model="rewardExtractor" :min="1" :max="15" :step="1">
            <template #label><SFPing color="red" /> {{ localize.global('general.buildings.underworld4') }}</template>
          </SFNumber>
          <div class="hidden md:block" />
          <div class="hidden md:block" />

          <SFSelect v-model="rewardFortressEvent" :options="yesNoOptions">
            <template #label><SFPing color="blue" /> {{ localize('rewards.event_fortress') }}</template>
          </SFSelect>
          <SFSelect v-model="rewardForgeEvent" :options="yesNoOptions">
            <template #label><SFPing color="green" /> {{ localize('rewards.event_forge') }}</template>
          </SFSelect>
          <SFSelect v-model="rewardArcaneMagnet" :options="yesNoOptions">
            <template #label><SFPing color="green" /> {{ localize('rewards.arcane_magnet') }}</template>
          </SFSelect>
          <div class="hidden md:block" />
          <div class="hidden md:block" />

          <template v-for="dice in diceRewards" :key="dice.count">
            <SFInput :model-value="dice.wood" readonly>
              <template #label><SFPing color="blue" /> {{ localize('rewards.dice_wood', { count: dice.count }) }}</template>
            </SFInput>
            <SFInput :model-value="dice.stone" readonly>
              <template #label><SFPing color="blue" /> {{ localize('rewards.dice_stone', { count: dice.count }) }}</template>
            </SFInput>
            <SFInput :model-value="dice.arcane" readonly>
              <template #label><SFPing color="green" /> {{ localize('rewards.dice_arcane', { count: dice.count }) }}</template>
            </SFInput>
            <SFInput :model-value="dice.souls" readonly>
              <template #label><SFPing color="red" /> {{ localize('rewards.dice_souls', { count: dice.count }) }}</template>
            </SFInput>
            <SFInput :model-value="dice.hourglasses" :label="localize('rewards.dice_glass', { count: dice.count })" readonly />
          </template>

          <SFInput :model-value="wheelRewards.wood" readonly>
            <template #label><SFPing color="blue" /> {{ localize('rewards.wheel_wood') }}</template>
          </SFInput>
          <SFInput :model-value="wheelRewards.stone" readonly>
            <template #label><SFPing color="blue" /> {{ localize('rewards.wheel_stone') }}</template>
          </SFInput>
          <SFInput :model-value="wheelRewards.arcane" readonly>
            <template #label><SFPing color="green" /> {{ localize('rewards.wheel_arcane') }}</template>
          </SFInput>
          <SFInput :model-value="wheelRewards.souls" readonly>
            <template #label><SFPing color="red" /> {{ localize('rewards.wheel_souls') }}</template>
          </SFInput>
        </div>
      </div>

      <div class="rounded-md border border-line bg-surface p-3.5">
        <SFHeading level="5" class="mb-3.5">{{ localize('expeditions.title') }}</SFHeading>
        <div class="grid grid-cols-2 gap-3.5 md:grid-cols-7">
          <SFNumber v-model="expeditionLevel" :label="localize.global('general.level')" :min="1" :max="999" :step="1" />
          <SFSelect v-model="expeditionMount" :label="localize('expeditions.mount.title')" :options="mountOptions" />
          <SFNumber v-model="expeditionThirst" :label="localize('expeditions.thirst')" :min="1" :max="100" :step="1" />
          <SFSelect v-model="expeditionExperienceEvent" :options="yesNoOptions">
            <template #label><SFPing color="green" /> {{ localize('experience.event') }}</template>
          </SFSelect>
          <SFSelect v-model="expeditionGoldEvent" :options="yesNoOptions">
            <template #label><SFPing color="blue" /> {{ localize('gold.event') }}</template>
          </SFSelect>
          <div class="hidden md:block" />
          <div class="hidden md:block" />

          <SFNumber v-model="expeditionBook" :min="0" :max="100" :step="1">
            <template #label><SFPing color="green" /> {{ localize('expeditions.album') }}</template>
          </SFNumber>
          <SFNumber v-model="expeditionGuildExperience" :min="0" :max="200" :step="1">
            <template #label><SFPing color="green" /> {{ localize('expeditions.group_exp') }}</template>
          </SFNumber>
          <SFNumber v-model="expeditionExperienceRune" :min="0" :max="10" :step="1">
            <template #label><SFPing color="green" /> {{ localize('expeditions.rune_exp') }}</template>
          </SFNumber>
          <SFSelect v-model="expeditionExperienceScroll" :options="yesNoOptions">
            <template #label><SFPing color="green" /> {{ localize('expeditions.enchantment_exp') }}</template>
          </SFSelect>
          <SFNumber v-model="expeditionStars" :min="0" :max="3" :step="1">
            <template #label><SFPing color="green" /> {{ localize('expeditions.stars') }}</template>
          </SFNumber>
          <div class="hidden md:block" />
          <SFInput :model-value="expedition.experience" readonly>
            <template #label><SFPing color="green" /> {{ localize('expeditions.xp') }}</template>
          </SFInput>

          <SFNumber v-model="expeditionTower" :min="0" :max="100" :step="1">
            <template #label><SFPing color="blue" /> {{ localize.global('general.tower') }}</template>
          </SFNumber>
          <SFNumber v-model="expeditionGuildGold" :min="0" :max="200" :step="1">
            <template #label><SFPing color="blue" /> {{ localize('expeditions.group_gold') }}</template>
          </SFNumber>
          <SFNumber v-model="expeditionGoldRune" :min="0" :max="50" :step="1">
            <template #label><SFPing color="blue" /> {{ localize('expeditions.rune_gold') }}</template>
          </SFNumber>
          <SFSelect v-model="expeditionGoldScroll" :options="yesNoOptions">
            <template #label><SFPing color="blue" /> {{ localize('expeditions.enchantment_gold') }}</template>
          </SFSelect>
          <SFInput :model-value="expedition.goldChest" readonly>
            <template #label><SFPing color="blue" /> {{ localize('expeditions.gold_chest') }}</template>
          </SFInput>
          <SFInput :model-value="expedition.goldMid" readonly>
            <template #label><SFPing color="blue" /> {{ localize('expeditions.gold_mid') }}</template>
          </SFInput>
          <SFInput :model-value="expedition.gold" readonly>
            <template #label><SFPing color="blue" /> {{ localize('expeditions.gold') }}</template>
          </SFInput>
        </div>
      </div>

      <div class="rounded-md border border-line bg-surface p-3.5">
        <SFHeading level="5" class="mb-3.5">{{ localize('quests.title') }}</SFHeading>
        <div class="grid grid-cols-2 gap-3.5 md:grid-cols-6">
          <SFNumber v-model="questLevel" :label="localize.global('general.level')" :min="1" :max="999" :step="1" />
          <div class="hidden md:block" />
          <div class="hidden md:block" />
          <div class="hidden md:block" />
          <div class="hidden md:block" />
          <div class="hidden md:block" />

          <SFNumber v-model="questBook" :min="0" :max="100" :step="1">
            <template #label><SFPing color="green" /> {{ localize('quests.album') }}</template>
          </SFNumber>
          <SFNumber v-model="questGuildExperience" :min="0" :max="200" :step="1">
            <template #label><SFPing color="green" /> {{ localize('quests.group_exp') }}</template>
          </SFNumber>
          <SFNumber v-model="questExperienceRune" :min="0" :max="10" :step="1">
            <template #label><SFPing color="green" /> {{ localize('quests.rune_exp') }}</template>
          </SFNumber>
          <SFSelect v-model="questExperienceScroll" :options="yesNoOptions">
            <template #label><SFPing color="green" /> {{ localize('quests.enchantment_exp') }}</template>
          </SFSelect>
          <SFInput :model-value="quest.experienceMin" readonly>
            <template #label><SFPing color="green" /> {{ localize('quests.min_xp') }}</template>
          </SFInput>
          <SFInput :model-value="quest.experienceMax" readonly>
            <template #label><SFPing color="green" /> {{ localize('quests.max_xp') }}</template>
          </SFInput>

          <SFNumber v-model="questTower" :min="0" :max="100" :step="1">
            <template #label><SFPing color="blue" /> {{ localize.global('general.tower') }}</template>
          </SFNumber>
          <SFNumber v-model="questGuildGold" :min="0" :max="200" :step="1">
            <template #label><SFPing color="blue" /> {{ localize('quests.group_gold') }}</template>
          </SFNumber>
          <SFNumber v-model="questGoldRune" :min="0" :max="50" :step="1">
            <template #label><SFPing color="blue" /> {{ localize('quests.rune_gold') }}</template>
          </SFNumber>
          <SFSelect v-model="questGoldScroll" :options="yesNoOptions">
            <template #label><SFPing color="blue" /> {{ localize('quests.enchantment_gold') }}</template>
          </SFSelect>
          <SFInput :model-value="quest.goldMin" readonly>
            <template #label><SFPing color="blue" /> {{ localize('quests.min_gold') }}</template>
          </SFInput>
          <SFInput :model-value="quest.goldMax" readonly>
            <template #label><SFPing color="blue" /> {{ localize('quests.max_gold') }}</template>
          </SFInput>
        </div>
        <SFParagraph class="mt-3.5 font-bold text-white">{{ localize('quests.notice') }}</SFParagraph>
      </div>

      <div class="rounded-md border border-line bg-surface p-3.5">
        <SFHeading level="5" class="mb-3.5">{{ localize('misc.title') }}</SFHeading>
        <div class="grid grid-cols-2 gap-3.5 md:grid-cols-6">
          <SFNumber v-model="miscLevel" :label="localize.global('general.level')" :min="1" :max="999" :step="1" />
          <SFNumber v-model="miscGate" :min="0" :max="15" :step="1">
            <template #label><SFPing color="blue" /> {{ localize.global('general.buildings.underworld2') }}</template>
          </SFNumber>
          <SFNumber v-model="miscTorture" :min="0" :max="15" :step="1">
            <template #label><SFPing color="red" /> {{ localize.global('general.buildings.underworld6') }}</template>
          </SFNumber>
          <div class="hidden md:block" />
          <div class="hidden md:block" />
          <div class="hidden md:block" />

          <SFInput :model-value="miscSouls" readonly>
            <template #label><SFPing color="blue" /><SFPing color="red" /> {{ localize('misc.souls') }}</template>
          </SFInput>
        </div>
      </div>

      <div class="rounded-md border border-line bg-surface p-3.5">
        <SFHeading level="5" class="mb-3.5">{{ localize('calc.title_at') }}</SFHeading>
        <div class="grid grid-cols-2 gap-3.5">
          <SFNumber v-model="priceAtAttribute" :label="localize('calc.attribute')" :min="1" :step="1" />
          <SFInput :model-value="priceAt" :label="localize('calc.cost')" readonly />
        </div>
      </div>

      <div class="rounded-md border border-line bg-surface p-3.5">
        <SFHeading level="5" class="mb-3.5">{{ localize('calc.title_between') }}</SFHeading>
        <div class="grid grid-cols-2 gap-3.5 md:grid-cols-3">
          <SFNumber v-model="priceFrom" :label="localize('calc.from')" :min="1" :step="1" />
          <SFNumber v-model="priceTo" :label="localize('calc.to')" :min="1" :step="1" />
          <SFInput :model-value="priceBetween" :label="localize('calc.cost')" readonly />
        </div>
      </div>
    </div>

    <div v-if="visited.has('fortress')" v-show="tab === 'fortress'" role="tabpanel" class="flex flex-col gap-9 px-3.5 pt-3">
      <BuildingTable v-for="table in fortressTables" :key="table.title" v-bind="table" />
    </div>

    <div v-if="visited.has('underworld')" v-show="tab === 'underworld'" role="tabpanel" class="flex flex-col gap-9 px-3.5 pt-3">
      <BuildingTable v-for="table in underworldTables" :key="table.title" v-bind="table" />
    </div>

    <div v-if="visited.has('gold_table')" v-show="tab === 'gold_table'" role="tabpanel" class="px-3.5 pt-4">
      <div class="mb-3.5 grid grid-cols-2 gap-3.5">
        <SFButton variant="outline" size="sm" @click="copyGoldTable(false)">
          <SFIcon name="copy" />
          {{ localize('gold_table.copy') }}
        </SFButton>
        <SFButton variant="outline" size="sm" @click="copyGoldTable(true)">
          <SFIcon name="copy" />
          {{ localize('gold_table.copy_comma') }}
        </SFButton>
      </div>
      <SFTable dense>
        <template #header>
          <SFTableRow>
            <SFTableHeader v-for="column in goldTableColumns" :key="column" align="center" style="width: 20%">
              {{ column }}
            </SFTableHeader>
          </SFTableRow>
        </template>
        <tr v-for="row in goldTableRows" :key="row[0]" class="group/row">
          <td v-for="(cell, index) in row" :key="index" class="border-t border-line px-2 py-1.5 text-center group-first/row:border-t-0">{{ cell }}</td>
        </tr>
      </SFTable>
    </div>

    <template #footer-right>
      <PageFooterLinks />
    </template>
  </Page>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import SFNumber from '@library/SFNumber.vue'
import SFParagraph from '@library/SFParagraph.vue'
import SFPing from '@library/SFPing.vue'
import SFSelect from '@library/SFSelect.vue'
import SFTable from '@library/SFTable.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import SFTabs from '@library/SFTabs.vue'
import { type SelectOption } from '@utils/components'
import { formatSpacedNumber } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { useGameSynchronization } from '@utils/synchronization'
import { copyElement } from '@utils/utils'
import BuildingTable from './components/BuildingTable.vue'
import { type PlayerModel } from '~/core/models/player'
import { SELF_PROFILE_WITH_GROUP } from '~/core/profiles'
import { DatabaseManager } from '~/data/database-manager'
import CharacterSynchronization from '~/integration/CharacterSynchronization.vue'
import StatisticsIntegration from '~/integration/StatisticsIntegration.vue'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import { ACADEMY, ARCHERY, BARRACKS, buildTime, EXTRACTOR, FORTRESS, GATE, gemTime, GEMMINE, GEMTIME, GLADIATOR_TRAINER, GOBLIN_PIT, GOLD_PIT, HEART, KEEPER, KNIGHTS, MAGES, QUARRY, QUARTERS, SMITHY, TIME_MACHINE, TORTURE_CHAMBER, TREASURY, TROLL_BLOCK, WALL, WOODCUTTER } from '~/playa/buildings'
import { Calculations } from '~/playa/calculations'

defineOptions({
  name: 'AttributesPage'
})

type TabName = 'gold_experience' | 'fortress' | 'underworld' | 'gold_table'

type BuildingTableData = {
  title: string
  columns: { label: string; width?: string }[]
  rows: string[][]
}

type CellGenerator = (level: number, ...values: number[]) => string | number

const localize = useLocalize('attributes')

const tab = ref<TabName>('gold_experience')

// Tabs are built on first open, the gold table alone has 3156 rows
const visited = ref(new Set<TabName>([tab.value]))

const goldTableRows = shallowRef<string[][]>([])

const fortressLevel = ref<number | null>(null)
const quartersLevel = ref<number | null>(null)

const goldLevel = ref<number | null>(null)
const goldGuild = ref<number | null>(null)
const goldTower = ref<number | null>(null)
const goldMine = ref<number | null>(null)
const goldPit = ref<number | null>(null)
const goldRunes = ref<number | null>(null)
const goldEvent = ref(0)

const experienceLevel = ref<number | null>(null)
const experienceHydra = ref<number | null>(null)
const experienceAcademy = ref<number | null>(null)
const experienceEvent = ref(0)

const rewardLevel = ref<number | null>(null)
const rewardFortress = ref<number | null>(null)
const rewardExtractor = ref<number | null>(null)
const rewardFortressEvent = ref(0)
const rewardForgeEvent = ref(0)
const rewardArcaneMagnet = ref(0)

const expeditionLevel = ref<number | null>(null)
const expeditionMount = ref(0)
const expeditionThirst = ref<number | null>(25)
const expeditionBook = ref<number | null>(null)
const expeditionGuildExperience = ref<number | null>(null)
const expeditionExperienceRune = ref<number | null>(null)
const expeditionExperienceScroll = ref(0)
const expeditionStars = ref<number | null>(null)
const expeditionTower = ref<number | null>(null)
const expeditionGuildGold = ref<number | null>(null)
const expeditionGoldRune = ref<number | null>(null)
const expeditionGoldScroll = ref(0)
const expeditionExperienceEvent = ref(0)
const expeditionGoldEvent = ref(0)

const questLevel = ref<number | null>(null)
const questBook = ref<number | null>(null)
const questGuildExperience = ref<number | null>(null)
const questExperienceRune = ref<number | null>(null)
const questExperienceScroll = ref(0)
const questTower = ref<number | null>(null)
const questGuildGold = ref<number | null>(null)
const questGoldRune = ref<number | null>(null)
const questGoldScroll = ref(0)

const miscLevel = ref<number | null>(null)
const miscGate = ref<number | null>(null)
const miscTorture = ref<number | null>(null)

const priceAtAttribute = ref<number | null>(null)
const priceFrom = ref<number | null>(null)
const priceTo = ref<number | null>(null)

const gameFields = [
  ...[fortressLevel, quartersLevel],
  ...[goldLevel, goldGuild, goldTower, goldMine, goldPit, goldRunes],
  ...[experienceLevel, experienceHydra, experienceAcademy],
  ...[rewardLevel, rewardFortress, rewardExtractor],
  ...[expeditionLevel, expeditionMount, expeditionBook, expeditionGuildExperience, expeditionExperienceRune, expeditionExperienceScroll, expeditionTower, expeditionGuildGold, expeditionGoldRune, expeditionGoldScroll],
  ...[questLevel, questBook, questGuildExperience, questExperienceRune, questExperienceScroll, questTower, questGuildGold, questGoldRune, questGoldScroll],
  ...[miscGate, miscTorture]
]

const synchronization = useGameSynchronization({
  snapshot: (player) => [player.Identifier, readValues(player)],
  onChange: fillFromPlayer,
  fields: () => gameFields.map((field) => field.value)
})

const tabOptions = computed<SelectOption<TabName>[]>(() => [
  { value: 'gold_experience', label: localize('tabs.gold_exp') },
  { value: 'fortress', label: localize('tabs.fortress') },
  { value: 'underworld', label: localize('tabs.underworld') },
  { value: 'gold_table', label: localize('tabs.gold_table') }
])

const yesNoOptions = computed<SelectOption<number>[]>(() => [
  { value: 0, label: localize.global('general.no') },
  { value: 1, label: localize.global('general.yes') }
])

const mountOptions = computed<SelectOption<number>[]>(() => [
  { value: 0, label: localize.global('general.none') },
  { value: 1, label: localize('expeditions.mount.pig') },
  { value: 2, label: localize('expeditions.mount.wolf') },
  { value: 3, label: localize('expeditions.mount.raptor') },
  { value: 4, label: localize('expeditions.mount.griffin') }
])

const goldTableColumns = computed(() => [localize('gold_table.level'), localize('gold_table.price'), localize('gold_table.curve'), localize('gold_table.mount'), localize('gold_table.guard')])

const characterLevel = computed(() => clamp(fortressLevel.value ?? 0, 1, 999))
const quarters = computed(() => clamp(quartersLevel.value ?? 0, 0, 15))

const goldTouched = useTouched([goldLevel, goldGuild, goldTower, goldMine, goldPit, goldRunes, goldEvent])
const experienceTouched = useTouched([experienceLevel, experienceHydra, experienceAcademy, experienceEvent])
const rewardTouched = useTouched([rewardLevel, rewardFortress, rewardExtractor, rewardFortressEvent, rewardForgeEvent, rewardArcaneMagnet])
const expeditionTouched = useTouched([
  expeditionLevel,
  expeditionMount,
  expeditionThirst,
  expeditionBook,
  expeditionGuildExperience,
  expeditionExperienceRune,
  expeditionExperienceScroll,
  expeditionStars,
  expeditionTower,
  expeditionGuildGold,
  expeditionGoldRune,
  expeditionGoldScroll,
  expeditionExperienceEvent,
  expeditionGoldEvent
])
const questTouched = useTouched([questLevel, questBook, questGuildExperience, questExperienceRune, questExperienceScroll, questTower, questGuildGold, questGoldRune, questGoldScroll])
const priceAtTouched = useTouched([priceAtAttribute])
const priceBetweenTouched = useTouched([priceFrom, priceTo])

const gold = computed(() => {
  const level = clamp(goldLevel.value ?? 0, 1, 999)
  const guild = clamp(goldGuild.value ?? 0, 0, 200)
  const tower = clamp(goldTower.value ?? 0, 0, 100)
  // The gem value multiplier stops rising at gem mine 14, higher levels are worth the same
  const mine = Math.min(clamp(goldMine.value ?? 0, 1, 100), 14)
  const runes = clamp(goldRunes.value ?? 0, 0, 5)
  const pit = clamp(goldPit.value ?? 0, 1, 100)
  const isEvent = goldEvent.value === 1
  const diceMultiplier = isEvent ? 5 : 1
  const task = Calculations.goldTask(level)

  const [capacity, hourly, time] = getGoldPitValues(level, pit)

  return blankUnless(goldTouched.value, {
    reward: formatValue(Calculations.goldEnvironmentalReward(level)),
    guard: formatValue(Calculations.goldGuardDuty(level, tower, guild, isEvent)),
    dailyTasks: formatValue(16 * task),
    eventTasksLarge: formatValue(32 * task),
    eventTasksSmall: formatValue(8 * task),
    eventTasksChristmas: formatValue(6 * task),
    petFood: formatValue(Calculations.goldPetFood(level)),
    scroll: formatValue(Calculations.goldWitchScroll(level)),
    witchPotion: formatValue(Calculations.goldWitchPotion(level)),
    reroll: formatValue(Calculations.goldFortressReroll(level)),
    arena: formatValue(Calculations.goldArena(level)),
    arenaScroll: formatValue(Calculations.goldArena(level, true)),
    towerEnemy: formatValue(Calculations.goldTowerEnemy(level)),
    twisterEnemy: formatValue(Calculations.goldTwisterEnemy(level)),
    dice1: formatValue(diceMultiplier * Calculations.goldDice(level, 0)),
    dice2: formatValue(diceMultiplier * Calculations.goldDice(level, 1)),
    dice3: formatValue(diceMultiplier * Calculations.goldDice(level, 2)),
    gem1: formatValue(Calculations.goldGem(level, mine, 0)),
    gem2: formatValue(Calculations.goldGem(level, mine, 1)),
    gem3: formatValue(Calculations.goldGem(level, mine, 2)),
    potion10: formatValue(Calculations.goldPotionCost(level, runes, 0)),
    potion15: formatValue(Calculations.goldPotionCost(level, runes, 1)),
    potion25: formatValue(Calculations.goldPotionCost(level, runes, 2)),
    lifePotion: formatValue(Calculations.goldLifePotionCost(level, runes)),
    lifePotionGold: formatValue(Calculations.goldLifePotionShroomlessCost(level, runes)),
    hourglass1: formatValue(Calculations.goldHourglassCost(level, runes)),
    hourglass10: formatValue(Calculations.goldHourglassPackCost(level, runes)),
    bar1: formatValue(Calculations.goldCalendarBar(level)),
    bar3: formatValue(Calculations.goldCalendarBars(level)),
    capacity: formatSpacedNumber(capacity),
    hourly: formatValue(hourly),
    time: formatFancyTime(time)
  })
})

const experience = computed(() => {
  const level = clamp(experienceLevel.value ?? 0, 1, 999)
  const hydra = clamp(experienceHydra.value ?? 0, 0, 20)
  const academy = clamp(experienceAcademy.value ?? 0, 1, 20)

  const multiplier = experienceEvent.value === 1 ? 2 : 1

  const [hourly, capacity, time] = getAcademyValues(level, academy)

  const calendar3 = Calculations.experienceCalendar(level, 2)

  return blankUnless(experienceTouched.value, {
    next: formatSpacedNumber(Calculations.experienceNextLevel(level)),
    daily: formatSpacedNumber(multiplier * Calculations.experienceSecretMission(level, hydra)),
    arena: formatSpacedNumber(multiplier * Calculations.experienceArena(level)),
    guildFight: formatSpacedNumber(Calculations.experienceGuildFight(level)),
    dailyTasks: formatSpacedNumber(multiplier * Calculations.experienceDailyTask(level)),
    hourly: formatSpacedNumber(hourly),
    capacity: formatSpacedNumber(capacity),
    time: formatFancyTime(time),
    wheel1: formatSpacedNumber(multiplier * Calculations.experienceWheelBook(level)),
    wheel2: formatSpacedNumber(multiplier * Calculations.experienceWheelBooks(level)),
    calendar1: formatSpacedNumber(Calculations.experienceCalendar(level, 0)),
    calendar2: formatSpacedNumber(Calculations.experienceCalendar(level, 1)),
    calendar3: formatSpacedNumber(calendar3),
    dungeon: formatSpacedNumber(calendar3),
    habitat: formatSpacedNumber(Calculations.experiencePetHabitat(level)),
    twister: formatSpacedNumber(Calculations.experienceTwisterEnemy(level))
  })
})

const wheelValues = computed(() => {
  const level = clamp(rewardLevel.value ?? 0, 1, 999)
  const fortress = FORTRESS[clamp(rewardFortress.value ?? 0, 1, 20) - 1]
  const extractor = EXTRACTOR[clamp(rewardExtractor.value ?? 0, 1, 15) - 1]
  const fortressMultiplier = rewardFortressEvent.value === 1 ? 2 : 1
  const forgeMultiplier = rewardForgeEvent.value === 1 ? 2 : 1

  return {
    wood: fortressMultiplier * Calculations.resourceWheel(fortress[2]),
    stone: fortressMultiplier * Calculations.resourceWheel(fortress[3]),
    arcane: forgeMultiplier * Calculations.arcaneWheel(level),
    // Two hours of the Soul Extractor
    souls: 2 * extractor[1]
  }
})

const wheelRewards = computed(() =>
  blankUnless(rewardTouched.value, {
    wood: formatSpacedNumber(wheelValues.value.wood),
    stone: formatSpacedNumber(wheelValues.value.stone),
    arcane: formatSpacedNumber(Math.trunc(wheelValues.value.arcane)),
    souls: formatSpacedNumber(wheelValues.value.souls)
  })
)

const diceRewards = computed(() =>
  [0, 1, 2].map((dices) => ({
    count: dices + 3,
    ...blankUnless(rewardTouched.value, {
      wood: formatSpacedNumber(Calculations.resourceDice(wheelValues.value.wood, dices)),
      stone: formatSpacedNumber(Calculations.resourceDice(wheelValues.value.stone, dices)),
      arcane: formatSpacedNumber(Calculations.resourceDice((rewardArcaneMagnet.value === 1 ? 1.1 : 1) * wheelValues.value.arcane, dices)),
      souls: formatSpacedNumber(Calculations.soulsDice(wheelValues.value.souls, dices)),
      hourglasses: String(5 * Math.pow(5, dices))
    })
  }))
)

const expedition = computed(() => {
  const level = clamp(expeditionLevel.value ?? 0, 1, 999)
  const guildExperience = clamp(expeditionGuildExperience.value ?? 0, 0, 200)
  const guildGold = clamp(expeditionGuildGold.value ?? 0, 0, 200)
  const book = clamp(expeditionBook.value ?? 0, 0, 100)
  const tower = clamp(expeditionTower.value ?? 0, 0, 100)
  const experienceRune = clamp(expeditionExperienceRune.value ?? 0, 0, 10)
  const goldRune = clamp(expeditionGoldRune.value ?? 0, 0, 50)
  const stars = clamp(expeditionStars.value ?? 0, 0, 3)
  const mount = clamp(expeditionMount.value, 0, 4)

  const thirstMultiplier = clamp(expeditionThirst.value ?? 0, 0, 100) / 25
  const experienceMultiplier = expeditionExperienceEvent.value === 1 ? 2 : 1

  const experienceValue = thirstMultiplier * experienceMultiplier * Calculations.experienceExpedition(level, book, guildExperience, experienceRune, expeditionExperienceScroll.value === 1, stars, mount)
  const goldValue = thirstMultiplier * Calculations.goldExpedition(level, tower, guildGold, goldRune, expeditionGoldScroll.value === 1, mount, expeditionGoldEvent.value === 1)

  return blankUnless(expeditionTouched.value, {
    experience: formatSpacedNumber(experienceValue),
    gold: formatValue(goldValue),
    goldChest: formatValue(goldValue / 5),
    goldMid: formatValue(goldValue / 10)
  })
})

const quest = computed(() => {
  const level = clamp(questLevel.value ?? 0, 1, 999)
  const guildExperience = clamp(questGuildExperience.value ?? 0, 0, 200)
  const guildGold = clamp(questGuildGold.value ?? 0, 0, 200)
  const book = clamp(questBook.value ?? 0, 0, 100)
  const tower = clamp(questTower.value ?? 0, 0, 100)
  const experienceRune = clamp(questExperienceRune.value ?? 0, 0, 10)
  const goldRune = clamp(questGoldRune.value ?? 0, 0, 50)

  const experienceScroll = questExperienceScroll.value === 1 ? 1.1 : 1
  const goldScroll = questGoldScroll.value === 1 ? 1.1 : 1

  return blankUnless(questTouched.value, {
    experienceMin: formatSpacedNumber(experienceScroll * Calculations.experienceQuestMin(level, book, guildExperience, experienceRune)),
    experienceMax: formatSpacedNumber(experienceScroll * Calculations.experienceQuestMax(level, book, guildExperience, experienceRune)),
    goldMin: formatValue(goldScroll * Calculations.goldQuestMin(level, tower, guildGold, goldRune)),
    goldMax: formatValue(goldScroll * Calculations.goldQuestMax(level, tower, guildGold, goldRune))
  })
})

const miscSouls = computed(() => {
  if (miscLevel.value === null) return ''

  const level = clamp(miscLevel.value, 1, 999)
  const gate = clamp(miscGate.value ?? 0, 0, 15)
  const torture = clamp(miscTorture.value ?? 0, 0, 15)

  return formatValue(Calculations.souls(level, gate, torture))
})

const priceAt = computed(() => {
  const attribute = clamp(priceAtAttribute.value ?? 0, 1, Infinity)

  return priceAtTouched.value ? formatCost(Calculations.goldAttributeCost(attribute - 1)) : ''
})

const priceBetween = computed(() => {
  const from = clamp(priceFrom.value ?? 0, 1, Infinity)
  const to = clamp(priceTo.value ?? 0, from, Infinity)

  return priceBetweenTouched.value ? formatCost(Calculations.goldAttributeTotalCost(to - 1) - Calculations.goldAttributeTotalCost(from - 1)) : ''
})

const underworldTables = computed<BuildingTableData[]>(() => [
  {
    title: localize.global('general.buildings.underworld1'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '15%' },
      { label: localize.global('general.gold'), width: '15%' },
      { label: localize.global('general.souls'), width: '15%' },
      { label: '', width: '45%' }
    ],
    rows: buildRows(HEART, [(level) => (level === 1 ? 0 : formatTableNumber(level * 1000)), (level, souls) => formatTableNumber(souls), () => ''])
  },
  {
    title: localize.global('general.buildings.underworld2'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '15%' },
      { label: localize.global('general.gold'), width: '15%' },
      { label: localize.global('general.souls'), width: '15%' },
      { label: localize.global('general.buildings.lure_count'), width: '10%' },
      { label: localize.global('general.buildings.lure_bonus'), width: '10%' },
      { label: '', width: '25%' }
    ],
    rows: buildRows(GATE, [(level) => formatTableNumber(level * 500), (level, souls) => formatTableNumber(souls), (level) => Math.min(5, level), (level) => `${100 + Math.max(0, (level - 5) * 20)} %`, () => ''])
  },
  {
    title: localize.global('general.buildings.underworld4'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '15%' },
      { label: localize.global('general.gold'), width: '13%' },
      { label: localize.global('general.souls'), width: '13%' },
      { label: localize.global('general.buildings.hourly'), width: '12%' },
      { label: localize.global('general.buildings.capacity'), width: '12%' },
      { label: localize.global('general.buildings.full'), width: '12%' },
      { label: localize.global('general.buildings.storage'), width: '13%' }
    ],
    rows: buildRows(EXTRACTOR, [
      (level) => formatTableNumber(level * 250),
      (level, souls) => formatTableNumber(souls),
      (level, souls, hourly) => formatTableNumber(hourly),
      (level, souls, hourly, storage) => formatTableNumber(storage),
      (level, souls, hourly, storage) => formatFancyTime((3600000 * storage) / hourly),
      (level, souls, hourly, storage, capacity) => formatTableNumber(capacity)
    ])
  },
  {
    title: localize.global('general.buildings.underworld5'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '15%' },
      { label: localize.global('general.gold'), width: '15%' },
      { label: localize.global('general.souls'), width: '15%' },
      { label: localize.global('general.buildings.goblins'), width: '15%' },
      { label: '', width: '30%' }
    ],
    rows: buildRows(GOBLIN_PIT, [(level) => formatTableNumber(level * 400), (level, souls) => formatTableNumber(souls), (level, souls, goblins) => goblins, () => ''])
  },
  {
    title: localize.global('general.buildings.underworld6'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '15%' },
      { label: localize.global('general.gold'), width: '15%' },
      { label: localize.global('general.souls'), width: '15%' },
      { label: localize.global('general.buildings.lure_bonus'), width: '15%' },
      { label: '', width: '30%' }
    ],
    rows: buildRows(TORTURE_CHAMBER, [(level) => formatTableNumber(level * 660), (level, souls) => formatTableNumber(souls), (level) => `${100 + level * 10} %`, () => ''])
  },
  {
    title: localize.global('general.buildings.underworld7'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '15%' },
      { label: localize.global('general.gold'), width: '15%' },
      { label: localize.global('general.souls'), width: '15%' },
      { label: localize.global('general.buildings.critical_bonus'), width: '15%' },
      { label: '', width: '30%' }
    ],
    rows: buildRows(GLADIATOR_TRAINER, [(level) => formatTableNumber(level * 700), (level, souls) => formatTableNumber(souls), (level) => `${100 + level * 5} %`, () => ''])
  },
  {
    title: localize.global('general.buildings.underworld8'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '15%' },
      { label: localize.global('general.gold'), width: '15%' },
      { label: localize.global('general.souls'), width: '15%' },
      { label: localize.global('general.buildings.trolls'), width: '15%' },
      { label: '', width: '30%' }
    ],
    rows: buildRows(TROLL_BLOCK, [(level) => formatTableNumber(level * 990), (level, souls) => formatTableNumber(souls), (level, souls, trolls) => trolls, () => ''])
  },
  {
    title: localize.global('general.buildings.underworld9'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '15%' },
      { label: localize.global('general.gold'), width: '15%' },
      { label: localize.global('general.souls'), width: '15%' },
      { label: localize.global('general.buildings.thirst_free'), width: '15%' },
      { label: localize.global('general.buildings.thirst_usable'), width: '15%' },
      { label: localize.global('general.buildings.capacity'), width: '15%' }
    ],
    rows: buildRows(TIME_MACHINE, [(level) => formatTableNumber(level * 10000), (level, souls) => formatTableNumber(souls), (level) => getThirst(level), (level) => 4 * getThirst(level), (level) => 100 * getThirst(level)])
  },
  {
    title: localize.global('general.buildings.underworld10'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '15%' },
      { label: localize.global('general.gold'), width: '15%' },
      { label: localize.global('general.souls'), width: '15%' },
      { label: '', width: '45%' }
    ],
    rows: buildRows(KEEPER, [(level) => formatTableNumber(level * 1500), (level, souls) => formatTableNumber(souls), () => ''])
  },
  {
    title: localize.global('general.buildings.underworld3'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '15%' },
      { label: localize.global('general.gold'), width: '15%' },
      { label: localize.global('general.souls'), width: '15%' },
      { label: localize.global('general.buildings.capacity'), width: '15%' },
      { label: localize.global('general.buildings.hourly'), width: '15%' },
      { label: localize.global('general.buildings.full'), width: '15%' }
    ],
    rows: buildRows(
      GOLD_PIT,
      [
        (level) => formatTableNumber(level > 15 ? 10e6 : level * 1000),
        (level, souls) => formatTableNumber(souls),
        (level) => formatSpacedNumber(getGoldPitValues(characterLevel.value, level)[0]),
        (level) => formatSpacedNumber(getGoldPitValues(characterLevel.value, level)[1]),
        (level) => formatFancyTime(getGoldPitValues(characterLevel.value, level)[2])
      ],
      { underworld: true }
    )
  }
])

const fortressTables = computed<BuildingTableData[]>(() => [
  {
    title: localize.global('general.buildings.fortress1'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '15%' },
      { label: localize.global('general.gold'), width: '15%' },
      { label: localize.global('general.wood'), width: '15%' },
      { label: localize.global('general.stone'), width: '15%' },
      { label: localize.global('general.wood_cap'), width: '15%' },
      { label: localize.global('general.stone_cap'), width: '15%' }
    ],
    rows: buildRows(FORTRESS, [(level) => formatTableNumber(level * 10), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level, wood, stone, maxWood) => formatTableNumber(maxWood), (level, wood, stone, maxWood, maxStone) => formatTableNumber(maxStone)])
  },
  {
    title: localize.global('general.buildings.fortress2'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '10%' },
      { label: localize.global('general.buildings.fortress1'), width: '10%' },
      { label: localize.global('general.gold'), width: '10%' },
      { label: localize.global('general.wood'), width: '10%' },
      { label: localize.global('general.stone'), width: '10%' },
      { label: localize.global('general.reduction'), width: '10%' },
      { label: '', width: '30%' }
    ],
    rows: buildRows(QUARTERS, [(level) => level, (level) => formatTableNumber(level * 5), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level) => `${level * 5} %`, () => ''])
  },
  {
    title: localize.global('general.buildings.fortress3'),
    columns: productionColumns(),
    rows: buildRows(WOODCUTTER, [
      (level) => level,
      (level) => formatTableNumber(level * 2),
      (level, wood) => formatTableNumber(wood),
      (level, wood, stone) => formatTableNumber(stone),
      (level, wood, stone, capacity, hourly) => formatTableNumber(hourly),
      (level, wood, stone, capacity) => formatTableNumber(capacity),
      (level, wood, stone, capacity, hourly) => formatFancyTime((3600000 * capacity) / hourly),
      () => ''
    ])
  },
  {
    title: localize.global('general.buildings.fortress4'),
    columns: productionColumns(),
    rows: buildRows(QUARRY, [
      (level) => level,
      (level) => formatTableNumber(level * 3),
      (level, wood) => formatTableNumber(wood),
      (level, wood, stone) => formatTableNumber(stone),
      (level, wood, stone, capacity, hourly) => formatTableNumber(hourly),
      (level, wood, stone, capacity) => formatTableNumber(capacity),
      (level, wood, stone, capacity, hourly) => formatFancyTime((3600000 * capacity) / hourly),
      () => ''
    ])
  },
  {
    title: localize.global('general.buildings.fortress5'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '10%' },
      { label: localize.global('general.buildings.fortress1'), width: '10%' },
      { label: localize.global('general.gold'), width: '10%' },
      { label: localize.global('general.wood'), width: '10%' },
      { label: localize.global('general.stone'), width: '10%' },
      { label: `${localize.global('general.gem')} ${localize.global('general.gold')}`, width: '10%' },
      { label: `${localize.global('general.gem')} ${localize.global('general.wood')}`, width: '10%' },
      { label: `${localize.global('general.gem')} ${localize.global('general.stone')}`, width: '10%' },
      { label: `${localize.global('general.gem')} ${localize.global('general.time')}`, width: '10%' }
    ],
    rows: [
      ...buildRows(GEMMINE, [
        (level) => Math.min(20, Math.max(3, level)),
        (level) => formatTableNumber(level > 20 ? 10e6 : level * 15),
        (level, wood) => formatTableNumber(wood),
        (level, wood, stone) => formatTableNumber(stone),
        (level) => formatTableNumber(Math.min(3000, level * 150)),
        (level, wood, stone, gemWood) => formatTableNumber(gemWood),
        (level, wood, stone, gemWood, gemStone) => formatTableNumber(gemStone),
        (level) => formatFancyTime(gemTime(GEMTIME[Math.min(19, level - 1)] * 60000, quarters.value))
      ]),
      ['...', '...', '...', '...', '...', '...', '...', '...', '...', '...'],
      ['100', formatFancyTime(buildTime(100, quarters.value)), '20', formatSpacedNumber(10e6), formatSpacedNumber(300e6), formatSpacedNumber(100e6), formatSpacedNumber(3000), formatSpacedNumber(4.5e6), formatSpacedNumber(1.5e6), formatFancyTime(gemTime(90000000, quarters.value))]
    ]
  },
  {
    title: localize.global('general.buildings.fortress6'),
    columns: productionColumns(),
    rows: buildRows(ACADEMY, [
      (level) => Math.max(6, level),
      (level) => formatTableNumber(level * 7),
      (level, wood) => formatTableNumber(wood),
      (level, wood, stone) => formatTableNumber(stone),
      (level) => formatSpacedNumber(getAcademyValues(characterLevel.value, level)[0]),
      (level) => formatSpacedNumber(getAcademyValues(characterLevel.value, level)[1]),
      (level) => formatFancyTime(getAcademyValues(characterLevel.value, level)[2]),
      () => ''
    ])
  },
  {
    title: localize.global('general.buildings.fortress7'),
    columns: unitColumns(localize.global('general.buildings.archers')),
    rows: buildRows(ARCHERY, [(level) => Math.max(5, level), (level) => formatTableNumber(level * 5), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level) => level * 2, () => ''])
  },
  {
    title: localize.global('general.buildings.fortress8'),
    columns: unitColumns(localize.global('general.buildings.warriors')),
    rows: buildRows(BARRACKS, [(level) => Math.max(4, level), (level) => formatTableNumber(level * 5), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level) => level * 3, () => ''])
  },
  {
    title: localize.global('general.buildings.fortress9'),
    columns: unitColumns(localize.global('general.buildings.mages')),
    rows: buildRows(MAGES, [(level) => Math.max(7, level), (level) => formatTableNumber(level * 6), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level) => level, () => ''])
  },
  {
    title: localize.global('general.buildings.fortress10'),
    columns: unitColumns(localize.global('general.buildings.backpack_size')),
    rows: [
      ...buildRows(TREASURY, [(level) => Math.max(2, level), (level) => formatTableNumber(Math.min(level, 15) * 25), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level) => 5 + level, () => '']),
      ['...', '...', '...', '...', '...', '...', '...', ''],
      ['45', formatFancyTime(buildTime(15, quarters.value)), '20', formatSpacedNumber(3750), formatSpacedNumber(5760000), formatSpacedNumber(1872000), '50', '']
    ]
  },
  {
    title: localize.global('general.buildings.fortress11'),
    columns: [
      { label: localize.global('general.level'), width: '10%' },
      { label: localize.global('general.buildings.time'), width: '10%' },
      { label: localize.global('general.buildings.fortress1'), width: '10%' },
      { label: localize.global('general.gold'), width: '10%' },
      { label: localize.global('general.wood'), width: '10%' },
      { label: localize.global('general.stone'), width: '10%' },
      { label: '', width: '40%' }
    ],
    rows: buildRows(SMITHY, [(level) => Math.max(7, level), (level) => formatTableNumber(level * 4), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), () => ''])
  },
  {
    title: localize.global('general.buildings.fortress12'),
    columns: unitColumns(`${localize.global('general.fight')} ${localize.global('general.level')}`),
    rows: buildRows(WALL, [(level) => Math.max(4, level), (level) => formatTableNumber(level * 15), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level, wood, stone, fightLevel) => fightLevel, () => ''])
  },
  {
    title: localize.global('general.buildings.knights'),
    columns: [{ label: localize.global('general.level') }, { label: localize.global('general.buildings.fortress1') }, { label: localize.global('general.wood') }, { label: localize.global('general.stone') }],
    rows: buildRows(KNIGHTS, [(level) => level, (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone)], { time: false })
  }
])

watch(tab, (value) => {
  visited.value.add(value)

  if (value === 'gold_table' && goldTableRows.value.length === 0) {
    goldTableRows.value = buildGoldTableRows()
  }

  window.scrollTo(0, 0)
})

function readValues(player: PlayerModel) {
  const group = player.Group.Group
  const raidBonus = 2 * Math.min(group?.Raid ?? 0, 50)

  return {
    level: player.Level,
    guildGold: (group?.TotalTreasure ?? 0) + raidBonus,
    guildExperience: (group?.TotalInstructor ?? 0) + raidBonus,
    hydra: group?.Hydra ?? 0,
    tower: Math.max(0, player.Dungeons.Tower),
    book: Math.min(Math.round(100 * player.BookPercentage), 100),
    mount: Math.min(player.Mount, 4),
    fortress: player.Fortress.Fortress || null,
    extractor: player.Underworld?.Extractor || null,
    gemMine: player.Fortress.GemMine || null,
    academy: player.Fortress.Academy || null,
    quarters: player.Fortress.LaborerQuarters,
    goldPit: player.Underworld?.GoldPit || null,
    gate: player.Underworld?.Gate ?? null,
    torture: player.Underworld?.Torture ?? null,
    qualityRune: player.Runes.Quality,
    goldRune: player.Runes.Gold,
    experienceRune: player.Runes.XP,
    experienceScroll: player.Items.Head.HasEnchantment ? 1 : 0,
    goldScroll: player.Items.Ring.HasEnchantment ? 1 : 0
  }
}

function fillFromPlayer(player: PlayerModel) {
  const values = readValues(player)

  fortressLevel.value = values.level
  quartersLevel.value = values.quarters

  goldLevel.value = values.level
  goldGuild.value = values.guildGold
  goldTower.value = values.tower
  goldMine.value = values.gemMine
  goldPit.value = values.goldPit
  goldRunes.value = values.qualityRune

  experienceLevel.value = values.level
  experienceHydra.value = values.hydra
  experienceAcademy.value = values.academy

  rewardLevel.value = values.level
  rewardFortress.value = values.fortress
  rewardExtractor.value = values.extractor

  expeditionLevel.value = values.level
  expeditionMount.value = values.mount
  expeditionBook.value = values.book
  expeditionGuildExperience.value = values.guildExperience
  expeditionExperienceRune.value = values.experienceRune
  expeditionExperienceScroll.value = values.experienceScroll
  expeditionTower.value = values.tower
  expeditionGuildGold.value = values.guildGold
  expeditionGoldRune.value = values.goldRune
  expeditionGoldScroll.value = values.goldScroll

  questLevel.value = values.level
  questBook.value = values.book
  questGuildExperience.value = values.guildExperience
  questExperienceRune.value = values.experienceRune
  questExperienceScroll.value = values.experienceScroll
  questTower.value = values.tower
  questGuildGold.value = values.guildGold
  questGoldRune.value = values.goldRune
  questGoldScroll.value = values.goldScroll

  miscGate.value = values.gate
  miscTorture.value = values.torture
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function useTouched(sources: Ref<unknown>[]) {
  const touched = ref(false)

  watch(sources, () => {
    touched.value = true
  })

  return touched
}

function blankUnless<TValues extends Record<string, string>>(touched: boolean, values: TValues) {
  return touched ? values : (Object.fromEntries(Object.keys(values).map((key) => [key, ''])) as TValues)
}

function roundShort(value: number) {
  return Math.ceil(value * 100) / 100
}

function formatValue(value: number) {
  return value >= 999 ? formatSpacedNumber(value) : String(roundShort(value))
}

// Non-breaking space, so a number never wraps
function formatTableNumber(value: number) {
  return formatSpacedNumber(value, ' ')
}

function formatCost(value: number) {
  return value >= 10 ? formatSpacedNumber(value) : String(roundShort(value))
}

function formatFancyTime(duration: number) {
  const value = Math.ceil(duration)

  const days = Math.trunc(value / (1000 * 60 * 60 * 24))
  const hours = Math.trunc((value % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutes = Math.trunc((value % (1000 * 60 * 60)) / (1000 * 60))
  const seconds = Math.trunc((value % (1000 * 60)) / 1000)

  if (days > 100) {
    return '-'
  }

  const parts = [days > 0 ? `${days}d` : '', hours > 0 ? `${hours}h` : '', minutes > 0 ? `${minutes}m` : '', seconds > 0 ? `${seconds}s` : '']

  return parts
    .filter((part) => part)
    .slice(0, 2)
    .join(' ')
}

function getAcademyValues(level: number, academy: number) {
  const hourly = Calculations.experienceAcademyHourly(level, academy)
  const capacity = Calculations.experienceAcademyCapacity(level, academy)

  return [hourly, capacity, (capacity / hourly) * 3600000]
}

function getGoldPitValues(level: number, pit: number) {
  const hourly = Calculations.goldPitHourly(level, pit)
  const capacity = Calculations.goldPitCapacity(level, pit)

  return [capacity, hourly, (3600000 * capacity) / hourly]
}

function getThirst(level: number) {
  return level > 10 ? 10 + (level - 10) * 2 : level
}

function productionColumns() {
  return [
    { label: localize.global('general.level'), width: '10%' },
    { label: localize.global('general.buildings.time'), width: '10%' },
    { label: localize.global('general.buildings.fortress1'), width: '10%' },
    { label: localize.global('general.gold'), width: '10%' },
    { label: localize.global('general.wood'), width: '10%' },
    { label: localize.global('general.stone'), width: '10%' },
    { label: localize.global('general.buildings.hourly'), width: '10%' },
    { label: localize.global('general.buildings.capacity'), width: '10%' },
    { label: localize.global('general.buildings.full'), width: '10%' },
    { label: '', width: '10%' }
  ]
}

function unitColumns(label: string) {
  return [
    { label: localize.global('general.level'), width: '10%' },
    { label: localize.global('general.buildings.time'), width: '10%' },
    { label: localize.global('general.buildings.fortress1'), width: '10%' },
    { label: localize.global('general.gold'), width: '10%' },
    { label: localize.global('general.wood'), width: '10%' },
    { label: localize.global('general.stone'), width: '10%' },
    { label, width: '10%' },
    { label: '', width: '30%' }
  ]
}

function buildRows(data: (number | number[])[], generators: CellGenerator[], options: { time?: boolean; underworld?: boolean } = {}) {
  return data.map((entry, index) => {
    const level = index + 1
    const values = Array.isArray(entry) ? entry : [entry]
    const time = options.time === false ? [] : [formatFancyTime(buildTime(level, quarters.value, options.underworld))]

    return [String(level), ...time, ...generators.map((generator) => String(generator(level, ...values)))]
  })
}

function buildGoldTableRows() {
  const rows: string[][] = []

  for (let attribute = 0; attribute < 3155; attribute++) {
    const price = formatValue(Calculations.goldAttributeCost(attribute))

    if (attribute < 632) {
      const curve = Calculations.gold(attribute + 1)
      const mount = (Math.trunc(curve / 10) * 12) / 100

      rows.push([String(attribute + 1), price, formatValue(curve / 100), formatValue(Math.min(10e6, mount)), formatValue(mount / 3)])
    } else {
      rows.push([String(attribute + 1), price, '', '', ''])
    }
  }

  rows.push(['3156+', formatSpacedNumber(10e6), '', '', ''])

  return rows
}

function copyGoldTable(commaDecimals: boolean) {
  const transform = (value: string) => (commaDecimals ? value.replaceAll(' ', '').replaceAll('.', ',') : value.replaceAll(' ', ''))

  const head = goldTableColumns.value.map((column) => `<th>${column}</th>`).join('')
  const body = goldTableRows.value.map((row) => `<tr>${row.map((cell) => `<td>${transform(cell)}</td>`).join('')}</tr>`).join('')

  const table = document.createElement('table')
  table.innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>`

  document.body.appendChild(table)

  copyElement(table)

  document.body.removeChild(table)
}
</script>
