import { type Component } from 'vue'
import { useDialog } from '@utils/dialogs'
import { loadTranslations } from '@utils/localization'
import { createVueApp } from '@utils/vue'
import { MODULE_VERSION, Site, type SiteMetadata } from '~/core/site'
import { StoreWrapper } from '~/core/store'
import ChangelogDialog from './dialogs/ChangelogDialog.vue'
import SimulatorShopDialog from './dialogs/SimulatorShopDialog.vue'
import TermsDialog from './dialogs/TermsDialog.vue'

export async function createPage(metadata: SiteMetadata, component: Component) {
  // Site.run() replaces Site.data with this result, which keeps what the page set while mounting
  Site.ready(metadata, () => Site.data)

  await loadTranslations(metadata.requires)

  createVueApp(component).mount('#app')

  openStartupDialogs(metadata)

  Site.run()
}

const TERMS_VERSION = 3

function openStartupDialogs(metadata: SiteMetadata) {
  if (!StoreWrapper.isAvailable() || metadata.startupDialogs === false) return

  if (Site.options.terms_accepted !== TERMS_VERSION) {
    useDialog(TermsDialog, { version: TERMS_VERSION })
  }

  if (Site.options.version_accepted !== MODULE_VERSION) {
    useDialog(ChangelogDialog, {})
  }

  if (metadata.type === 'simulator' && Site.isEvent('april_fools_day')) {
    useDialog(SimulatorShopDialog, {})
  }
}
