<template>
  <div class="fixed inset-0 flex items-center justify-center bg-black/85 p-4" :class="{ 'max-sm:p-0': isFullScreen }">
    <div
      ref="dialog-ref"
      role="dialog"
      aria-modal="true"
      :aria-label="localize.global(TITLE_KEYS[step])"
      tabindex="-1"
      class="flex max-h-full min-h-[360px] w-full flex-col justify-center-safe gap-4 overflow-y-auto rounded-lg bg-tint p-5 text-body shadow-xl backdrop-blur-md outline-none"
      :class="[WIDTH_CLASSES[step] ?? 'max-w-[400px]', { 'max-sm:h-full max-sm:justify-start max-sm:gap-3 max-sm:rounded-none max-sm:p-4': isFullScreen }]"
    >
      <iframe ref="iframe-ref" title="Endpoint" tabindex="-1" aria-hidden="true" class="pointer-events-none fixed opacity-0" />

      <form v-if="step === 'login'" class="flex flex-1 flex-col gap-4" @submit.prevent="submit">
        <SFHeading level="3" class="border-b border-line pb-2 text-center">{{ localize('login') }}</SFHeading>
        <SFInput ref="username-ref" v-model="username" :label="localize('username')" name="username" autocomplete="username" />
        <SFInput ref="password-ref" v-model="password" :label="localize('password')" name="password" type="password" autocomplete="current-password" />
        <SFCheckbox v-if="Store.isPermanent()" v-model="remember" :label="localize('remember')" />
        <div class="mt-auto flex gap-2">
          <SFButton block @click="close(false)">
            {{ localize.global('dialog.shared.cancel') }}
          </SFButton>
          <SFButton variant="primary" type="submit" block :disabled="isSubmitting ? 'loading' : !isLoginValid">
            {{ localize.global('dialog.shared.continue') }}
          </SFButton>
        </div>
      </form>

      <div v-else-if="step === 'loading'" class="flex flex-col items-center gap-4">
        <img src="/res/favicon.png" alt="" width="100" class="animate-[spin_1.2s_linear_infinite] opacity-65 select-none" />
        <SFParagraph size="lg">{{ localize('step4.title') }}</SFParagraph>
      </div>

      <template v-else-if="step === 'progress'">
        <SFHeading level="5" class="text-center">{{ localize('step4.message') }}</SFHeading>
        <SFProgress :percent="percent" />
      </template>

      <template v-else-if="step === 'character'">
        <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line pb-2 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-2">
          <SFHeading level="3" class="max-sm:col-span-2">{{ localize('step7.title') }}</SFHeading>
          <div class="flex min-w-0 flex-[1_1_240px] flex-wrap items-center justify-end gap-x-4 gap-y-2 max-sm:contents">
            <SFToggleGroup :model-value="multiple ? 'multiple' : 'one'" :options="selectionOptions" variant="soft" class="max-sm:order-1 max-sm:[&_button]:px-3" :aria-label="localize('selection.title')" @update:model-value="selectMode" />
            <div class="min-w-0 flex-[1_1_240px] sm:max-w-75">
              <SFInput v-model="search" type="search" :aria-label="localize('step7.search')" :placeholder="localize('step7.search')" />
            </div>
          </div>
        </div>
        <ul
          ref="list-ref"
          class="-mr-5 grid max-h-[392px] min-h-48 grid-cols-[repeat(auto-fill,192px)] justify-center gap-2 overflow-y-auto pr-5 max-sm:-mr-4 max-sm:max-h-none max-sm:min-h-[170px]! max-sm:flex-1 max-sm:basis-0 max-sm:grid-cols-[repeat(auto-fill,minmax(136px,1fr))] max-sm:content-start max-sm:pr-4"
          :style="{ minHeight: listHeight }"
        >
          <li v-for="character in visibleCharacters" :key="`${character.server_id}-${character.id}`">
            <CharacterTile
              :name="character.name"
              :level="character.level"
              :character-class="character.char_class"
              :world="character.world"
              :portrait="character.portrait"
              :favorite="Boolean(character.is_favorite)"
              :selected="selectedCharacters.includes(character)"
              :aria-pressed="selectedCharacters.includes(character)"
              @click="toggleCharacter(character)"
            />
          </li>
        </ul>
        <div class="flex flex-col gap-1.5" role="group" :aria-label="localize('capture.title')">
          <div class="flex flex-wrap items-baseline gap-x-2">
            <span class="font-bold text-white">{{ localize('capture.title') }}</span>
            <span class="text-muted">{{ localize(multiple ? 'capture.note_multiple' : 'capture.note') }}</span>
          </div>
          <div class="grid grid-cols-4 gap-1.5 sm:gap-2">
            <CaptureModeCard icon="/res/endpoint/mode_guild.webp" :title="localize('capture.guild')" :selected="capture.guild" :disabled="capture.base === 'hall_of_fame'" @click="capture.guild = !capture.guild" />
            <CaptureModeCard icon="/res/endpoint/mode_friends.webp" :title="localize('capture.friends')" :selected="capture.friends" :disabled="capture.base === 'hall_of_fame'" @click="capture.friends = !capture.friends" />
            <CaptureModeCard icon="/res/endpoint/mode_manual.webp" :title="localize('capture.manual')" :selected="capture.base === 'manual'" :disabled="multiple" @click="toggleBase('manual')" />
            <CaptureModeCard icon="/res/endpoint/mode_hof.webp" :title="localize('capture.hall_of_fame')" :selected="capture.base === 'hall_of_fame'" :disabled="multiple" @click="toggleBase('hall_of_fame')" />
          </div>
        </div>
        <SFCheckbox v-if="props.allowTemporary" ref="temporary-ref" v-model="temporary" :label="localize('temporary')" />
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <SFButton variant="ghost" block class="max-sm:col-span-2 max-sm:-mb-1 max-sm:min-h-8 max-sm:py-1 max-sm:text-sm" @click="useAnotherAccount">
            {{ localize('another_account') }}
          </SFButton>
          <SFButton block @click="close(false)">
            {{ localize.global('dialog.shared.cancel') }}
          </SFButton>
          <SFButton variant="primary" block :disabled="selectedCharacters.length === 0 || !isCharacterValid" @click="selectCharacters">
            {{ localize.global('dialog.shared.continue') }}
          </SFButton>
        </div>
      </template>

      <EndpointHallOfFamePicker
        v-else-if="step === 'hall_of_fame' && hallOfFame"
        :controller="hallOfFame.controller"
        :character="hallOfFame.character"
        :members="capture.guild ? hallOfFame.character.members : []"
        :friends="capture.friends ? hallOfFame.character.friends : []"
        @confirm="confirmHallOfFame"
        @cancel="cancelHallOfFame"
      />

      <template v-else-if="step === 'warnings'">
        <SFHeading level="3" class="border-b border-line pb-2 text-center">{{ localize('warnings.title') }}</SFHeading>
        <ul class="flex max-h-[15em] flex-col gap-1 overflow-y-auto text-sm text-warning">
          <li v-for="(warning, index) in warnings" :key="index">{{ warning }}</li>
        </ul>
        <SFButton block @click="close(true)">
          {{ localize.global('dialog.shared.close') }}
        </SFButton>
      </template>

      <template v-else-if="step === 'error'">
        <SFHeading level="3" class="text-center">{{ errorText }}</SFHeading>
        <ul v-if="warnings.length > 1" class="flex max-h-[15em] flex-col gap-1 overflow-y-auto text-sm text-warning">
          <li v-for="(warning, index) in warnings" :key="index">{{ warning }}</li>
        </ul>
        <SFButton block class="mt-6" @click="step = 'login'">
          {{ localize.global('dialog.shared.continue') }}
        </SFButton>
      </template>

      <ul v-if="warnings.length > 0 && (step === 'loading' || step === 'progress')" class="flex max-h-[15em] flex-col gap-1 overflow-y-auto text-sm text-warning">
        <li v-for="(warning, index) in warnings" :key="index">{{ warning }}</li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFHeading from '@library/SFHeading.vue'
import SFInput from '@library/SFInput.vue'
import SFParagraph from '@library/SFParagraph.vue'
import SFProgress from '@library/SFProgress.vue'
import SFToggleGroup from '@library/SFToggleGroup.vue'
import { type SelectOption } from '@utils/components'
import { type EndpointAccount, type EndpointCharacter, type EndpointOpenedCharacter, type EndpointWarning, type EndpointMode, EndpointController } from '@utils/endpoint'
import { formatWorldName } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { useErrorToast, useToast } from '@utils/toasts'
import { getErrorMessage, getTimestampOffset, useSubmit } from '@utils/utils'
import { useComponentValidation } from '@utils/validations'
import CharacterTile from '~/components/CharacterTile.vue'
import { Logger } from '~/core/logger'
import type { PlayerModel } from '~/core/models/player'
import { Site } from '~/core/site'
import { Store } from '~/core/store'
import { DatabaseManager } from '~/data/database-manager'
import { parseFaceData } from '~/playa/portraits'
import { Playa } from '~/playa/servers'
import CaptureModeCard from './CaptureModeCard.vue'
import EndpointHallOfFamePicker from './EndpointHallOfFamePicker.vue'

defineOptions({
  name: 'EndpointDialog'
})

const props = defineProps<{
  /**
   * Offers to discard the capture when the page is closed
   */
  allowTemporary?: boolean
}>()

const emit = defineEmits<{
  close: [imported: boolean]
}>()

type Step = 'login' | 'loading' | 'progress' | 'character' | 'hall_of_fame' | 'warnings' | 'error'

type Character = EndpointCharacter & {
  server: string
  world: string
  portrait: Pick<PlayerModel, 'Face' | 'Race' | 'Gender' | 'Class'> | null
}

type CaptureBase = 'own' | 'manual' | 'hall_of_fame'

type Capture = {
  base: CaptureBase
  guild: boolean
  friends: boolean
}

type HallOfFame = {
  controller: EndpointController
  character: EndpointOpenedCharacter
}

type HallOfFamePicks = {
  players: string[]
  guilds: string[]
}

const SSO_SERVER = 'sso.playa-games.com'

const TITLE_KEYS: Record<Step, string> = {
  login: 'endpoint.login',
  loading: 'endpoint.step4.title',
  progress: 'endpoint.step4.message',
  character: 'endpoint.step7.title',
  hall_of_fame: 'endpoint.hall_of_fame.title',
  warnings: 'endpoint.warnings.title',
  error: 'dialog.warning.title'
}

const WIDTH_CLASSES: Partial<Record<Step, string>> = {
  character: 'max-w-[1032px]',
  hall_of_fame: 'max-w-[720px]'
}

const FULL_SCREEN_STEPS: Step[] = ['character', 'hall_of_fame']

const BASES: CaptureBase[] = ['own', 'manual', 'hall_of_fame']

const localize = useLocalize('endpoint')

const step = ref<Step>(getStartStep())

const isFullScreen = computed(() => FULL_SCREEN_STEPS.includes(step.value))

const username = ref('')
const password = ref('')
const temporary = ref(false)
const remember = ref(false)

const percent = ref(0)
const errorText = ref('')
const warnings = ref<string[]>([])

const characters = shallowRef<Character[]>([])
const selectedCharacters = shallowRef<Character[]>([])

const multiple = ref(Site.options.endpoint_fetch_multiple)

const capture = reactive<Capture>(getStoredCapture())

const hallOfFame = shallowRef<HallOfFame | null>(null)

const selectionOptions = computed<SelectOption<'one' | 'multiple'>[]>(() => [
  { value: 'one', label: localize('selection.one') },
  { value: 'multiple', label: localize('selection.multiple') }
])

const search = ref('')

const listHeight = ref<string>()
const listElement = useTemplateRef('list-ref')

const visibleCharacters = computed(() => {
  const query = search.value.trim().toLowerCase()

  return characters.value.filter((character) => `${character.name} ${character.world} ${character.server}`.toLowerCase().includes(query))
})

const dialogElement = useTemplateRef('dialog-ref')
const iframeElement = useTemplateRef('iframe-ref')

let controller: EndpointController | undefined

let resolveCharacters: ((characters: Character[] | null) => void) | undefined

let resolveHallOfFame: ((picks: HallOfFamePicks | null) => void) | undefined

const isLoginValid = useComponentValidation(useTemplateRef('username-ref'), useTemplateRef('password-ref'))

const isCharacterValid = useComponentValidation(useTemplateRef('temporary-ref'))

const { submit, isSubmitting } = useSubmit(login)

watch(capture, (value) => {
  if (Store.isPermanent()) {
    Store.shared.set('endpoint_capture', value)
  }
})

watch(search, (value, previous) => {
  if (!value) {
    listHeight.value = undefined
  } else if (!previous && listElement.value) {
    listHeight.value = `${listElement.value.offsetHeight}px`
  }
})

onMounted(() => {
  dialogElement.value?.focus()

  if (step.value === 'loading') {
    void loginRemembered()
  }
})

function getStartStep(): Step {
  return Store.shared.has('endpoint_token') ? 'loading' : 'login'
}

function getStoredCapture(): Capture {
  const storedMode = Store.shared.get<string>('endpoint_mode', 'own', true)

  const stored = Store.shared.get<Capture>('endpoint_capture', {
    base: storedMode === 'hall_of_fame' ? 'hall_of_fame' : 'own',
    guild: storedMode === 'guild' || storedMode === 'guild_friends',
    friends: storedMode === 'friends' || storedMode === 'guild_friends'
  })

  return {
    base: multiple.value || !BASES.includes(stored.base) ? 'own' : stored.base,
    guild: stored.guild,
    friends: stored.friends
  }
}

function getMode(): EndpointMode {
  if (capture.base === 'hall_of_fame') return 'hall_of_fame'
  if (capture.base === 'manual') return 'own'
  if (capture.guild) return capture.friends ? 'guild_friends' : 'guild'

  return capture.friends ? 'friends' : 'own'
}

function toggleBase(base: CaptureBase) {
  capture.base = capture.base === base ? 'own' : base

  if (capture.base === 'hall_of_fame') {
    capture.guild = false
    capture.friends = false
  }
}

async function login() {
  if (username.value.length < 3 || password.value.length < 3) {
    useToast({ title: localize('user_error.title'), message: localize('user_error.message'), type: 'warning' })

    return
  }

  await runCapture((endpoint) => endpoint.playaAccountLogin(SSO_SERVER, username.value, password.value, remember.value), false)
}

async function loginRemembered() {
  const token = Store.shared.get('endpoint_token', '', true)

  await runCapture((endpoint) => endpoint.playaAccountLoginViaToken(SSO_SERVER, token), true)
}

async function runCapture(signIn: (endpoint: EndpointController) => Promise<EndpointAccount>, remembered: boolean) {
  if (!iframeElement.value) return

  warnings.value = []

  try {
    if (!controller) {
      controller = new EndpointController(iframeElement.value, showProgress, showWarning)

      await controller.load()
    }

    step.value = 'loading'

    let account: EndpointAccount

    try {
      account = await signIn(controller)
    } catch (error) {
      if (remembered && getErrorMessage(error) !== 'error_unreachable') {
        Store.shared.remove('endpoint_token')

        step.value = 'login'

        useToast({ title: localize('remember_expired.title'), message: localize('remember_expired.message'), type: 'warning' })

        return
      }

      throw error
    }

    saveToken(account.token)

    showCharacters(listCharacters(account))

    let picks: HallOfFamePicks | null = null

    while (!picks) {
      const selected = await waitForCharacters()
      if (!selected) return

      step.value = 'loading'

      const opened = await controller.open(selected.map((character) => ({ id: character.id, username: character.name, server: character.server })))

      picks = capture.base === 'manual' ? await waitForHallOfFame(controller, opened[0]) : { players: [], guilds: [] }
    }

    step.value = 'loading'

    await controller.capture(getMode(), picks.players, picks.guilds)

    const result = await controller.finish()

    await importCapture(result.data)
  } catch (error) {
    showError(error)
  }
}

function saveToken(token: string | undefined) {
  if (token && Store.isPermanent()) {
    Store.shared.set('endpoint_token', token, true)
  } else {
    Store.shared.remove('endpoint_token')
  }
}

function listCharacters(account: EndpointAccount) {
  const available: Character[] = []

  for (const character of account.characters) {
    const url = Playa.getServerUrlById(character.server_id)
    if (url) {
      available.push({ ...character, server: url, world: formatWorldName(url), portrait: getCharacterPortrait(character) })
    }
  }

  available.sort((a, b) => (b.is_favorite ? 1 : 0) - (a.is_favorite ? 1 : 0) || a.order - b.order)
  if (available.length === 0) {
    throw new Error('playa_account_empty')
  }

  return available
}

function getCharacterPortrait(character: EndpointCharacter): Character['portrait'] {
  const face = character.facedata ? parseFaceData(character.facedata) : null

  return face && character.race && character.gender ? { Face: face, Race: character.race, Gender: character.gender, Class: character.char_class } : null
}

function showCharacters(available: Character[]) {
  characters.value = available
  selectedCharacters.value = available.length === 1 ? [available[0]] : []
  search.value = ''
}

function waitForCharacters() {
  step.value = 'character'

  return new Promise<Character[] | null>((resolve) => {
    resolveCharacters = resolve
  })
}

function waitForHallOfFame(endpoint: EndpointController, character: EndpointOpenedCharacter) {
  hallOfFame.value = { controller: endpoint, character }
  step.value = 'hall_of_fame'

  return new Promise<HallOfFamePicks | null>((resolve) => {
    resolveHallOfFame = resolve
  })
}

function confirmHallOfFame(players: string[], guilds: string[]) {
  resolveHallOfFame?.({ players, guilds })
}

function cancelHallOfFame() {
  resolveHallOfFame?.(null)
}

function useAnotherAccount() {
  Store.shared.remove('endpoint_token')

  resolveCharacters?.(null)

  step.value = 'login'
}

function selectMode(value: string | null) {
  if (value !== 'one' && value !== 'multiple') return

  multiple.value = value === 'multiple'

  Site.options.endpoint_fetch_multiple = multiple.value

  if (!multiple.value) {
    selectedCharacters.value = characters.value.filter((character) => selectedCharacters.value.includes(character)).slice(0, 1)
  } else {
    capture.base = 'own'
  }
}

function toggleCharacter(character: Character) {
  if (!multiple.value) {
    selectedCharacters.value = [character]
  } else if (selectedCharacters.value.includes(character)) {
    selectedCharacters.value = selectedCharacters.value.filter((selected) => selected !== character)
  } else {
    selectedCharacters.value = [...selectedCharacters.value, character]
  }
}

function selectCharacters() {
  if (selectedCharacters.value.length > 0) {
    resolveCharacters?.(characters.value.filter((character) => selectedCharacters.value.includes(character)))
  }
}

function showProgress(value: number) {
  step.value = 'progress'
  percent.value = value
}

function showWarning(warning: EndpointWarning) {
  const error = formatError(warning.warning)

  if (warning.target) {
    warnings.value.push(localize('warnings.entry_target', { player: warning.player, server: warning.server, target: warning.target, error }))
  } else {
    warnings.value.push(localize('warnings.entry', { player: warning.player, server: warning.server, error }))
  }
}

function formatError(message: string) {
  return message.length > 50 ? message.slice(message.indexOf(':') + 1) : localize(`errors.${message.toLowerCase().replace(/\s|:/g, '_')}`)
}

function showError(error: unknown) {
  errorText.value = formatError(getErrorMessage(error))
  step.value = 'error'
}

async function importCapture(text: string) {
  try {
    await DatabaseManager.import(text, Date.now(), getTimestampOffset(), { temporary: temporary.value })
  } catch (error) {
    useErrorToast(localize.global('database.import_error'), getErrorMessage(error))
    Logger.error(error, 'Error occured while trying to import a file!')
  }

  if (warnings.value.length > 0) {
    step.value = 'warnings'
  } else {
    close(true)
  }
}

function close(imported: boolean) {
  if (controller) {
    void controller.destroy()

    controller = undefined
  }

  emit('close', imported)
}
</script>
