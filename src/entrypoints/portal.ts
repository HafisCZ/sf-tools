import '~/core/sentry'
import '~/styles/main.css'
import '~/styles/redesign.css'
import PortalPage from '~/pages/portal/PortalPage.vue'
import { createPage } from '~/pages/pages'

void createPage({ name: 'portal', type: 'simulator', requires: ['translations_monsters', 'translations_items'] }, PortalPage)
