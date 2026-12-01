<script setup lang="ts">
/**
 * The wheel itself: one segment per member, a fixed pointer at the top. It is
 * decorative (the page lists the members and announces the pick), so it is
 * hidden from assistive technology.
 */
import { computed } from 'vue';

import { firstName } from '@/features/meetings/firstName';
import { segmentColor } from '@/features/wheel/wheel';

const props = defineProps<{
  members: { id: string; name: string }[];
  /** Clockwise, in degrees. */
  rotation: number;
  /** How long the wheel takes to reach `rotation`; 0 jumps there. */
  durationMs: number;
}>();

const RADIUS = 96;
const MAX_LABEL = 12;

function point(angle: number, radius: number): string {
  const rad = (angle * Math.PI) / 180;
  return `${(radius * Math.sin(rad)).toFixed(3)} ${(-radius * Math.cos(rad)).toFixed(3)}`;
}

function label(name: string): string {
  const short = firstName(name);
  return short.length > MAX_LABEL ? `${short.slice(0, MAX_LABEL - 1)}…` : short;
}

const segments = computed(() => {
  const count = props.members.length;
  const span = 360 / count;
  return props.members.map((member, index) => {
    const start = index * span;
    const middle = start + span / 2;
    return {
      id: member.id,
      path:
        count === 1
          ? null
          : `M0 0L${point(start, RADIUS)}A${RADIUS} ${RADIUS} 0 ${span > 180 ? 1 : 0} 1 ${point(start + span, RADIUS)}Z`,
      color: `var(--avatar-${segmentColor(index, count)})`,
      label: label(member.name),
      // Along the radius, read from the centre outwards; flipped on the left half so it is never upside down.
      transform:
        middle > 180
          ? `rotate(${middle + 90}) translate(${-RADIUS * 0.6} 0)`
          : `rotate(${middle - 90}) translate(${RADIUS * 0.6} 0)`,
    };
  });
});

const fontSize = computed(() => Math.max(7, Math.min(13, 150 / props.members.length)));

const wheelStyle = computed(() => ({
  transform: `rotate(${props.rotation}deg)`,
  transition:
    props.durationMs > 0
      ? `transform ${props.durationMs}ms cubic-bezier(0.1, 0.7, 0.1, 1)`
      : 'none',
}));
</script>

<template>
  <svg class="wheel" viewBox="-100 -108 200 208" aria-hidden="true" data-testid="spin-wheel">
    <g :style="wheelStyle">
      <template v-for="segment in segments" :key="segment.id">
        <path
          v-if="segment.path"
          :d="segment.path"
          :style="{ fill: segment.color }"
          class="wheel__segment"
        />
        <circle v-else :r="RADIUS" :style="{ fill: segment.color }" class="wheel__segment" />
        <text
          class="wheel__label"
          :transform="segment.transform"
          :font-size="fontSize"
          text-anchor="middle"
          dominant-baseline="central"
        >
          {{ segment.label }}
        </text>
      </template>
    </g>
    <circle class="wheel__hub" r="12" />
    <path class="wheel__pointer" d="M-8 -106H8L0 -88Z" />
  </svg>
</template>

<style scoped>
.wheel {
  display: block;
  width: 100%;
  max-width: 420px;
  height: auto;
}
.wheel__segment {
  stroke: var(--surface);
  stroke-width: 1;
}
.wheel__label {
  fill: var(--on-avatar);
  font-weight: 700;
  pointer-events: none;
}
.wheel__hub {
  fill: var(--surface);
  stroke: var(--line);
  stroke-width: 1.5;
}
.wheel__pointer {
  fill: var(--text);
}
</style>
