(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const add = document.querySelector('.sel-add');
  if (!add) return 'no .sel-add';
  add.click();
  await wait(600);

  const rows = [...document.querySelectorAll('.pick-row')];
  if (!rows.length) return 'no pick rows';
  rows.slice(0, 2).forEach((r) => r.click());
  await wait(250);

  const done = [...document.querySelectorAll('.sheet .btn-primary')].pop();
  if (!done) return 'no done button';
  done.click();
  await wait(500);

  const gen = document.querySelector('.sticky-action .btn');
  if (!gen) return 'no generate button';
  gen.click();

  await wait(6000);
  return location.hash;
})()
