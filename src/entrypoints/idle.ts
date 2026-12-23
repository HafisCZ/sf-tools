import '~/core/sentry'
import '~/styles/main.css'
import '~/styles/redesign.css'
import IdlePage from '~/pages/idle/IdlePage.vue'
import { createPage } from '~/pages/pages'

void createPage({ name: 'idle' }, IdlePage)
