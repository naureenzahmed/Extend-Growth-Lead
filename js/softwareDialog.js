import { STACK } from '../revenue-ops/js/assumptions.js';
import { openDialog } from './queueDialogs.js';

// The pop-up behind each tool in the Software stack on the home page: who owns our enterprise account, and a
// message to ask them for access. This is a prototype, so nothing goes to Slack yet.
export function wireStack(el, toast) {
  const tools = Object.values(STACK).flat();
  el.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => {
    const [name, use, owner] = tools.find(([n]) => n === b.dataset.tool);
    const { dlg, ready } = openDialog({
      title: name,
      who: use,
      body: `
        <p class="q-note st-owner">Owner of the enterprise account<b>${owner}</b></p>
        <textarea class="q-input q-notes st-ask" rows="3" maxlength="500" aria-label="Slack message to ${owner}" placeholder="Send them a Slack asking for access"></textarea>`,
      go: 'Send',
      onContinue: () => toast(`Message to ${owner} about ${name} (sample only, nothing was sent)`),
    });
    dlg.querySelector('.st-ask').addEventListener('input', (e) => ready(Boolean(e.target.value.trim())));
    dlg.addEventListener('close', () => b.focus({ preventScroll: true }));
  }));
}
