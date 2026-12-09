import { useDateString } from './date'


export function useInstanceFacts() {
  const { t } = useI18n()
  const { getDateString } = useDateString()

  function formatPlayTime(ms: number) {
    if (!ms) return t('instance.neverPlayed')
    const totalMinutes = Math.floor(ms / 60000)
    const days = Math.floor(totalMinutes / 1440)
    const hours = Math.floor((totalMinutes % 1440) / 60)
    const minutes = totalMinutes % 60
    if (days > 0) {
      return t('duration.day', { duration: days }, { plural: days }) + ' ' + t('duration.hour', { duration: hours }, { plural: hours })
    }
    if (hours > 0) {
      return t('duration.hour', { duration: hours }, { plural: hours }) + ' ' + t('duration.minute', { duration: minutes }, { plural: minutes })
    }
    return t('duration.minute', { duration: minutes }, { plural: minutes })
  }

  function formatLastPlayed(ms: number) {
    if (!ms) return { text: t('instance.neverPlayed'), full: '' }
    return { text: getDateString(ms), full: new Date(ms).toLocaleString() }
  }

  return { formatPlayTime, formatLastPlayed }
}