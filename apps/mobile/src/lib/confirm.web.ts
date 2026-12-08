// The web version has no native dialog, so it uses the browser's own.
type Options = { title: string; message: string; confirmLabel: string; destructive?: boolean };

export async function confirmAction({ title, message }: Options): Promise<boolean> {
  return window.confirm(`${title}\n\n${message}`);
}
