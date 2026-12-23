import '~/core/sentry'
import '~/styles/main.css'
import '~/styles/redesign.css'
import DeedsPage from '~/pages/deeds/DeedsPage.vue'
import { createPage } from '~/pages/pages'

void createPage({ name: 'deeds' }, DeedsPage)
