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
import { randomIndex, stopRotation } from '@/features/wheel/wheel';
import { useSessionStore } from '@/stores/session';

const SPIN_MS = 3200;

const { t } = useI18n();
const translateError = useErrorText();
const route = useRoute();
const session = useSessionStore();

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
  const winner = candidates[randomIndex(candidates.length)]!.user.id;
  // The wheel turns to the winner's segment: the draw itself is never scaled.
  const index = candidates.findIndex((candidate) => candidate.user.id === winner);
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  durationMs.value = reduced ? 0 : SPIN_MS;
  rotation.value = stopRotation(
    rotation.value,
    index,
    candidates.length,
    // Where the pointer lands inside the picked segment: cosmetic only.
    0.15 + Math.random() * 0.7,
  );
  pickedId.value = null;
  spinning.value = true;
  timer = setTimeout(() => {
    spinning.value = false;
    pickedId.value = winner;
  }, durationMs.value);
}

const wheel = ref<InstanceType<typeof SpinWheel> | null>(null);

/**
 * Spin again goes away with the pick it belongs to: move the keyboard focus to
 * Spin first, so it is not lost, and pressing Enter there spins once more.
 */
function spinAgain(): void {
  wheel.value?.focus();
  spin();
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
      <section class="stage" :aria-label="t('wheel.wheel')">
        <SpinWheel
          ref="wheel"
          :members="segments"
          :rotation="rotation"
          :duration-ms="durationMs"
          :disabled="segments.length === 0"
          :busy="spinning"
          @spin="spin"
        />

        <div class="stage__below">
          <div role="status" aria-live="polite" data-testid="wheel-result">
            <div v-if="picked" class="pick">
              <UserAvatar
                :user-id="picked.id"
                :name="picked.displayName"
                :picture-version="picked.pictureVersion"
                :size="56"
              />
              <div class="pick__text">
                <span class="pick__label">{{ t('wheel.pick') }}</span>
                <span class="pick__name" data-testid="wheel-picked">{{ picked.displayName }}</span>
              </div>
              <AppButton size="touch" :disabled="spinning" @click="spinAgain">
                <AppIcon name="refresh" :size="16" />
                {{ t('wheel.spinAgain') }}
              </AppButton>
            </div>
          </div>

          <p v-if="!picked" class="stage__hint" data-testid="wheel-hint">
            <template v-if="segments.length === 0">{{ t('wheel.empty') }}</template>
            <i18n-t v-else keypath="wheel.idle" :plural="segments.length" tag="span">
              <template #spin>
                <strong class="stage__strong">{{ t('wheel.spin') }}</strong>
              </template>
              <template #count>{{ segments.length }}</template>
            </i18n-t>
          </p>
        </div>
      </section>

      <aside class="panel" aria-labelledby="wheel-list-title">
        <div class="panel__head">
          <h2 id="wheel-list-title" class="panel__title">{{ t('wheel.listTitle') }}</h2>
          <i18n-t keypath="wheel.count" tag="span" class="panel__count" data-testid="wheel-count">
            <template #count>
              <strong class="panel__strong">{{ onWheel.length }}</strong>
            </template>
            <template #total>{{ members.length }}</template>
          </i18n-t>
        </div>
        <p class="panel__hint">{{ t('wheel.hint') }}</p>
        <ul class="members">
          <li v-for="member in sorted" :key="member.user.id">
            <label class="member" :class="{ 'member--absent': absent.has(member.user.id) }">
              <input
                type="checkbox"
                class="member__input"
                :checked="!absent.has(member.user.id)"
                :disabled="spinning"
                @change="setPresent(member.user.id, ($event.target as HTMLInputElement).checked)"
              />
              <span class="member__box" aria-hidden="true">
                <AppIcon
                  v-if="!absent.has(member.user.id)"
                  name="check"
                  :size="15"
                  :stroke-width="3"
                />
              </span>
              <UserAvatar
                :user-id="member.user.id"
                :name="member.user.displayName"
                :picture-version="member.user.pictureVersion"
                :size="30"
              />
              <span class="member__name">{{
                member.user.id === session.user?.id
                  ? t('wheel.you', { name: member.user.displayName })
                  : member.user.displayName
              }}</span>
              <span v-if="absent.has(member.user.id)" class="member__absent">{{
                t('wheel.absent')
              }}</span>
            </label>
          </li>
        </ul>
      </aside>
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
  gap: 20px;
  align-items: flex-start;
}
.stage,
.panel,
.pick {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel);
}
.stage {
  display: flex;
  flex: 999 1 480px;
  flex-direction: column;
  align-items: center;
  gap: 28px;
  min-width: 0;
  padding: 32px 24px;
}
.stage__below {
  width: 440px;
  max-width: 100%;
}
.stage__hint {
  margin: 0;
  padding: 18px 22px;
  border: 1px dashed var(--line);
  border-radius: var(--radius-panel);
  font-size: 14px;
  color: var(--muted);
  text-align: center;
}
.stage__strong {
  color: var(--text);
}
.pick {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  padding: 18px 22px;
}
.pick__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.pick__label {
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
}
.pick__name {
  font-size: 26px;
  font-weight: 800;
  line-height: 1.3;
  color: var(--text);
  overflow-wrap: anywhere;
}
.panel {
  display: flex;
  flex: 1 1 300px;
  flex-direction: column;
  gap: 10px;
  align-self: flex-start;
  min-width: 0;
  padding: 18px 12px;
}
.panel__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 0 12px;
}
.panel__title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.panel__count {
  font-size: 13px;
  color: var(--muted);
}
.panel__strong {
  color: var(--text);
}
.panel__hint {
  margin: 0;
  padding: 0 12px;
  font-size: 13px;
  color: var(--muted);
}
.members {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.member {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 0 12px;
  border-radius: var(--radius-control);
  cursor: pointer;
}
.member:hover {
  background: var(--well);
}
.member:has(.member__input:disabled) {
  cursor: not-allowed;
  opacity: 0.75;
}
/* Transparent over the whole row: the real control, drawn by .member__box. */
.member__input {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: inherit;
}
.member__box {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 7px;
  background: var(--accent);
  color: var(--on-accent);
}
.member--absent .member__box {
  border: 2px solid var(--muted);
  background: transparent;
}
.member__input:focus-visible + .member__box {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.member__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.member--absent .member__name {
  color: var(--muted);
}
.member__absent {
  font-size: 12px;
  color: var(--muted);
}
</style>
