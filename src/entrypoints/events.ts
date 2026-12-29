import '~/core/sentry'
import '~/styles/main.css'
import EventsPage from '~/pages/events/EventsPage.vue'
import { createPage } from '~/pages/pages'

void createPage({ name: 'events' }, EventsPage)
