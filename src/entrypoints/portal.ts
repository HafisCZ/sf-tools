import '~/core/sentry'
import '~/styles/main.css'
import PortalPage from '~/pages/portal/PortalPage.vue'
import { createPage } from '~/pages/pages'

void createPage({ name: 'portal', type: 'simulator', requires: ['translations_monsters', 'translations_general'] }, PortalPage)
