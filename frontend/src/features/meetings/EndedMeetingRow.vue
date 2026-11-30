<script setup lang="ts">
/**
 * An ended meeting in the Meetings page's "Ended" list (Meetings artboard),
 * opening its summary; team admins also get a delete button (spec §8.4).
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';

import type { MeetingSummaryDto } from '@/api/client';
import AppIcon from '@/components/AppIcon.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { useDuration } from '@/features/meetings/useDuration';
import { formatDate } from '@/lib/time';

const props = withDefaults(defineProps<{ meeting: MeetingSummaryDto; canDelete?: boolean }>(), {
  canDelete: false,
});
const emit = defineEmits<{ delete: [] }>();
const { t } = useI18n();
const formatDuration = useDuration();

const duration = computed(() =>
  props.meeting.endedAt ? formatDuration(props.meeting.createdAt, props.meeting.endedAt) : '',
);
</script>

<template>
  <li class="item">
    <RouterLink
      class="row"
      :to="{ name: 'meeting-summary', params: { teamId: meeting.teamId, meetingId: meeting.id } }"
    >
      <span class="row__title">{{ meeting.title }}</span>
      <span class="row__muted row__date">{{ formatDate(meeting.createdAt) }}</span>
      <span class="row__muted row__duration">{{ duration }}</span>
      <span class="row__muted row__facilitator">
        <UserAvatar
          :user-id="meeting.facilitator.id"
          :name="meeting.facilitator.displayName"
          :picture-version="meeting.facilitator.pictureVersion"
          :size="22"
        />
        {{ meeting.facilitator.displayName }}
      </span>
      <span class="row__muted row__counts">
        {{ t('meetings.groups', { count: meeting.groupCount }, meeting.groupCount) }} ·
        {{ t('meetings.tasks', { count: meeting.taskCount }, meeting.taskCount) }}
      </span>
      <span class="row__summary">
        {{ t('meetings.summary') }}
        <AppIcon name="chevronRight" :size="16" />
      </span>
    </RouterLink>
    <button
      v-if="canDelete"
      type="button"
      class="delete"
      :aria-label="t('meetings.deleteLabel', { title: meeting.title })"
      @click="emit('delete')"
    >
      <AppIcon name="trash" :size="18" />
    </button>
  </li>
</template>

<style scoped>
.item {
  display: flex;
  align-items: center;
  gap: 4px;
  border-top: 1px solid var(--line);
}
.item:has(.delete) {
  padding-right: 12px;
}
.row {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 24px;
  min-width: 0;
  min-height: 56px;
  box-sizing: border-box;
  padding: 10px 20px;
  color: var(--text);
  text-decoration: none;
}
.item:has(.delete) .row {
  padding-right: 8px;
}
.row:hover {
  background: var(--well);
}
.delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--danger);
  cursor: pointer;
}
.delete:hover {
  background: var(--well);
}
.row__title {
  flex: 1 1 180px;
  font-weight: 700;
}
.row__muted {
  color: var(--muted);
  font-size: 14px;
}
.row__date {
  flex: 1 1 120px;
}
.row__duration {
  flex: 0 1 100px;
}
.row__facilitator {
  display: flex;
  flex: 1 1 160px;
  align-items: center;
  gap: 8px;
}
.row__counts {
  flex: 1 1 140px;
}
.row__summary {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--accent-text);
  font-size: 14px;
  font-weight: 600;
}
</style>
