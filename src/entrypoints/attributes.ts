import '~/core/sentry'
import '~/styles/main.css'
import '~/styles/redesign.css'
import AttributesPage from '~/pages/attributes/AttributesPage.vue'
import { createPage } from '~/pages/pages'

void createPage({ name: 'attributes' }, AttributesPage)
