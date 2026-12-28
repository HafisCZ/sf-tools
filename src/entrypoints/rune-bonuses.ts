import '~/core/sentry'
import '~/styles/main.css'
import '~/styles/redesign.css'
import { createPage } from '~/pages/pages'
import RuneBonusesPage from '~/pages/rune-bonuses/RuneBonusesPage.vue'

void createPage({ name: 'rune_bonuses' }, RuneBonusesPage)
