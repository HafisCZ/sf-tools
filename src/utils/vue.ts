import { attachErrorHandler } from '@sentry/vue'
import { computed, createApp, type Component, type Ref } from 'vue'

let appCount = 0

export function createVueApp(component: Component, props?: Record<string, unknown> | null) {
  const app = createApp(component, props)

  // Every app on the page needs its own useId prefix
  app.config.idPrefix = `v${appCount++}`

  if (import.meta.env.PROD) {
    attachErrorHandler(app, { attachProps: false })
  }

  return app
}

export function useModelField<TObject extends object, TKey extends keyof TObject>(model: Ref<TObject>, key: TKey) {
  return computed({
    get: () => model.value[key],
    set: (value: TObject[TKey]) => {
      model.value = {
        ...model.value,
        [key]: value
      }
    }
  })
}
