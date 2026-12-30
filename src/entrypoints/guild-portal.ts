import '~/core/sentry'
import '~/styles/main.css'
import '~/styles/redesign.css'
import GuildPortalPage from '~/pages/guild-portal/GuildPortalPage.vue'
import { createPage } from '~/pages/pages'

void createPage({ name: 'guild-portal', type: 'simulator', requires: ['translations_monsters'] }, GuildPortalPage)
