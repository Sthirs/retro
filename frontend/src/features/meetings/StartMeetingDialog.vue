<script setup lang="ts">
/** "Start a new meeting?" (spec §7.2, "Add meeting · confirm start" artboard). */
import { useI18n } from 'vue-i18n';

import AppAlert from '@/components/ui/AppAlert.vue';
import AppButton from '@/components/ui/AppButton.vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import { useErrorText } from '@/composables/useErrorText';

withDefaults(
  defineProps<{ open: boolean; teamName: string; busy?: boolean; error?: string | null }>(),
  { busy: false, error: null },
);
const emit = defineEmits<{ close: []; confirm: [] }>();
const { t } = useI18n();
const errorText = useErrorText();
</script>

<template>
  <AppDialog :open="open" :title="t('meetings.startTitle')" :width="420" @close="emit('close')">
    <i18n-t keypath="meetings.startText" tag="p" class="text">
      <template #team
        ><strong class="text__team">{{ teamName }}</strong></template
      >
    </i18n-t>
    <AppAlert v-if="error">{{ errorText(error) }}</AppAlert>
    <template #footer>
      <AppButton variant="ghost" @click="emit('close')">{{ t('common.cancel') }}</AppButton>
      <AppButton variant="primary" autofocus :disabled="busy" @click="emit('confirm')">
        {{ t('meetings.startConfirm') }}
      </AppButton>
    </template>
  </AppDialog>
</template>

<style scoped>
.text {
  margin: 0;
  color: var(--muted);
  font-size: 15px;
  line-height: 1.5;
}
.text__team {
  color: var(--text);
}
</style>
