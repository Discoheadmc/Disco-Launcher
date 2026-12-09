<template>
  <v-card class="m-8">
    <v-text-field
      v-model="data.url"
      class="w-full"
      :rules="rules"
      :label="t('userSkin.placeUrlHere')"
      validate-on-blur
      clearable
      @input="validate"
    />
    <div class="flex w-full">
      <v-spacer />
      <v-btn
        :disabled="data.error"
        @click="submit"
      >
        <v-icon start>
          inbox
        </v-icon>
        {{ t('userSkin.import') }}
      </v-btn>
    </div>
  </v-card>
</template>

<script lang=ts setup>

const URL_PATTERN = new RegExp('^(https?:\\/\\/)?' +
  '((([a-z\\d]([a-z\\d-]*[a-z\\d])*)\\.)+[a-z]{2,}|' +
  '((\\d{1,3}\\.){3}\\d{1,3}))' +
  '(\\:\\d+)?(\\/[-a-z\\d%_.~+]*)*' +
  '(\\?[;&a-z\\d%_.~+=-]*)?' +
  '(\\#[-a-z\\d_]*)?$', 'i')

const { t } = useI18n()
const emit = defineEmits(['input'])
const rules = [
  (v: any) => !!v || t('userSkin.urlNotEmpty'),
  (v: any) => !!URL_PATTERN.test(v) || t('userSkin.urlNotValid'),
]
const data = reactive({
  error: true,
  url: '',
})
function validate() {
  data.error = rules.some(r => typeof r(data.url) === 'string')
}
function submit() {
  emit('input', data.url)
}
</script>

<style>
</style>
