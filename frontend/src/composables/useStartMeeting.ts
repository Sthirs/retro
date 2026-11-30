import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { api, apiError, errorCode } from '@/api/client';

/**
 * "Add meeting" (spec §7.2): asks for confirmation ("Start a new meeting?"),
 * then starts a retrospective for the team and takes the caller into its
 * room, as its facilitator.
 *
 * The confirmation stays open until the room opens, so a failure to get
 * there (e.g. its page failing to load) shows in the dialog; confirming again
 * then retries opening the meeting already created instead of starting
 * another one.
 */
export function useStartMeeting() {
  const router = useRouter();
  /** The team whose start is being confirmed, or `null` when closed. */
  const confirming = ref<string | null>(null);
  const busy = ref(false);
  const error = ref<string | null>(null);
  /** The meeting started from the open confirmation, whose room failed to open. */
  let created: { teamId: string; meetingId: string } | null = null;

  /** Opens the confirmation for `teamId`. */
  function ask(teamId: string): void {
    error.value = null;
    if (created?.teamId !== teamId) created = null;
    confirming.value = teamId;
  }

  function cancel(): void {
    if (busy.value) return;
    confirming.value = null;
    error.value = null;
    created = null;
  }

  async function start(teamId: string): Promise<void> {
    if (busy.value) return;
    busy.value = true;
    error.value = null;
    try {
      if (created?.teamId !== teamId) {
        const res = await api.startMeeting(teamId);
        if (res.status !== 201) throw apiError(res);
        created = { teamId, meetingId: res.data.id };
      }
      await router.push({
        name: 'meeting-room',
        params: { teamId, meetingId: created.meetingId },
      });
      created = null;
      confirming.value = null;
    } catch (e) {
      error.value = errorCode(e);
    } finally {
      busy.value = false;
    }
  }

  return { confirming, ask, cancel, start, busy, error };
}
