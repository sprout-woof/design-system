import { userEvent, waitFor } from 'storybook/test';

const shown = () => document.querySelector('[role="dialog"], [role="alertdialog"], [data-sonner-toast]');

/** Show the dialog or toast of an example right away, so nobody has to open it to see it. */
export async function open({ canvasElement }: { canvasElement: HTMLElement }) {
  if (shown()) return;
  const button = canvasElement.querySelector('button');
  if (!button) throw new Error('The example has no button that opens it');
  await userEvent.click(button);
  await waitFor(() => { if (!shown()) throw new Error('Nothing opened'); });
}
