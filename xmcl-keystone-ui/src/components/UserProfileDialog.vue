<template>
  <v-dialog
    v-model="isShown"
    :width="addService ? 700 : 520"
    :persistent="false"
    transition="fade-transition"
    content-class="elevation-0"
  >
    <!-- Login Window Container: height follows the content (no fixed 680px slab) -->
    <div
      class="flex flex-col w-full transition-all duration-300"
      :class="addService ? 'h-[80vh] max-h-[800px]' : 'h-auto'"
    >
      <transition name="fade-transition" mode="out-in">
        <div
          v-if="addService"
          :key="2"
          class="w-full h-full flex flex-col overflow-hidden"
        >
          <UserCardAddYggdrasilService
            class="w-full flex-1 min-h-0"
            @back="onBackFromAddService"
          />
        </div>
        <div
          v-else
          :key="1"
          class="flex flex-col w-full relative overflow-y-auto invisible-scroll"
        >
            <div class="flex items-center justify-between px-6 pt-4">
              <span class="text-base font-semibold">{{ t('userAccount.add') }}</span>
              <v-btn
                icon="close"
                variant="text"
                size="small"
                :aria-label="t('shared.close')"
                data-testid="login-close"
                @click="isShown = false"
              />
            </div>
            <div
              class="w-full flex justify-center items-start px-6 pb-6"
            >
              <UserLoginForm
                :inside="false"
                :options="options"
                class="w-full max-w-md"
                @login="onLogin()"
                @add-service="onAddService"
              />
            </div>
          </div>
      </transition>
    </div>
  </v-dialog>
</template>

<script lang="ts" setup>
import { useService } from "@/composables";
import { UserServiceKey } from "@xmcl/runtime-api";
import UserCardAddYggdrasilService from "./UserCardAddYggdrasilService.vue";
import UserLoginForm from "./UserLoginForm.vue";

const { t } = useI18n()

const props = defineProps<{ value: boolean }>();
const emit = defineEmits(["input"]);

const isShown = computed({
  get: () => props.value,
  set: (val) => emit("input", val),
});

const { abortLogin } = useService(UserServiceKey);

const options = ref(undefined as any);
const addService = ref(false);

const onLogin = () => {
  options.value = undefined;
  isShown.value = false;
};

const onAddService = () => {
  addService.value = true;
};

const onBackFromAddService = () => {
  addService.value = false;
};

watch(isShown, (v) => {
  if (!v) {
    addService.value = false;
    options.value = undefined;
    // Dismissing the dialog while a login (e.g. device code / OAuth flow)
    // is in-flight would otherwise leave the backend login blocked
    // waiting for user interaction that will never come. Abort it so
    // the lock is released. No-op if no login is in progress.
    abortLogin();
  }
});
</script>

