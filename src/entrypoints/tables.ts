import '~/core/sentry'
import '~/styles/main.css'
import '~/styles/redesign.css'
import '~/pages/tables/tables.css'
import { createPage } from '~/pages/pages'
import TablesPage from '~/pages/tables/TablesPage.vue'

void createPage({ name: 'tables', requires: ['translations_items', 'translations_general'] }, TablesPage)
