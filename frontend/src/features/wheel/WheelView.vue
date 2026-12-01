<script setup lang="ts">
/**
 * The member wheel (spec §7.3): picks one of the team's members at random.
 * Everyone starts on the wheel; unticking a member leaves them out. Nothing is
 * stored or shared: it is this browser's view only.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';

import { api, apiError, errorCode, type MemberDto } from '@/api/client';
import AppIcon from '@/components/AppIcon.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import AppAlert from '@/components/ui/AppAlert.vue';
import AppButton from '@/components/ui/AppButton.vue';
import { useErrorText } from '@/composables/useErrorText';
import SpinWheel from '@/features/wheel/SpinWheel.vue';
import { randomIndex, secureRandom, stopRotation } from '@/features/wheel/wheel';

const SPIN_MS = 4000;

const { t } = useI18n();
const translateError = useErrorText();
const route = useRoute();

const teamId = computed(() => String(route.params.teamId));
const members = ref<MemberDto[]>([]);
const loaded = ref(false);
const error = ref<string | null>(null);
/** The members unticked as absent; everyone else is on the wheel. */
const absent = ref(new Set<string>());
const rotation = ref(0);
const spinning = ref(false);
const durationMs = ref(0);
const pickedId = ref<string | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;

const sorted = computed(() =>
  [...members.value].sort((a, b) => a.user.displayName.localeCompare(b.user.displayName)),
);
const onWheel = computed(() => sorted.value.filter((m) => !absent.value.has(m.user.id)));
const segments = computed(() =>
  onWheel.value.map((m) => ({ id: m.user.id, name: m.user.displayName })),
);
const picked = computed(() => members.value.find((m) => m.user.id === pickedId.value)?.user);

async function load(): Promise<void> {
  const id = teamId.value;
  try {
    const res = await api.listMembers(id);
    if (res.status !== 200) throw apiError(res);
    // Ignore a late answer for a team we have since left.
    if (id !== teamId.value) return;
    members.value = res.data;
    error.value = null;
  } catch (e) {
    if (id === teamId.value) error.value = errorCode(e);
  } finally {
    if (id === teamId.value) loaded.value = true;
  }
}

function setPresent(userId: string, present: boolean): void {
  const next = new Set(absent.value);
  if (present) next.delete(userId);
  else next.add(userId);
  absent.value = next;
  // The wheel changes under the pointer: the last pick no longer matches it.
  pickedId.value = null;
}

function spin(): void {
  const candidates = onWheel.value;
  if (spinning.value || candidates.length === 0) return;
  // The pick is drawn first; the animation only shows it.
  const index = randomIndex(candidates.length);
  const winner = candidates[index]!.user.id;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  durationMs.value = reduced ? 0 : SPIN_MS;
  rotation.value = stopRotation(
    rotation.value,
    index,
    candidates.length,
    0.15 + secureRandom() * 0.7,
  );
  pickedId.value = null;
  spinning.value = true;
  timer = setTimeout(() => {
    spinning.value = false;
    pickedId.value = winner;
  }, durationMs.value);
}

onMounted(() => void load());
onBeforeUnmount(() => clearTimeout(timer));

// Switching team keeps this view alive: start over with the new team.
watch(teamId, () => {
  clearTimeout(timer);
  members.value = [];
  absent.value = new Set();
  loaded.value = false;
  error.value = null;
  spinning.value = false;
  pickedId.value = null;
  void load();
});
</script>

<template>
  <div class="wheel-page">
    <div class="wheel-page__header">
      <h1 class="wheel-page__title">{{ t('wheel.title') }}</h1>
      <p class="wheel-page__subtitle">{{ t('wheel.subtitle') }}</p>
    </div>

    <AppAlert v-if="error">{{ translateError(error) }}</AppAlert>

    <div v-if="loaded && !error" class="wheel-page__body">
      <section class="panel" :aria-label="t('wheel.membersLabel')">
        <h2 class="panel__title">{{ t('wheel.members') }}</h2>
        <p class="panel__count">
          {{ t('wheel.count', { count: onWheel.length, total: members.length }) }}
        </p>
        <ul class="members">
          <li v-for="member in sorted" :key="member.user.id">
            <label class="member">
              <input
                type="checkbox"
                class="member__check"
                :checked="!absent.has(member.user.id)"
                :disabled="spinning"
                @change="setPresent(member.user.id, ($event.target as HTMLInputElement).checked)"
              />
              <UserAvatar
                :user-id="member.user.id"
                :name="member.user.displayName"
                :picture-version="member.user.pictureVersion"
                :size="28"
              />
              <span class="member__name">{{ member.user.displayName }}</span>
            </label>
          </li>
        </ul>
      </section>

      <section class="stage">
        <SpinWheel
          v-if="segments.length"
          :members="segments"
          :rotation="rotation"
          :duration-ms="durationMs"
        />
        <div v-else class="stage__empty">
          <span class="stage__icon" aria-hidden="true"><AppIcon name="wheel" :size="26" /></span>
          <p>{{ t('wheel.empty') }}</p>
        </div>
        <AppButton
          variant="primary"
          size="page"
          :disabled="spinning || segments.length === 0"
          @click="spin"
        >
          {{ spinning ? t('wheel.spinning') : t('wheel.spin') }}
        </AppButton>
        <p class="stage__result" role="status" data-testid="wheel-result">
          <template v-if="picked">
            <UserAvatar
              :user-id="picked.id"
              :name="picked.displayName"
              :picture-version="picked.pictureVersion"
              :size="36"
            />
            <span data-testid="wheel-picked">{{
              t('wheel.picked', { name: picked.displayName })
            }}</span>
          </template>
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.wheel-page {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
  min-width: 0;
}
.wheel-page__header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.wheel-page__title {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.wheel-page__subtitle {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--muted);
}
.wheel-page__body {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-items: flex-start;
}
.panel {
  display: flex;
  flex: 1 1 260px;
  flex-direction: column;
  gap: 8px;
  max-width: 360px;
  padding: 20px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
}
.panel__title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
}
.panel__count {
  margin: 0;
  font-size: 13px;
  color: var(--muted);
}
.members {
  display: flex;
  flex-direction: column;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}
.member {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 8px;
  border-radius: var(--radius-control);
  font-size: 14px;
  color: var(--text);
  cursor: pointer;
}
.member:hover {
  background: var(--well);
}
.member__check {
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--accent);
}
.member__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.stage {
  display: flex;
  flex: 999 1 320px;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}
.stage__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 48px 28px;
  color: var(--muted);
  text-align: center;
}
.stage__empty p {
  margin: 0;
}
.stage__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent-text);
}
.stage__result {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  margin: 0;
  font-size: 18px;
  font-weight: 700;
}
</style>
