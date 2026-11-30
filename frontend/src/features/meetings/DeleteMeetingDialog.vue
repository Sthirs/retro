<script setup lang="ts">
/**
 * "Delete {title}?" (spec §8.4, "Delete ended meeting (admin)" artboard): a
 * team admin deletes an ended meeting; its tasks stay on the board.
 */
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { api, apiError, errorCode, type MeetingSummaryDto } from '@/api/client';
import AppIcon from '@/components/AppIcon.vue';
import AppAlert from '@/components/ui/AppAlert.vue';
import AppButton from '@/components/ui/AppButton.vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import { useErrorText } from '@/composables/useErrorText';
import { useDuration } from '@/features/meetings/useDuration';
import { formatDate } from '@/lib/time';

const props = defineProps<{ meeting: MeetingSummaryDto | null }>();
const emit = defineEmits<{ close: []; deleted: [meetingId: string] }>();
const { t } = useI18n();
const errorText = useErrorText();
const formatDuration = useDuration();

const busy = ref(false);
const error = ref<string | null>(null);
// The last meeting shown, so the dialog keeps its text while it closes.
const shown = ref<MeetingSummaryDto | null>(props.meeting);

watch(
  () => props.meeting,
  (meeting) => {
    if (meeting) shown.value = meeting;
    error.value = null;
  },
);

const facts = computed(() => {
  const m = shown.value;
  if (!m) return '';
  return t('meetings.deleteFacts', {
    date: formatDate(m.createdAt),
    duration: m.endedAt ? formatDuration(m.createdAt, m.endedAt) : '',
    facilitator: m.facilitator.displayName,
    groups: t('meetings.groups', { count: m.groupCount }, m.groupCount),
  });
});

function close(): void {
  if (!busy.value) emit('close');
}

async function remove(): Promise<void> {
  const meeting = props.meeting;
  if (!meeting || busy.value) return;
  busy.value = true;
  error.value = null;
  try {
    const res = await api.deleteMeeting(meeting.id);
    if (res.status !== 204) throw apiError(res);
    emit('deleted', meeting.id);
  } catch (e) {
    error.value = errorCode(e);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <AppDialog
    :open="meeting !== null"
    :title="t('meetings.deleteTitle', { title: shown?.title ?? '' })"
    :width="500"
    @close="close"
  >
    <template #icon>
      <span class="dialog-icon" aria-hidden="true"><AppIcon name="trash" :size="20" /></span>
    </template>
    <template v-if="shown">
      <div class="meeting">
        <span class="meeting__icon" aria-hidden="true"><AppIcon name="calendar" :size="18" /></span>
        <div class="meeting__text">
          <span class="meeting__title">{{ shown.title }}</span>
          <span class="meeting__facts">{{ facts }}</span>
        </div>
      </div>
      <ul class="consequences">
        <li class="consequence">
          <span class="consequence__icon"><AppIcon name="trash" :size="17" /></span>
          <span>{{ t('meetings.deleteContent') }}</span>
        </li>
        <li v-if="shown.taskCount > 0" class="consequence">
          <span class="consequence__icon"><AppIcon name="tasks" :size="17" /></span>
          <i18n-t keypath="meetings.deleteTasks" :plural="shown.taskCount" tag="span">
            <template #tasks
              ><strong>{{
                t('meetings.tasks', { count: shown.taskCount }, shown.taskCount)
              }}</strong></template
            >
          </i18n-t>
        </li>
        <li class="consequence">
          <span class="consequence__icon"><AppIcon name="alert" :size="17" /></span>
          <span>{{ t('meetings.deleteIrreversible') }}</span>
        </li>
      </ul>
    </template>
    <AppAlert v-if="error">{{ errorText(error) }}</AppAlert>
    <template #footer>
      <AppButton variant="ghost" autofocus @click="close">{{ t('common.cancel') }}</AppButton>
      <AppButton variant="danger" :disabled="busy" @click="remove">
        <AppIcon name="trash" :size="16" />
        {{ t('meetings.deleteConfirm') }}
      </AppButton>
    </template>
  </AppDialog>
</template>

<style scoped>
.dialog-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--col-delta-bg);
  color: var(--danger);
}
.meeting {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--radius-control);
  background: var(--well);
}
.meeting__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--muted);
}
.meeting__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.meeting__title {
  font-size: 14px;
  font-weight: 700;
}
.meeting__facts {
  color: var(--muted);
  font-size: 13px;
}
.consequences {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.consequence {
  display: flex;
  gap: 10px;
  font-size: 14px;
  line-height: 1.45;
}
.consequence__icon {
  flex: none;
  margin-top: 1px;
  color: var(--muted);
}
</style>
