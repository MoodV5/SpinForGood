const form = document.querySelector('#slot-settings');
const inputs = Array.from(form.querySelectorAll('input[type=number]'));
const standard = document.querySelector('#standard-weights');
const statusText = document.querySelector('#slot-status');
const hint = statusText.textContent;
const percent = new Intl.NumberFormat('ja-JP', { style: 'percent', maximumFractionDigits: 3 });

function preview() {
  const valid = inputs.every(input => input.validity.valid && /^\d+$/.test(input.value));
  const total = inputs.reduce((sum, input) => sum + input.valueAsNumber, 0);
  const changed = inputs.some(input => input.valueAsNumber !== Number(input.defaultValue));
  document.querySelector('#weight-total').textContent = valid ? total.toLocaleString('ja-JP') : '—';
  for (const input of inputs) {
    const row = input.closest('tr');
    const share = valid && total ? input.valueAsNumber / total : 0;
    row.querySelector('output').textContent = valid && total ? percent.format(share) : '—';
    row.querySelector('progress').value = share * 100;
  }
  statusText.classList.toggle('error', !valid || !total);
  statusText.textContent = !valid ? hint : !total ? '少なくとも1つの重みを1以上にしてください。'
    : changed ? '未保存の変更があります。変更後の割合を確認してください。' : hint;
  form.querySelector('[type=submit]').disabled = !valid || !total || !changed;
}

standard.hidden = false;
standard.addEventListener('click', () => {
  for (const input of inputs) input.value = input.dataset.standard;
  preview();
});
form.addEventListener('input', preview);
form.addEventListener('reset', () => requestAnimationFrame(preview));
window.addEventListener('pageshow', preview);
preview();
