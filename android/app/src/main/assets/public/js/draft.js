/* 跨页面传参：衣橱里点“用这件生成”时，把单品带到生成页。 */

export const draft = {
  garmentIds: [],
  scene: '',
  pose: '',
  light: '',
  ratio: '',
  take: false
};

function reset() {
  draft.garmentIds = [];
  draft.scene = '';
  draft.pose = '';
  draft.light = '';
  draft.ratio = '';
  draft.take = false;
}

export function pushGarments(ids) {
  draft.garmentIds = [...new Set([...draft.garmentIds, ...ids])];
  draft.take = true;
}

export function pushGeneration(gen) {
  draft.garmentIds = [...(gen.garmentIds || [])];
  draft.scene = gen.scene || '';
  draft.pose = gen.pose || '';
  draft.light = gen.light || '';
  draft.ratio = gen.ratio || '';
  draft.take = true;
}

export function consume() {
  if (!draft.take) return null;
  const snapshot = { ...draft, garmentIds: [...draft.garmentIds] };
  reset();
  return snapshot;
}
