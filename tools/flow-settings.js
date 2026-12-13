(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const sel = document.querySelector('select.select');
  if (!sel) return 'no select';

  sel.value = 'siliconflow';
  sel.dispatchEvent(new Event('change'));
  await wait(300);

  const inputs = [...document.querySelectorAll('.input')];
  const keyVisible = inputs.some((i) => i.type === 'password' && i.closest('.field').style.display !== 'none');
  const model = inputs.find((i) => i.getAttribute('list') === 'model-options')?.value;
  const base = inputs.find((i) => i.placeholder === '接口地址')?.value;
  const rows = document.querySelectorAll('.provider-row').length;

  sel.value = 'ark';
  sel.dispatchEvent(new Event('change'));
  await wait(300);
  const arkModel = inputs.find((i) => i.getAttribute('list') === 'model-options')?.value;

  return JSON.stringify({ keyVisible, model, base, rows, arkModel });
})()
