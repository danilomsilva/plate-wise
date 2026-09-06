export async function startMocks(): Promise<void> {
  const flag = import.meta.env.VITE_USE_MOCKS;
  const on = flag ? flag === '1' : import.meta.env.DEV;
  if (!on) return;
  const { worker } = await import('./browser');
  await worker.start({ onUnhandledRequest: 'bypass' });
  console.info('[platewise] MSW active');
}
