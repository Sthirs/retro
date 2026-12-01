<script setup lang="ts">
/**
 * The wheel (spec §7.3): one segment per member, a fixed pointer at the top and
 * the Spin button in the middle. Without members it is an empty ring.
 */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

import { segmentColor, wheelLabels, type WheelLabel } from '@/features/wheel/wheel';

const props = defineProps<{
  members: { id: string; name: string }[];
  /** Clockwise, in degrees. */
  rotation: number;
  /** How long the wheel takes to reach `rotation`; 0 jumps there. */
  durationMs: number;
  /** Nobody to pick: Spin is disabled. */
  disabled: boolean;
  /**
   * The wheel is turning: Spin does nothing, but stays focusable so the
   * keyboard focus is not lost while it turns.
   */
  busy: boolean;
}>();

const emit = defineEmits<{ spin: [] }>();

const { t } = useI18n();

const spinButton = ref<HTMLButtonElement | null>(null);

defineExpose({
  /** Moves the keyboard focus to the Spin button. */
  focus: () => spinButton.value?.focus(),
});

function onSpin(): void {
  if (!props.busy) emit('spin');
}

const SIZE = 440;
const CENTER = SIZE / 2;
const RADIUS = 212;
/** Distance of the labels from the centre. */
const LABEL_RADIUS = 131;
const MAX_LABEL = 12;
const MAX_FONT = 20;
const MIN_FONT = 10;

function point(angle: number, radius: number): { x: number; y: number } {
  const rad = (angle * Math.PI) / 180;
  return { x: CENTER + radius * Math.sin(rad), y: CENTER - radius * Math.cos(rad) };
}

/** At most `MAX_LABEL` characters: a long first name is cut, the initial is kept. */
function label({ name, initial }: WheelLabel): string {
  const suffix = initial ? ` ${initial}` : '';
  const room = MAX_LABEL - suffix.length;
  return (name.length > room ? `${name.slice(0, room - 1)}…` : name) + suffix;
}

const segments = computed(() => {
  const count = props.members.length;
  const span = 360 / count;
  const labels = wheelLabels(props.members.map((m) => m.name));
  return props.members.map((member, index) => {
    const start = index * span;
    const middle = start + span / 2;
    const from = point(start, RADIUS);
    const to = point(start + span, RADIUS);
    const at = point(middle, LABEL_RADIUS);
    return {
      id: member.id,
      path:
        count === 1
          ? null
          : `M${CENTER} ${CENTER}L${from.x.toFixed(1)} ${from.y.toFixed(1)}A${RADIUS} ${RADIUS} 0 ${span > 180 ? 1 : 0} 1 ${to.x.toFixed(1)} ${to.y.toFixed(1)}Z`,
      color: `var(--avatar-${segmentColor(index, count)})`,
      label: label(labels[index]!),
      x: at.x.toFixed(1),
      y: at.y.toFixed(1),
      // Across the segment, upright when it is under the pointer.
      transform: `rotate(${middle} ${at.x.toFixed(1)} ${at.y.toFixed(1)})`,
    };
  });
});

/** 20px, smaller only when the longest label would not fit across its segment. */
const fontSize = computed(() => {
  const count = props.members.length;
  if (count === 0) return MAX_FONT;
  const arc = (2 * Math.PI * LABEL_RADIUS) / count;
  const longest = Math.max(...segments.value.map((s) => s.label.length));
  const fits = (arc * 0.85) / (0.62 * longest);
  return Math.round(Math.max(MIN_FONT, Math.min(MAX_FONT, fits)));
});

const wheelStyle = computed(() => ({
  transform: `rotate(${props.rotation}deg)`,
  transition:
    props.durationMs > 0
      ? `transform ${props.durationMs}ms cubic-bezier(0.17, 0.84, 0.24, 1)`
      : 'none',
}));
</script>

<template>
  <div class="wheel">
    <svg class="wheel__pointer" width="40" height="36" viewBox="0 0 40 36" aria-hidden="true">
      <path d="M20 34 L4 4 H36 Z" />
    </svg>
    <!-- Round and clipped: the turned square never widens the page. -->
    <div class="wheel__frame">
      <div class="wheel__disc" :style="wheelStyle">
        <svg
          class="wheel__svg"
          :width="SIZE"
          :height="SIZE"
          :viewBox="`0 0 ${SIZE} ${SIZE}`"
          role="img"
          :aria-label="t('wheel.wheelLabel', { count: members.length }, members.length)"
          data-testid="spin-wheel"
        >
          <circle class="wheel__rim" :cx="CENTER" :cy="CENTER" r="218" />
          <template v-for="segment in segments" :key="segment.id">
            <path
              v-if="segment.path"
              class="wheel__segment"
              :d="segment.path"
              :style="{ fill: segment.color }"
            />
            <circle
              v-else
              class="wheel__segment"
              :cx="CENTER"
              :cy="CENTER"
              :r="RADIUS"
              :style="{ fill: segment.color }"
            />
            <text
              class="wheel__label"
              :x="segment.x"
              :y="segment.y"
              :transform="segment.transform"
              :font-size="fontSize"
              text-anchor="middle"
              dominant-baseline="middle"
            >
              {{ segment.label }}
            </text>
          </template>
        </svg>
      </div>
    </div>
    <button
      ref="spinButton"
      type="button"
      class="wheel__spin"
      :disabled="disabled"
      :aria-disabled="busy ? 'true' : undefined"
      @click="onSpin"
    >
      {{ t('wheel.spin') }}
    </button>
  </div>
</template>

<style scoped>
.wheel {
  position: relative;
  width: 440px;
  max-width: 100%;
}
.wheel__pointer {
  position: absolute;
  top: -14px;
  left: 50%;
  z-index: 2;
  transform: translateX(-50%);
}
.wheel__pointer path {
  fill: var(--text);
  stroke: var(--surface);
  stroke-width: 3;
  stroke-linejoin: round;
}
.wheel__frame {
  overflow: hidden;
  border-radius: 50%;
}
.wheel__disc {
  transform-origin: 50% 50%;
}
.wheel__svg {
  display: block;
  max-width: 100%;
  height: auto;
}
.wheel__rim {
  fill: var(--surface);
  stroke: var(--line);
  stroke-width: 2;
}
.wheel__segment {
  stroke: var(--surface);
  stroke-width: 3;
}
.wheel__label {
  fill: var(--on-avatar);
  font-family: var(--font-sans);
  font-weight: 700;
  pointer-events: none;
}
.wheel__spin {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 2;
  width: 104px;
  height: 104px;
  transform: translate(-50%, -50%);
  border: 6px solid var(--surface);
  border-radius: 50%;
  background: var(--accent);
  color: var(--on-accent);
  font-family: var(--font-sans);
  font-size: 20px;
  font-weight: 800;
  box-shadow: var(--shadow-spin);
  cursor: pointer;
}
.wheel__spin:hover:not(:disabled, [aria-disabled='true']) {
  background: color-mix(in srgb, var(--accent) 88%, var(--text));
}
.wheel__spin:disabled,
.wheel__spin[aria-disabled='true'] {
  cursor: not-allowed;
  opacity: 0.75;
}
</style>
