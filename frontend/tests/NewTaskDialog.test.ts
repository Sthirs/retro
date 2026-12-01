import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TaskDto } from '@/api/client';
import RichTextEditor from '@/components/RichTextEditor.vue';
import AppButton from '@/components/ui/AppButton.vue';
import AppDialog from '@/components/ui/AppDialog.vue';
import NewTaskDialog from '@/features/tasks/NewTaskDialog.vue';
import { buildI18n } from '@/i18n';
import { useTasksStore } from '@/stores/tasks';

import { TEAM_ID } from './helpers';

const created: TaskDto = {
  id: 'n1',
  author: { id: 'u1', displayName: 'Uma', pictureVersion: null },
  contentHtml: '<p>Ship it</p>',
  createdAt: '2026-12-01T10:00:00Z',
  meetingId: null,
  mentions: [],
  position: 'a0',
  status: 'active',
};

function setup(status: 'future' | 'stuck' | 'active' | 'done' = 'active') {
  const pinia = createPinia();
  setActivePinia(pinia);
  const store = useTasksStore();
  const wrapper = mount(NewTaskDialog, {
    global: { plugins: [buildI18n(), pinia] },
    props: { open: true, status, members: [], teamId: TEAM_ID },
    attachTo: document.body,
  });
  const addButton = () =>
    wrapper.findAllComponents(AppButton).find((b) => b.text() === 'Add task')!;
  const type = async (html: string) => {
    wrapper.findComponent(RichTextEditor).vm.$emit('update:modelValue', html);
    await flushPromises();
  };
  return { store, wrapper, addButton, type };
}

describe('NewTaskDialog', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('offers the four columns, with the given one picked', async () => {
    const { wrapper } = setup('done');
    await flushPromises();

    const radios = wrapper.findAll('input[type="radio"]');
    expect(radios.map((r) => r.element.closest('label')?.textContent?.trim())).toEqual([
      'Future',
      'Stuck',
      'Active',
      'Done',
    ]);
    expect(radios.map((r) => (r.element as HTMLInputElement).checked)).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(wrapper.get('legend').text()).toBe('Column');
    wrapper.unmount();
  });

  it('adds nothing until the task has text', async () => {
    const { store, addButton, type, wrapper } = setup();
    const create = vi.spyOn(store, 'create').mockResolvedValue(created);
    await flushPromises();
    expect(addButton().props('disabled')).toBe(true);

    await type('<p>   </p>');
    expect(addButton().props('disabled')).toBe(true);
    await type('<p>Ship it</p>');
    expect(addButton().props('disabled')).toBe(false);
    expect(create).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('adds the task to the picked column, then closes', async () => {
    const { store, addButton, type, wrapper } = setup('active');
    const create = vi.spyOn(store, 'create').mockResolvedValue(created);
    await flushPromises();
    await type('<p>Ship it</p>');
    await wrapper.findAll('input[type="radio"]')[0]!.setValue(true);

    await addButton().trigger('click');
    await flushPromises();

    expect(create).toHaveBeenCalledWith(TEAM_ID, '<p>Ship it</p>', 'future');
    expect(wrapper.emitted('created')).toEqual([[created]]);
    expect(wrapper.emitted('close')).toHaveLength(1);
    wrapper.unmount();
  });

  it('Ctrl + Enter in the editor adds the task', async () => {
    const { store, type, wrapper } = setup('stuck');
    const create = vi.spyOn(store, 'create').mockResolvedValue(created);
    await flushPromises();
    await type('<p>Ship it</p>');

    wrapper.findComponent(RichTextEditor).vm.$emit('submit');
    await flushPromises();

    expect(create).toHaveBeenCalledWith(TEAM_ID, '<p>Ship it</p>', 'stuck');
    wrapper.unmount();
  });

  it('shows a refusal in the dialog and stays open', async () => {
    const { store, addButton, type, wrapper } = setup();
    store.error = 'stale_position';
    vi.spyOn(store, 'create').mockRejectedValue(new Error('refused'));
    await flushPromises();
    await type('<p>Ship it</p>');

    await addButton().trigger('click');
    await flushPromises();

    expect(wrapper.emitted('close')).toBeUndefined();
    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    // The board's own alert is not the dialog's to clear.
    expect(store.error).toBe('stale_position');
    wrapper.unmount();
  });

  it('cannot be closed while the task is being added', async () => {
    const { store, addButton, type, wrapper } = setup();
    let answer!: (task: TaskDto) => void;
    vi.spyOn(store, 'create').mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await flushPromises();
    await type('<p>Ship it</p>');

    await addButton().trigger('click');
    const cancel = wrapper.findAllComponents(AppButton).find((b) => b.text() === 'Cancel')!;
    expect(cancel.props('disabled')).toBe(true);
    expect(wrapper.findComponent(AppDialog).props('closable')).toBe(false);
    wrapper.findComponent(AppDialog).vm.$emit('close');
    wrapper.findComponent(RichTextEditor).vm.$emit('cancel');
    await flushPromises();
    expect(wrapper.emitted('close')).toBeUndefined();

    answer(created);
    await flushPromises();
    expect(wrapper.emitted('close')).toHaveLength(1);
    wrapper.unmount();
  });

  it('ignores a click outside while it holds a draft', async () => {
    const { type, wrapper } = setup();
    await flushPromises();
    const dialog = () => wrapper.findComponent(AppDialog);
    expect(dialog().props('closeOnBackdrop')).toBe(true);

    await type('<p>A long draft</p>');
    expect(dialog().props('closeOnBackdrop')).toBe(false);
    await dialog().find('dialog').trigger('click');
    expect(wrapper.emitted('close')).toBeUndefined();
    wrapper.unmount();
  });
});
