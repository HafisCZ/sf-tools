import '~/core/sentry'
import '~/styles/main.css'
import GuildActivityPage from '~/pages/guild-activity/GuildActivityPage.vue'
import { createPage } from '~/pages/pages'

void createPage({ name: 'guild-activity' }, GuildActivityPage)
