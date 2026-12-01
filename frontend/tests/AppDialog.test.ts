import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import AppDialog from '@/components/ui/AppDialog.vue';
import { buildI18n } from '@/i18n';

function setup(props: { closable?: boolean; closeOnBackdrop?: boolean } = {}) {
  return mount(AppDialog, {
    global: { plugins: [buildI18n()] },
    props: { open: true, title: 'Title', ...props },
    slots: { default: '<p>Body</p>' },
    attachTo: document.body,
  });
}

describe('AppDialog', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('closes on Esc, the close button and a click outside', async () => {
    const wrapper = setup();
    await flushPromises();
    await wrapper.get('dialog').trigger('cancel');
    await wrapper.get('button[aria-label="Close"]').trigger('click');
    await wrapper.get('dialog').trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(3);
    wrapper.unmount();
  });

  it('closable: false keeps it open whatever the user does', async () => {
    const wrapper = setup({ closable: false });
    await flushPromises();
    const close = wrapper.get('button[aria-label="Close"]');
    expect(close.attributes('disabled')).toBeDefined();
    await wrapper.get('dialog').trigger('cancel');
    await close.trigger('click');
    await wrapper.get('dialog').trigger('click');
    expect(wrapper.emitted('close')).toBeUndefined();
    wrapper.unmount();
  });

  it('closeOnBackdrop: false ignores only a click outside', async () => {
    const wrapper = setup({ closeOnBackdrop: false });
    await flushPromises();
    await wrapper.get('dialog').trigger('click');
    expect(wrapper.emitted('close')).toBeUndefined();
    await wrapper.get('dialog').trigger('cancel');
    expect(wrapper.emitted('close')).toHaveLength(1);
    wrapper.unmount();
  });
});
