import { ElectronController } from '@/ElectronController'
import { darkIcon } from '@/utils/icons'
import { kTasks } from '@xmcl/runtime/infra'
import { Notification } from 'electron'
import { ControllerPlugin } from './plugin'

export const taskProgressPlugin: ControllerPlugin = function (this: ElectronController) {
  const notify = (type: 'finish' | 'fail') => {
    const t = this.i18n.t
    if (this.activeWindow && this.activeWindow.isFocused()) {
    } else if ((type === 'finish' || type === 'fail')) {
      const notification = new Notification({
        title: type === 'finish' ? t('task.success') : t('task.fail'),
        body: t('task.continue'),
        icon: darkIcon,
      })
      notification.show()
      notification.on('click', () => {
        if (this.activeWindow?.isVisible()) {
          this.activeWindow.focus()
        } else {
          this.activeWindow?.show()
        }
      })
    } else {
    }
  }
  this.app.registry.get(kTasks).then((tasks) => {
  })
}
