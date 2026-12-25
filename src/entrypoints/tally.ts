import '~/core/sentry'
import '~/styles/main.css'
import '~/styles/redesign.css'
import { createPage } from '~/pages/pages'
import TallyPage from '~/pages/tally/TallyPage.vue'

void createPage({ name: 'tally', requires: ['translations_items'] }, TallyPage)
