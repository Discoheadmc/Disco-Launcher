import { createI18n } from 'vue-i18n'
// @ts-ignore
import en from '../locales/en.yaml'
// @ts-ignore
import tr from '../locales/tr.yaml'

export const i18n = createI18n({
  legacy: false,
  locale: 'tr',
  fallbackLocale: 'en',
  silentTranslationWarn: true,
  missingWarn: false,
  fallbackWarn: false,
  messages: {
    en,
    tr,
  },
})
