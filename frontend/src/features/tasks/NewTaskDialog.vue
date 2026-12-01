<script setup lang="ts">
/**
 * Adds a task directly on the board (spec §10.1, "Tasks · new task"
 * artboard): the rich-text editor with @mentions and images, and the column
 * it goes to. Ctrl/Cmd + Enter adds it.
 */
import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import { errorCode, TaskStatus, type PersonDto, type TaskDto } from '@/api/client';
import AppIcon from '@/components/AppIcon.vue';
import RichTextEditor from '@/components/RichTextEditor.vue';
import TaskStatusPill from '@/components/TaskStatusPill.vue';
import AppAlert from '@/components/ui/AppAlert.vue';
import AppButton from '@/components/ui/AppButton.vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import { useErrorText } from '@/composables/useErrorText';
import { hasContent } from '@/stores/reflectDrafts';
import { useTasksStore } from '@/stores/tasks';

const COLUMNS = [TaskStatus.future, TaskStatus.stuck, TaskStatus.active, TaskStatus.done] as const;

const props = defineProps<{
  open: boolean;
  /** The column picked when the dialog opens. */
  status: TaskStatus;
  members: PersonDto[];
  /** The board's team, which the task and its images belong to. */
  teamId: string;
}>();
const emit = defineEmits<{ close: []; created: [task: TaskDto] }>();
const { t } = useI18n();
const errorText = useErrorText();
const store = useTasksStore();
const radioName = `new-task-status-${useId()}`;

// The dialog is mounted for each opening, so these start fresh every time.
const content = ref('');
const status = ref<TaskStatus>(props.status);
const error = ref<string | null>(null);
const busy = ref(false);
/** Images are still uploading: the text is not final yet. */
const uploading = ref(false);
const canAdd = computed(() => hasContent(content.value) && !busy.value && !uploading.value);
const hasDraft = computed(() => hasContent(content.value));

/** Once the task is being added it cannot be called back: no closing meanwhile. */
function close(): void {
  if (!busy.value) emit('close');
}

async function add(): Promise<void> {
  if (!canAdd.value) return;
  busy.value = true;
  error.value = null;
  try {
    const task = await store.create(props.teamId, content.value, status.value);
    emit('created', task);
    emit('close');
  } catch (e) {
    error.value = errorText(errorCode(e));
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <AppDialog
    :open="open"
    :title="t('tasks.newTitle')"
    :width="560"
    :closable="!busy"
    :close-on-backdrop="!hasDraft"
    @close="close"
  >
    <div class="field">
      <!-- The editor carries the same name; this is its visible caption. -->
      <span class="field__label" aria-hidden="true">{{ t('tasks.newLabel') }}</span>
      <RichTextEditor
        v-model="content"
        kind="task"
        shortcuts
        autofocus
        :members="members"
        :team-id="teamId"
        :label="t('tasks.newLabel')"
        :readonly="busy"
        @submit="add"
        @cancel="close"
        @uploading="uploading = $event"
      />
      <span class="field__hint">{{ t('tasks.newHint') }}</span>
    </div>
    <fieldset class="columns">
      <legend class="columns__legend">{{ t('tasks.column') }}</legend>
      <div class="columns__options">
        <label
          v-for="column in COLUMNS"
          :key="column"
          class="option"
          :class="{ 'option--checked': status === column }"
        >
          <input
            v-model="status"
            class="option__radio"
            type="radio"
            :name="radioName"
            :value="column"
            :disabled="busy"
          />
          <TaskStatusPill :status="column" />
        </label>
      </div>
    </fieldset>
    <p class="note">
      <AppIcon name="link" :size="16" />
      <span>{{ t('tasks.boardOnly') }}</span>
    </p>
    <AppAlert v-if="error">{{ error }}</AppAlert>
    <template #footer>
      <AppButton variant="ghost" :disabled="busy" @click="close">{{
        t('common.cancel')
      }}</AppButton>
      <AppButton variant="primary" :disabled="!canAdd" @click="add">{{ t('tasks.add') }}</AppButton>
    </template>
  </AppDialog>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field__label,
.columns__legend {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}
.field__hint {
  font-size: 12px;
  color: var(--muted);
}
.columns {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: none;
}
.columns__legend {
  margin-bottom: 8px;
  padding: 0;
}
.columns__options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.option {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 12px;
  box-sizing: border-box;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  background: transparent;
  cursor: pointer;
}
.option--checked {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.option:has(.option__radio:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.option__radio {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}
.note {
  display: flex;
  gap: 10px;
  margin: 0;
  font-size: 13px;
  color: var(--muted);
}
.note :deep(svg) {
  flex: none;
}
</style>
